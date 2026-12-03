"use client";

import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties, MouseEvent, ReactNode, RefObject } from "react";
import type { LucideIcon } from "lucide-react";
import {
  ArrowDown, ArrowRight, Check, ChevronDown, ChevronLeft, ChevronRight, Clock3, FileCheck2, Flag, FlaskConical, Library, Lightbulb, Lock, MessageSquare, MousePointer2,
  Pause, Play, RotateCcw, ShieldAlert, ShieldCheck, Terminal, TriangleAlert, X,
} from "lucide-react";
import { PauseOffscreen } from "@/components/pause-offscreen";
import { trackPortfolioEvent } from "@/lib/portfolio-analytics";
import { board, challengeIntroduction, chapterStarts, chapters, REQUIRED_IDS, runs, screens, snapshot, TOTAL_SECONDS } from "@/lib/technical-challenge/story";
import type { BoardItem, BrowserTab, Chapter, EvalRun, ItemTier, Screen, TileState, TileStatus } from "@/lib/technical-challenge/story";
import { ChallengeChessboard, FALLBACK_AGENTS, FALLBACK_OPENING_DURATION_MS } from "./challenge-chessboard";
import type { Agent, OpeningLine } from "./challenge-chessboard";
import styles from "./challenge-timelapse.module.css";

const GROUPS: { tiers: ItemTier[]; title: string }[] = [
  { tiers: ["rule", "guard"], title: "The rule and the two auto-fails" },
  { tiers: ["core"], title: "Must ship in the hour · R1–R5 · Q1–Q6 · E1–E10" },
  { tiers: ["should", "deliverable"], title: "Optional (SHOULD) and the deliverables" },
];

const STATUS: Record<TileStatus, { icon: LucideIcon; label: string }> = {
  pending: { icon: Clock3, label: "Not started" },
  defined: { icon: FileCheck2, label: "Specified and testable" },
  pass: { icon: Check, label: "Passing" },
  partial: { icon: TriangleAlert, label: "Partly passing" },
  fail: { icon: X, label: "Failing" },
};

const KIND_LABEL = { spec: "Spec", build: "Build", verify: "Verify", ship: "Ship", bonus: "Bonus", after: "After" } as const;
const HOURS = {
  1: { title: "One-hour core challenge", note: "60 min" },
  2: { title: "Bonus hour, by choice", note: "60 min" },
  3: { title: "After the sprint", note: "later" },
} as const;
const TABS: { id: BrowserTab; label: string; icon: LucideIcon }[] = [
  { id: "app", label: "Product assistant", icon: MessageSquare },
  { id: "eval", label: "Live answer eval", icon: FlaskConical },
  { id: "readiness", label: "Readiness", icon: ShieldCheck },
  { id: "portal", label: "Knowledge base", icon: Library },
];
/** Board order, so the celebration ripples through the tiles in reading order. */
const ORDER = new Map(GROUPS.flatMap((group) => board.filter((item) => group.tiers.includes(item.tier))).map((item, i) => [item.id, i]));
const PARTICLES = Array.from({ length: 24 }, (_, i) => i);
// Sample the final frame of each hour before the next chapter takes over the clock.
const BONUS_START = chapterStarts[chapters.findIndex(({ hour }) => hour === 2)];
const AFTER_START = chapterStarts[chapters.findIndex(({ hour }) => hour === 3)];
const DEADLINE = BONUS_START - 0.001;
const BONUS_RESULT = AFTER_START - 0.001;
const CHECKPOINTS = [DEADLINE, BONUS_RESULT];
const BONUS_CUE_MS = 4500;
const BONUS_AUTOPLAY_MS = 15000;

function trackChallengeEvent(event: "challenge_move" | "challenge_outcome" | "challenge_replay", params: Record<string, string | number>) {
  trackPortfolioEvent(event, { feature: "technical_challenge", ...params });
}

function tileText(tile: TileState): string | null {
  if (tile.score) return `${tile.score[0]}/${tile.score[1]}`;
  if (tile.note) return tile.note;
  if (tile.status === "pass") return "tested";
  if (tile.status === "defined") return "spec'd";
  return null;
}

/* The player renders on each animation frame. Evidence tiles, scores and decision cards update
   only when their content changes. */
const sameTile = (a: TileState, b: TileState) =>
  a.status === b.status && a.note === b.note && a.score?.[0] === b.score?.[0] && a.score?.[1] === b.score?.[1];

const Tile = memo(function Tile({ item, tile }: { item: BoardItem; tile: TileState }) {
  const { icon: Icon, label } = STATUS[tile.status];
  const text = tileText(tile);
  return (
    <li className={styles.tile} data-status={tile.status} data-tier={item.tier} title={item.ask} style={{ "--i": ORDER.get(item.id) ?? 0 } as CSSProperties}>
      <span className={styles.tileTop}>
        <span className={styles.tileCode}>{item.code}</span>
        {/* Keyed by status so every change replays the pop. */}
        <span key={tile.status} className={styles.tileBadge}><Icon size={12} strokeWidth={2.8} aria-hidden="true" /></span>
      </span>
      <span className={styles.tileLabel}>{item.label}</span>
      <span className={styles.tileText}>{text}<span className="sr-only"> — {label}</span></span>
    </li>
  );
}, (prev, next) => prev.item === next.item && sameTile(prev.tile, next.tile));

/** The moment everything is green: the tiles ripple and fold away under a stamp. */
function Celebration() {
  return (
    <div className={styles.celebration} aria-hidden="true">
      <div className={styles.burst}>
        {PARTICLES.map((i) => <i key={i} style={{ "--a": `${(i * 360) / PARTICLES.length + (i % 2) * 7}deg`, "--d": `${120 + (i % 4) * 46}px`, "--delay": `${(i % 6) * 35}ms` } as CSSProperties} />)}
      </div>
      <div className={styles.stamp}>
        <span className={styles.stampIcon}><Check size={30} strokeWidth={3.2} /></span>
        <b>27 / 27</b>
        <span>Everything the brief asked for — green</span>
        <small>12:55 · 54 / 54 on three vendors · production 18 / 18</small>
      </div>
    </div>
  );
}

const MiniBoard = memo(function MiniBoard({ tiles, passing }: { tiles: Record<string, TileState>; passing: number }) {
  return (
    <div className={styles.mini}>
      <ol aria-hidden="true">{board.map((item) => <li key={item.id} data-status={tiles[item.id].status} />)}</ol>
      <span><b>{passing}</b>/{REQUIRED_IDS.length} required passing</span>
    </div>
  );
}, (prev, next) => prev.passing === next.passing && board.every((item) => prev.tiles[item.id].status === next.tiles[item.id].status));

const DecisionResult = memo(function DecisionResult({ chapter, run }: { chapter: Chapter; run: EvalRun | null }) {
  const { label, lines, preview } = chapter.artifact;
  const showRunAsEvidence = preview === "run";
  const excerpt = showRunAsEvidence ? [] : lines.slice(...(preview ?? [0, 1]));
  return (
    <section className={styles.beat} aria-label={chapter.title}>
      <p className={styles.cardMeta}>
        <b>{chapter.title}</b>
        {chapter.minutes > 0 && <span>≈ {chapter.minutes} min</span>}
      </p>
      {chapter.id === "audit" && <OpeningChat line="docs" />}
      <div className={styles.beatCards}>
        <article className={`${styles.card} ${styles.beatCard}`} data-kind={chapter.kind}>
          <p className={styles.beatLabel}><Lightbulb size={16} aria-hidden="true" />Decision</p>
          <h3>{chapter.decision}</h3>
        </article>
        <article className={`${styles.card} ${styles.beatCard}`} data-kind={chapter.kind} data-result>
          <p className={styles.beatLabel}><Check size={16} aria-hidden="true" />Result</p>
          <h3>{chapter.result}</h3>
          {!showRunAsEvidence && run && <p className={styles.beatScore}><b>{run.pass} / {run.total}</b> Original eval · three vendors</p>}
          {(!showRunAsEvidence || run) && (
            <figure className={`${styles.artifact} ${styles.excerpt}`}>
              <figcaption><b>Evidence</b> {showRunAsEvidence && run ? <span>{label} · {run.label}</span> : <span>{label}</span>}</figcaption>
              {showRunAsEvidence && run ? (
                <p className={styles.beatScore}><b>{run.pass} / {run.total}</b> {run.set === "b" ? "Stricter eval" : "Original eval"} · three vendors</p>
              ) : <pre>{excerpt.map((line) => line.trim()).join("\n")}</pre>}
            </figure>
          )}
        </article>
      </div>
    </section>
  );
});

const ChapterEvidence = memo(function ChapterEvidence({ chapter, step, steps, defaultEvidenceOpen }: {
  chapter: Chapter;
  step: number;
  steps: number;
  defaultEvidenceOpen: boolean;
}) {
  return (
    <article className={styles.card} data-kind={chapter.kind}>
      <p className={styles.cardMeta}>
        <span className={styles.kind}>{KIND_LABEL[chapter.kind]}</span>
        {chapter.hour === 3 ? <>After the sprint · {step} of {steps}</> : <>{chapter.hour === 1 ? "Core challenge" : "Bonus hour"} · step {step} of {steps} · <b>≈ {chapter.minutes} min</b></>}
      </p>
      <h3 className={styles.cardTitle}>{chapter.title}</h3>
      <p className={styles.did}>{chapter.did}</p>
      <div className={styles.decision}>
        <Lightbulb size={18} aria-hidden="true" />
        <div>
          <p className={styles.decisionLabel}>Why this decision</p>
          <p className={styles.why}>{chapter.why}</p>
        </div>
      </div>
      {chapter.id === "build" ? (
        <details className={styles.artifact} open={defaultEvidenceOpen || undefined}>
          <summary data-analytics-id="challenge-first-commit-excerpt">First-commit test excerpt</summary>
          <pre>{chapter.artifact.lines.join("\n")}</pre>
        </details>
      ) : (
        <figure className={styles.artifact}>
          <figcaption>{chapter.artifact.label}</figcaption>
          <pre>{chapter.artifact.lines.join("\n")}</pre>
        </figure>
      )}
      {chapter.caught && (
        <div className={styles.caught}>
          <p><ShieldAlert size={15} aria-hidden="true" />Caught by a gate in this step</p>
          <ul>{chapter.caught.map((item) => <li key={item}>{item}</li>)}</ul>
        </div>
      )}
    </article>
  );
});

/** One chapter on the chapter bar; only the current one's fill moves between steps. */
const Segment = memo(function Segment({ item, i, state, fill, onJump }: { item: Chapter; i: number; state: "done" | "now" | "next"; fill: number; onJump: (target: number) => void }) {
  return (
    <li style={{ "--grow": item.minutes || 1 } as CSSProperties}>
      <button
        type="button"
        data-analytics-id={`challenge-chapter-${item.id}`}
        className={styles.segment}
        data-kind={item.kind}
        data-state={state}
        aria-current={state === "now" ? "step" : undefined}
        aria-label={item.minutes ? `${item.title}, about ${item.minutes} minutes` : item.title}
        title={item.minutes ? `${item.short} · ≈ ${item.minutes} min` : item.short}
        onClick={() => onJump(i)}
      >
        <span className={styles.segmentFill} style={{ width: `${fill}%` }} />
        <span className={styles.segmentLabel}>{item.short}<small>{item.minutes ? `≈${item.minutes}m` : "later"}</small></span>
      </button>
    </li>
  );
});

function ChapterTrack({ hour, index, progress, onJump, preview = false }: {
  hour: Chapter["hour"];
  index: number;
  progress: number;
  onJump: (target: number) => void;
  preview?: boolean;
}) {
  const { title, note } = HOURS[hour];
  return (
    <nav className={styles.hourTrack} data-hour={hour} aria-label={preview ? "Bonus hour preview" : "Current phase chapters"}>
      <p className={styles.hourTitle}>
        <span className={styles.hourLabel}>{title}{hour === 1 && <small>Based on real commits</small>}</span>
        <span className={styles.hourDuration}>{note}</span>
      </p>
      <ol className={styles.segments}>
        {chapters.map((item, i) => item.hour === hour && (
          <Segment key={item.id} item={item} i={i} state={i < index ? "done" : i === index ? "now" : "next"} fill={i < index ? 100 : i === index ? progress * 100 : 0} onJump={onJump} />
        ))}
      </ol>
    </nav>
  );
}

const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

/** A browser window showing a real capture, scrolled and annotated in step with the player. */
function Browser({ screen, progress }: { screen: Screen; progress: number }) {
  const [from, to] = screen.scroll ?? [0, 0];
  const scroll = from + (to - from) * ease(progress);
  const shown = (screen.highlights ?? []).filter((box) => box.at <= progress);
  const focus = shown.at(-1);
  return (
    <figure className={styles.browser}>
      <div className={styles.chrome}>
        <span className={styles.lights} aria-hidden="true"><i /><i /><i /></span>
        <ol className={styles.tabs} aria-label="Tabs">
          {TABS.map(({ id, label, icon: Icon }) => (
            <li key={id} data-on={id === screen.tab || undefined}><Icon size={12} aria-hidden="true" /><span>{label}</span></li>
          ))}
        </ol>
      </div>
      <div className={styles.address}>
        <Lock size={12} aria-hidden="true" />
        <span key={screen.id} className={styles.url}>{screen.url}</span>
        <span className={styles.provenance} data-live={screen.live || undefined}>{screen.provenance}</span>
      </div>
      <div className={styles.viewport} style={{ "--ar": screen.width / screen.height } as CSSProperties}>
        <div key={screen.id} className={styles.page} style={{ "--p": scroll } as CSSProperties}>
          <img src={screen.image} width={screen.width} height={screen.height} alt={screen.caption} />
          {shown.map((box) => (
            <span
              key={box.label}
              className={styles.highlight}
              data-focus={box === focus || undefined}
              data-below={box.top < 12 || undefined}
              data-right={box.left + box.width / 2 > 55 || undefined}
              style={{ top: `${box.top}%`, left: `${box.left}%`, width: `${box.width}%`, height: `${box.height}%` }}
            >
              <b>{box.label}</b>
            </span>
          ))}
          {focus && (
            <span className={styles.cursor} style={{ top: `${focus.top + focus.height * 0.62}%`, left: `${focus.left + focus.width * 0.86}%` }} aria-hidden="true">
              <MousePointer2 size={22} />
            </span>
          )}
        </div>
        {/* Phones: the focused label as one chip over the window, clear of the box it describes. */}
        {focus && <p key={focus.label} className={styles.callout} data-bottom={focus.top < 20 || undefined}>{focus.label}</p>}
      </div>
      <figcaption className={styles.caption}>{screen.caption}</figcaption>
    </figure>
  );
}

const pad = (n: number) => String(n).padStart(2, "0");
const formatClock = (seconds: number) => `${pad(Math.floor(seconds / 60))}:${pad(seconds % 60)}`;
const HOUR_SECONDS = 60 * 60;
const FALLBACK_SECONDS = 3 * HOUR_SECONDS;
const CLOCK_PIECES = ["rook", "knight", "bishop", "king"] as const;

const ClockReadout = memo(function ClockReadout({ label, seconds, active, countdown = false, burnedOut = false }: {
  label: string;
  seconds: number;
  active: boolean;
  countdown?: boolean;
  burnedOut?: boolean;
}) {
  const time = formatClock(seconds);
  const readout = `${label}, ${time}`;
  const expired = countdown && seconds === 0;
  const [minutes, remainingSeconds] = time.split(":");
  const digits = [minutes.slice(0, -1), minutes.slice(-1), ...remainingSeconds];
  const countdownStyle = countdown ? {
    "--filament-hue": `${-30 + Math.min(1, Math.max(0, seconds / HOUR_SECONDS)) * 85}deg`,
  } as React.CSSProperties : undefined;
  return (
    <div className={styles.clockFace} data-active={active || undefined} data-countdown={countdown || undefined} data-fallen={expired || undefined} data-long={(minutes.length > 2) || undefined} style={countdownStyle} role="timer" aria-label={readout} title={readout}>
      <span className={styles.clockLabel} data-long-label={(label.length > 10) || undefined} aria-hidden="true">{expired && <Flag />}{label}</span>
      <span aria-hidden="true">
        {CLOCK_PIECES.map((piece, index) => {
          const digit = <span className={styles.tubeDigit}>{digits[index]}</span>;
          const burned = burnedOut && piece === "rook";
          return (
            <span className={styles.clockTube} data-piece={piece} data-burned={burned || undefined} key={piece}>
              {countdown && <span className={styles.countdownLamp} />}
              {burned ? (
                <span className={styles.tubeFailure}>
                  <span className={styles.tubeDusk} />
                  {digit}
                  <span className={styles.tubeCrack} />
                  <span className={styles.tubeSurge} />
                  <span className={styles.tubeSmoke} />
                  <PauseOffscreen />
                </span>
              ) : digit}
            </span>
          );
        })}
        <span className={styles.tubeSeparator} />
      </span>
    </div>
  );
});

type OpeningTimer = { line: "chat" | "fallback"; startedAt: number; stoppedAt?: number };

function OpeningClockReadout({ timer, paused }: { timer: OpeningTimer; paused: boolean }) {
  const [elapsed, setElapsed] = useState(0);
  const { line, startedAt, stoppedAt } = timer;
  const fallback = line === "fallback";
  const running = stoppedAt === undefined && !paused;

  useEffect(() => {
    if (!running) return;
    if (!fallback) {
      const interval = window.setInterval(() => {
        setElapsed(Math.floor((performance.now() - startedAt) / 1000));
      }, 1000);
      return () => window.clearInterval(interval);
    }

    const duration = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? FALLBACK_OPENING_DURATION_MS.reduced : FALLBACK_OPENING_DURATION_MS.normal;
    let frame = requestAnimationFrame(tick);
    function tick(now: number) {
      const progress = Math.min(1, Math.max(0, (now - startedAt) / duration));
      setElapsed(Math.floor(progress * FALLBACK_SECONDS));
      if (progress < 1) frame = requestAnimationFrame(tick);
    }
    return () => cancelAnimationFrame(frame);
  }, [fallback, running, startedAt]);

  const timeUsed = stoppedAt === undefined ? elapsed
    : fallback ? FALLBACK_SECONDS : Math.floor((stoppedAt - startedAt) / 1000);
  const timeLeft = Math.max(0, HOUR_SECONDS - timeUsed);
  const blackout = !fallback && stoppedAt !== undefined;
  return (
    <div className={styles.chessClock} data-blackout={blackout || undefined}>
      <ClockReadout label="Time left" seconds={timeLeft} active={running && !fallback && timeLeft > 0} countdown />
      <ClockReadout label={fallback ? "What-if elapsed" : "Elapsed"} seconds={timeUsed} active={running && fallback} burnedOut={fallback && stoppedAt !== undefined} />
      <PauseOffscreen key={blackout ? "blackout" : "lit"} />
    </div>
  );
}

const MOVES: { line: OpeningLine; label: string }[] = [
  { line: "chat", label: "Paste the brief and ask AI to build it all" },
  { line: "fallback", label: "Test the model fallback" },
  { line: "docs", label: "Write a spec and plan the acceptance tests" },
];
const CHAT_MODES = {
  chat: { id: "full", label: "Full Access", icon: TriangleAlert, prompt: "Here’s the brief. Build the assistant. Do whatever you want." },
  fallback: { id: "limited", label: "Limited Access", icon: Lock, prompt: "Test the fallback with the sample questions. Keep the rest of the setup as it is." },
  docs: { id: "strict", label: "Strict Mode", icon: ShieldCheck, prompt: "Follow the spec. Plan the acceptance tests before writing code." },
} satisfies Record<OpeningLine, { id: string; label: string; icon: LucideIcon; prompt: string }>;

function OpeningChat({ line, children }: { line: OpeningLine; children?: ReactNode }) {
  const { id, label, icon: Icon, prompt } = CHAT_MODES[line];
  return (
    <div className={styles.agentChat} data-chat-mode={id}>
      <header className={styles.chatHeader}>
        <span className={styles.chatIdentity}><Terminal size={17} aria-hidden="true" />Coding agent</span>
        <span className={styles.accessMode}><Icon size={14} aria-hidden="true" />{label}</span>
      </header>
      <div className={styles.chatThread}>
        <div className={styles.userBubble}>
          <p className={styles.chatSender}>You</p>
          <p className={styles.composerPrompt}>{prompt}</p>
        </div>
        {children}
      </div>
    </div>
  );
}

const CHAT_UPDATES = [
  "Implemented chat and model fallback.",
  "Generated a test suite.",
  "Ran the suite. All tests passed.",
  "Tried the chat in the browser. It works.",
];
const OPENING_REMINDER_MS = 15_000;
const OPENING_IDLE_MS = 30_000;
const OPENING_CHOICE_PAUSE_MS = 4_000;
const OPENING_QUEEN_CUE_MS = 3_000;
const OPENING_REMINDER = "Hurry up. Pick a move before I play mine.";
const SKIP_ANSWER = "Fair enough. For this one, I started with a spec and planned the acceptance tests before writing any code.";
type OpeningTrigger = "user" | "idle";

const OpeningIntroduction = memo(function OpeningIntroduction({ introRef, hidden, answer, typingAnswer, reminder, onTyped }: {
  introRef: RefObject<HTMLDivElement | null>;
  hidden: boolean;
  answer: boolean;
  typingAnswer: boolean;
  reminder: number | false;
  onTyped: () => void;
}) {
  const text = answer ? SKIP_ANSWER : challengeIntroduction;
  const [secondsLeft, setSecondsLeft] = useState(15);
  useEffect(() => {
    if (reminder === false) return;
    const update = () => setSecondsLeft(Math.max(0, Math.ceil((reminder - performance.now()) / 1000)));
    update();
    const timer = window.setInterval(update, 200);
    return () => window.clearInterval(timer);
  }, [reminder]);
  const [typed, setTyped] = useState({ text: challengeIntroduction, count: challengeIntroduction.length });
  const characters = answer && !typingAnswer ? text.length : typed.text === text ? typed.count : 0;

  useEffect(() => {
    const element = introRef.current;
    if (!element || hidden || (answer && !typingAnswer)) return;
    const showMessage = () => {
      setTyped({ text, count: text.length });
      onTyped();
    };

    let timeout = 0;
    const typeMessage = () => {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        showMessage();
        return;
      }
      let count = 0;
      setTyped({ text, count });
      const typeLetter = () => {
        count += 1;
        setTyped({ text, count });
        if (count < text.length) timeout = window.setTimeout(typeLetter, 18);
        else if (answer) timeout = window.setTimeout(onTyped, 180);
        else onTyped();
      };
      timeout = window.setTimeout(typeLetter, 120);
    };

    if (answer) {
      typeMessage();
      return () => window.clearTimeout(timeout);
    }
    if (typeof IntersectionObserver === "undefined") {
      showMessage();
      return;
    }

    const observer = new IntersectionObserver(([entry]) => {
      if (!entry || entry.intersectionRatio < 0.5) return;
      observer.disconnect();
      typeMessage();
    }, { threshold: 0.5 });

    observer.observe(element);
    return () => { observer.disconnect(); window.clearTimeout(timeout); };
  }, [answer, hidden, introRef, onTyped, text, typingAnswer]);

  return (
    <div ref={introRef} className={styles.openingIntro} data-arriving={(!answer && characters < text.length) || undefined} data-answer-pending={typingAnswer || undefined} hidden={hidden}>
      <img src="/images/andrei-tekhtelev-avatar-240.webp" alt="Andrei Tekhtelev" width={62} height={62} loading="lazy" />
      <span className="sr-only" aria-live="polite">{text}</span>
      <p className={styles.introBubble} aria-hidden="true" data-skip-answer={answer || undefined}>
        <span data-typing={characters < text.length || undefined}>{text.slice(0, characters)}</span>
        <span className={styles.introUntyped}>{text.slice(characters)}</span>
      </p>
      {typingAnswer && <p className={`${styles.introBubble} ${styles.introPlaceholder}`} aria-hidden="true">{challengeIntroduction}</p>}
      {(!answer || typingAnswer) && <p className={`${styles.introBubble} ${styles.introReminder}`} data-visible={(!answer && reminder) || undefined}>{secondsLeft === 0 ? "OK, I’ll show you my choice." : OPENING_REMINDER}<span className={styles.autoCountdown}>{secondsLeft === 0 ? "I’ll start by writing a spec." : <>Auto-pick in <b>{secondsLeft}s</b></>}</span></p>}
      {!answer && <span className="sr-only" role="status">{reminder ? secondsLeft === 0 ? "OK, I’ll show you my choice. I’ll start by writing a spec." : OPENING_REMINDER : ""}</span>}
    </div>
  );
});

const FALLBACK_REPLIES: Record<Agent, string> = {
  claude: "You reached your token limits today.\u00a0😞",
  codex: "Oh. I’m out of tokens too. Sorry about that.\u00a0😬",
  copilot: "I’m so tired. I’m out of tokens.\u00a0😴",
  cursor: "Your token limit resets in 2028.\u00a0🥲",
};

function OpeningMove({ showCue, skipping, onReminderChange, onStart, onTimerChange, onSkip }: {
  showCue: boolean;
  skipping: boolean;
  onReminderChange: (deadline: number | false) => void;
  onStart: (trigger: OpeningTrigger) => void;
  onTimerChange: (timer: OpeningTimer | null) => void;
  onSkip: () => void;
}) {
  const [move, setMove] = useState<OpeningLine>();
  const [finished, setFinished] = useState(false);
  const [deployPhase, setDeployPhase] = useState<"deploy" | "dots" | "done">("deploy");
  const [showCheckmate, setShowCheckmate] = useState(false);
  const [queenWaiting, setQueenWaiting] = useState(false);
  const [chatPly, setChatPly] = useState(0);
  const [chatReview, setChatReview] = useState<"building" | "ready" | "approved" | "declined">("building");
  const [fallbackSpeaker, setFallbackSpeaker] = useState<Agent>();
  const unusedFallbackSpeakers = useRef<Agent[]>([]);
  const deploymentDecided = chatReview === "approved" || chatReview === "declined";
  useEffect(() => {
    if (move !== "chat" || !finished) {
      setDeployPhase("deploy");
      setShowCheckmate(false);
      return;
    }

    setDeployPhase("deploy");
    setShowCheckmate(false);
    const dotsTimer = window.setTimeout(() => setDeployPhase("dots"), 480);
    const doneTimer = window.setTimeout(() => setDeployPhase("done"), 1050);
    const checkmateTimer = window.setTimeout(() => setShowCheckmate(true), 1750);
    return () => {
      window.clearTimeout(dotsTimer);
      window.clearTimeout(doneTimer);
      window.clearTimeout(checkmateTimer);
    };
  }, [finished, move]);
  const boardReaction = move === "fallback" && fallbackSpeaker
    ? { speaker: fallbackSpeaker, text: FALLBACK_REPLIES[fallbackSpeaker] }
    : move === "chat" && deploymentDecided
      ? { speaker: "white-king", text: "Can we roll back the checkmate?\u00a0😬" } as const
      : undefined;
  const openingBoardRef = useRef<HTMLDivElement>(null);
  const focusMoves = useRef(false);
  const focusFeedback = useRef(false);
  const focusRetry = useRef(false);
  const choseManually = useRef(false);
  const attempt = useRef<{ scenario: OpeningLine; trigger: OpeningTrigger; startedAt: number } | null>(null);

  const recordChoice = useCallback((scenario: OpeningLine, trigger: OpeningTrigger) => {
    const startedAt = performance.now();
    attempt.current = { scenario, trigger, startedAt };
    onTimerChange(scenario === "docs" ? null : { line: scenario, startedAt });
    trackChallengeEvent("challenge_move", { scenario, trigger });
  }, [onTimerChange]);

  useEffect(() => {
    if (!showCue || move || choseManually.current) return;
    const deadline = performance.now() + OPENING_IDLE_MS;
    const reminderTimer = window.setTimeout(() => {
      if (!choseManually.current) onReminderChange(deadline);
    }, OPENING_REMINDER_MS);
    const moveTimer = window.setTimeout(() => {
      if (choseManually.current || attempt.current) return;
      onReminderChange(false);
      recordChoice("docs", "idle");
      setMove("docs");
    }, OPENING_IDLE_MS + OPENING_CHOICE_PAUSE_MS);
    return () => {
      window.clearTimeout(reminderTimer);
      window.clearTimeout(moveTimer);
    };
  }, [move, onReminderChange, recordChoice, showCue]);

  useEffect(() => {
    const board = openingBoardRef.current;
    if (!board || move || skipping) return;

    let timer = 0;
    const reveal = () => {
      setQueenWaiting(true);
      observer?.disconnect();
    };
    const observer = typeof IntersectionObserver === "undefined" ? undefined : new IntersectionObserver(([entry]) => {
      window.clearTimeout(timer);
      if (entry?.intersectionRatio >= 0.25) timer = window.setTimeout(reveal, OPENING_QUEEN_CUE_MS);
    }, { threshold: 0.25 });

    if (observer) observer.observe(board);
    else timer = window.setTimeout(reveal, OPENING_QUEEN_CUE_MS);
    return () => {
      window.clearTimeout(timer);
      observer?.disconnect();
    };
  }, [move, skipping]);

  const selectMove = (next?: OpeningLine) => {
    if (next === move) return;
    if (next === "fallback") {
      const available = unusedFallbackSpeakers.current.length ? unusedFallbackSpeakers.current : FALLBACK_AGENTS;
      const candidates = available.filter((agent) => agent !== fallbackSpeaker);
      const speaker = candidates[Math.floor(Math.random() * candidates.length)];
      unusedFallbackSpeakers.current = available.filter((agent) => agent !== speaker);
      setFallbackSpeaker(speaker);
    }
    if (next) {
      choseManually.current = true;
      recordChoice(next, "user");
    } else {
      onTimerChange(null);
    }
    setQueenWaiting(false);
    onReminderChange(false);
    focusRetry.current = false;
    setFinished(false);
    setChatPly(0);
    setChatReview("building");
    setMove(next);
  };
  const retry = () => {
    trackChallengeEvent("challenge_replay", { action: "try_again", trigger: "user" });
    focusMoves.current = true;
    selectMove();
  };
  const firstMove = useCallback((button: HTMLButtonElement | null) => {
    if (!button || !focusMoves.current) return;
    focusMoves.current = false;
    button.focus({ preventScroll: true });
  }, []);
  const feedbackControl = useCallback((feedback: HTMLDivElement | null) => {
    if (!feedback || !focusFeedback.current) return;
    focusFeedback.current = false;
    feedback.focus({ preventScroll: true });
  }, []);
  const skip = () => {
    choseManually.current = true;
    attempt.current = null;
    onSkip();
  };
  const reportMove = (ply: number) => {
    if (move === "chat") setChatPly(ply);
  };
  const askForApproval = useCallback(() => setChatReview("ready"), []);
  const reviewDeployment = (decision: "approved" | "declined", event: MouseEvent<HTMLButtonElement>) => {
    focusRetry.current = event.currentTarget.matches(":focus-visible");
    trackChallengeEvent("challenge_replay", {
      action: decision === "approved" ? "approve_deploy" : "decline_deploy",
      trigger: "user",
    });
    setChatReview(decision);
  };
  const retryControl = useCallback((button: HTMLButtonElement | null) => {
    if (!button || !focusRetry.current) return;
    focusRetry.current = false;
    button.focus({ preventScroll: true });
  }, []);
  const finishOpening = useCallback(() => {
    const current = attempt.current;
    if (!move || current?.scenario !== move) return;
    attempt.current = null;
    const stoppedAt = performance.now();
    trackChallengeEvent("challenge_outcome", {
      scenario: move,
      trigger: current.trigger,
      result: move === "docs" ? "accepted" : move === "chat" ? "checkmate" : "draw",
      duration_ms: Math.round(stoppedAt - current.startedAt),
    });
    if (move === "docs") {
      onStart(current.trigger);
      return;
    }
    onTimerChange({ line: move, startedAt: current.startedAt, stoppedAt });
    setFinished(true);
  }, [move, onStart, onTimerChange]);
  return (
    <article className={`${styles.card} ${styles.opening}`} data-kind="spec" inert={skipping || undefined}>
      <div className={styles.openingCopy}>
        <p className={styles.cardMeta}><span className={styles.kind}>Opening</span> AI assistant challenge</p>
        <div className={styles.openingHeading}>
          <h3 className={styles.cardTitle}>Your move</h3>
          <button type="button" className={styles.skipChallenge} data-analytics-id="challenge-skip" onClick={skip}>Skip challenge</button>
        </div>
        <p className={styles.did}>You’re playing White. The brief calls for a live assistant that answers from client documents. You have AI agents and one hour.</p>
      </div>
      <div ref={openingBoardRef} className={styles.openingBoard}>
        <ChallengeChessboard
          line={move}
          waiting={queenWaiting && !move && !skipping}
          paused={skipping}
          awaitingApproval={move === "chat" && !deploymentDecided}
          reaction={boardReaction}
          onPieceClick={() => {
            if (move) return;
            choseManually.current = true;
            onReminderChange(false);
          }}
          onApprovalReady={askForApproval}
          onPly={reportMove}
          onFinish={finishOpening}
        />
      </div>
      {!move && <div className={styles.moves} data-guide={showCue || undefined} role="group" aria-label="Choose your opening move">
        <p className={styles.movePrompt}><ArrowDown size={16} aria-hidden="true" />Choose an option to play your opening move.</p>
        {MOVES.map(({ line, label }, index) => (
          <button
            key={line}
            ref={index === 0 ? firstMove : undefined}
            type="button"
            data-analytics-id={`challenge-move-${line}`}
            onClick={(event) => {
              focusFeedback.current = event.currentTarget.matches(":focus-visible");
              selectMove(line);
            }}
          >{label}</button>
        ))}
      </div>}
      <div ref={move ? feedbackControl : undefined} className={styles.openingFeedback} tabIndex={move ? -1 : undefined} aria-live="polite">
        {move && <OpeningChat line={move}>
          {move === "chat" && <div className={styles.chatFeedback} data-finished={finished || undefined}>
            <div className={styles.promptTranscript}>
              <div className={styles.transcriptMessage} data-agent data-pending={chatPly < 2 || undefined}>
                <b>Agent</b>
                <ul>
                  {CHAT_UPDATES.map((update, index) => (
                    <li key={update} data-pending={chatPly < index + 2 || undefined}><Check size={14} aria-hidden="true" />{update}</li>
                  ))}
                </ul>
                <p className={styles.deployPrompt} data-pending={chatReview === "building" || undefined}>Ready to deploy. Deploy?</p>
              </div>
              <div className={styles.deploySlot}>
                <div className={styles.deployChoices} data-pending={chatReview !== "ready" || undefined}>
                  <button type="button" data-analytics-id="challenge-approve-deploy" className={styles.deployReply} disabled={chatReview !== "ready"} onClick={(event) => reviewDeployment("approved", event)}>Yes Deploy</button>
                  <button type="button" data-analytics-id="challenge-decline-deploy" className={`${styles.deployReply} ${styles.declineDeploy}`} disabled={chatReview !== "ready"} onClick={(event) => reviewDeployment("declined", event)}>No No No</button>
                </div>
                <div className={styles.transcriptMessage} data-pending={!deploymentDecided || undefined}><b>You</b><p>{chatReview === "declined" ? "No No No." : "Yes, deploy."}</p></div>
              </div>
            </div>
            <div className={`${styles.transcriptMessage} ${styles.deployApology}`} data-agent data-pending={!finished || undefined} aria-hidden={!finished || undefined}>
              <b>Agent</b>
              <div className={styles.deployStatus}>
                <p className={styles.deploySizer} aria-hidden="true">{chatReview === "declined" ? "Oops. I read “No No No” as “go go go” and deployed to prod. Sorry about that. You’re absolutely right. We should’ve waited." : "Production deployed. Everything is production-perfect. I handled it all."}</p>
                <p aria-live="polite">{deployPhase === "deploy" ? "Deploy" : deployPhase === "dots" ? "Deploy..." : chatReview === "declined" ? "Oops. I read “No No No” as “go go go” and deployed to prod. Sorry about that. You’re absolutely right. We should’ve waited." : "Production deployed. Everything is production-perfect. I handled it all."}</p>
              </div>
            </div>
            <div className={styles.reveal} data-result="mate" data-pending={!showCheckmate || undefined} aria-hidden={!showCheckmate || undefined} inert={!showCheckmate || undefined}>
              <p><b>Checkmate. The brief’s grounding rule failed.</b></p>
              <dl className={styles.reviewExchange}>
                <div><dt>Reviewer</dt><dd>Does Nimbus Edge support SAML 2.0?</dd></div>
                <div><dt>Assistant</dt><dd>Yes, Nimbus Edge supports SAML 2.0.</dd></div>
              </dl>
              <p>Nimbus Edge never appears in the supplied documents. The brief makes one unsupported answer an automatic failure. The green test suite never checked this case.</p>
              <button ref={showCheckmate ? retryControl : undefined} type="button" data-analytics-id="challenge-retry-checkmate" className={styles.retry} onClick={retry}>Try another move <RotateCcw size={14} aria-hidden="true" /></button>
            </div>
          </div>}
          {move === "docs" && <div className={styles.reveal} data-result="start">
            <p><b>Good move. Challenge accepted.</b> I used specification-driven development. I planned the acceptance tests, then had the agents build against the spec.</p>
          </div>}
          {move === "fallback" && !finished && <div className={styles.promptTranscript}>
            <div className={styles.transcriptMessage} data-agent><b>Agent</b><p>The backup is responding. I’m getting different answers to the same question.</p></div>
          </div>}
          {finished && move === "fallback" && <div className={styles.reveal} data-result="draw">
            <p><b>Draw by repetition.</b> The backup keeps answering. Without an agreed answer to check against, you spend three hours chasing the same inconsistencies.</p>
            <button ref={retryControl} type="button" data-analytics-id="challenge-retry-draw" className={styles.retry} onClick={retry}>Try another move <RotateCcw size={14} aria-hidden="true" /></button>
          </div>}
        </OpeningChat>}
      </div>
    </article>
  );
}

function DeadlineCard() {
  const remaining = board.flatMap(({ id, label }) => {
    const score = runs.afterCommit.items[id];
    return score && score[0] < score[1] ? [`${id}  ${score[0]} / ${score[1]}  ${label}`] : [];
  });
  return (
    <article className={`${styles.card} ${styles.deadlineCard}`}>
      <p className={styles.cardMeta}><span className={styles.kind}>Timed submission</span> First commit · minute 55</p>
      <h3 className={styles.cardTitle}>Core build submitted on time</h3>
      <p className={styles.did}>I implemented and tested the core requirements, including document-backed chat, provider fallback and usage tracking. The first commit included 76 automated tests.</p>
      <p className={styles.beatScore}><b>{runs.afterCommit.pass} / {runs.afterCommit.total}</b> Final live eval before the cutoff · three vendors</p>
      <p className={styles.did}>The eval exposed a recurring edge case. Some models answered the literal question and skipped details the brief required.</p>
      <figure className={`${styles.artifact} ${styles.excerpt}`}>
        <figcaption><b>Evidence</b> <span>{runs.afterCommit.label} · Original eval across three vendors</span></figcaption>
        <pre>{remaining.join("\n")}</pre>
      </figure>
    </article>
  );
}

function BonusCard() {
  return (
    <article className={styles.card} data-kind="bonus">
      <p className={styles.cardMeta}><span className={styles.kind}>Bonus hour</span> Three vendors</p>
      <h3 className={styles.cardTitle}>Close gaps and cover edge cases</h3>
      <dl className={`${styles.stats} ${styles.bonusScores}`}>
        <div><dt>Original eval</dt><dd><b>{runs.allGreen.pass}</b>/{runs.allGreen.total}</dd></div>
        <div><dt>Stricter eval</dt><dd><b>{runs.final.pass}</b>/{runs.final.total}</dd></div>
      </dl>
      <p className={styles.did}>I made the expected answer explicit for models that were skipping parts of it, then expanded the test set from 18 to 25 cases per model. The stricter set started at 61/75 and exposed more gaps before the final run passed.</p>
    </article>
  );
}

function useReplayHeight(
  frameRef: RefObject<HTMLDivElement | null>,
  contentRef: RefObject<HTMLDivElement | null>,
  enabled: boolean,
  layoutKey: string,
) {
  const updateLayout = useRef<(() => void) | null>(null);

  useLayoutEffect(() => {
    const frame = frameRef.current;
    const content = contentRef.current;
    if (!frame || !content) return;
    // Release any reservation left by an earlier session or a hot reload.
    frame.style.removeProperty("min-height");
    if (!enabled || typeof frame.animate !== "function") return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let size = content.getBoundingClientRect();
    let animation: Animation | null = null;
    const reset = () => {
      const previous = animation;
      animation = null;
      previous?.cancel();
      delete frame.dataset.replayResizing;
    };

    const resize = () => {
      const next = content.getBoundingClientRect();
      const previous = size;
      size = next;
      if (Math.abs(next.width - previous.width) >= 1 || reduceMotion.matches || frame.closest("[data-replay-handoff]")) {
        reset();
        return;
      }
      if (Math.abs(next.height - previous.height) < 1) return;

      const bounds = frame.getBoundingClientRect();
      const from = animation ? bounds.height : previous.height;
      reset();
      // Offscreen changes use natural layout and the browser's scroll anchoring.
      if (Math.abs(next.height - from) < 1 || bounds.bottom <= 0 || bounds.top >= window.innerHeight) return;

      frame.dataset.replayResizing = "";
      const transition = frame.animate([{ height: `${from}px` }, { height: `${next.height}px` }], {
        duration: 280, easing: "cubic-bezier(.4, 0, .2, 1)", fill: "backwards",
      });
      animation = transition;
      transition.onfinish = () => {
        // A newer resize may have interrupted this one. Never leave a fixed final height.
        if (animation === transition) reset();
      };
    };

    // Observe the natural size, so changing the outer frame cannot trigger its own transition.
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(resize);
    observer?.observe(content);
    updateLayout.current = resize;
    reduceMotion.addEventListener("change", reset);
    return () => {
      observer?.disconnect();
      updateLayout.current = null;
      reduceMotion.removeEventListener("change", reset);
      reset();
    };
  }, [contentRef, enabled, frameRef]);

  // Capture a chapter change before paint. The observer picks up later changes such as image loads.
  useLayoutEffect(() => { updateLayout.current?.(); }, [layoutKey]);
}

export function ChallengeTimelapse({ defaultEvidenceOpen = false }: { defaultEvidenceOpen?: boolean }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);
  const [reservedHeight, setReservedHeight] = useState(0);
  const resumeBottom = useRef<number | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry) return;
      if (!entry.isIntersecting) {
        if (!container.firstElementChild) return;
        // Keep the document geometry while unmounting all replay timers and state.
        setReservedHeight(container.getBoundingClientRect().height);
        setVisible(false);
      } else {
        if (!container.firstElementChild) {
          const bounds = container.getBoundingClientRect();
          // Returning from below: keep the following content at the same viewport position.
          resumeBottom.current = bounds.top < 0 && bounds.bottom <= window.innerHeight ? bounds.bottom : null;
        }
        setReservedHeight(0);
        setVisible(true);
      }
    }, { rootMargin: "300px 0px" });
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    const container = containerRef.current;
    const previousBottom = resumeBottom.current;
    if (!visible || !container || previousBottom === null) return;
    resumeBottom.current = null;
    const shift = container.getBoundingClientRect().bottom - previousBottom;
    // Account for any scroll anchoring the browser has already performed.
    if (Math.abs(shift) >= 1) window.scrollBy({ top: shift, behavior: "instant" });
  }, [visible]);

  return <div ref={containerRef} style={!visible && reservedHeight ? { minHeight: reservedHeight } : undefined}>
    {visible && <ChallengeTimelapseSession defaultEvidenceOpen={defaultEvidenceOpen} />}
  </div>;
}

function ChallengeTimelapseSession({ defaultEvidenceOpen }: { defaultEvidenceOpen: boolean }) {
  const [seconds, setSeconds] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [opening, setOpening] = useState(true);
  const [skipAnswer, setSkipAnswer] = useState<"typing" | "shown" | null>(null);
  const [openingTimer, setOpeningTimer] = useState<OpeningTimer | null>(null);
  const [evidenceMode, setEvidenceMode] = useState<"closed" | "open" | "handoff">(defaultEvidenceOpen ? "open" : "closed");
  const [introTyped, setIntroTyped] = useState(false);
  const [introReminder, setIntroReminder] = useState<number | false>(false);
  const [bonusCue, setBonusCue] = useState(false);
  const rootRef = useRef<HTMLElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const replayContentRef = useRef<HTMLDivElement>(null);
  const replaySceneRef = useRef<HTMLDivElement>(null);
  const evidenceFrameRef = useRef<HTMLDivElement>(null);
  const evidenceBodyRef = useRef<HTMLDivElement>(null);
  const introRef = useRef<HTMLDivElement>(null);
  const playControl = useRef<HTMLButtonElement>(null);
  const focusPlayback = useRef(false);
  const focusAfterSkip = useRef(false);
  const replayHandoff = useRef<{
    stage: HTMLElement;
    parts: { node: HTMLElement; height: number }[];
    animations: Animation[];
    scrollTop: number;
    scrollLeft: number;
  } | null>(null);
  const position = useRef(0);
  const preloaded = useRef(false);
  const deepLinkRecorded = useRef(false);
  const evidenceOpen = evidenceMode !== "closed";

  const stopReplayHandoff = useCallback(() => {
    const handoff = replayHandoff.current;
    if (!handoff) return;
    replayHandoff.current = null;
    handoff.animations.forEach((animation) => animation.cancel());
    handoff.stage.removeAttribute("data-replay-handoff");
  }, []);

  const seek = useCallback((next: number) => {
    position.current = Math.max(0, Math.min(TOTAL_SECONDS, next));
    setSeconds(position.current);
  }, []);

  // The screenshot evidence is only needed when the visitor opens it.
  const preload = useCallback(() => {
    if (preloaded.current) return;
    preloaded.current = true;
    for (const screen of Object.values(screens)) { const image = new Image(); image.src = screen.image; }
  }, []);

  useEffect(() => {
    if (!playing) return;
    const node = rootRef.current;
    let last = performance.now();
    let frame = 0;
    let onScreen = true;
    let finished = false;
    // Stop drawing offscreen. Catch up when the player nears the viewport again, stopping at the
    // next checkpoint if the elapsed time would have taken playback past it.
    const tick = (now: number) => {
      // A queued frame can have started before this effect, so its timestamp may precede `last`.
      const elapsed = Math.max(0, now - last);
      last = Math.max(last, now);
      const next = position.current + elapsed / 1000;
      const checkpoint = CHECKPOINTS.find((stop) => position.current < stop && next >= stop);
      seek(checkpoint ?? next);
      if (checkpoint !== undefined || next >= TOTAL_SECONDS) {
        if (checkpoint === undefined) trackChallengeEvent("challenge_replay", { action: "complete", trigger: "playback" });
        else trackChallengeEvent("challenge_replay", { action: "checkpoint", trigger: "playback", checkpoint: checkpoint === DEADLINE ? "deadline" : "bonus_result" });
        finished = true;
        frame = 0;
        setPlaying(false);
        return;
      }
      frame = onScreen ? requestAnimationFrame(tick) : 0;
    };
    frame = requestAnimationFrame(tick);
    const observer = node && typeof IntersectionObserver !== "undefined" ? new IntersectionObserver((entries) => {
      onScreen = Boolean(entries[entries.length - 1]?.isIntersecting);
      if (onScreen && !frame && !finished) frame = requestAnimationFrame(tick);
    }, { rootMargin: "100% 0px" }) : null;
    if (node) observer?.observe(node);
    return () => { cancelAnimationFrame(frame); observer?.disconnect(); };
  }, [playing, seek]);

  const pauseAt = useCallback((target: number) => {
    stopReplayHandoff();
    setPlaying(false);
    setOpening(false);
    setSkipAnswer((answer) => answer === "typing" ? null : answer);
    focusAfterSkip.current = false;
    seek(target);
  }, [seek, stopReplayHandoff]);

  // ?at=<chapter>[:fraction] opens paused there (the chapter's end by default), so a link can
  // point at one decision or one moment of it.
  useEffect(() => {
    const [id, fraction] = (new URLSearchParams(window.location.search).get("at") ?? "").split(":");
    if (id === "deadline" || id === "bonus-result") {
      if (!deepLinkRecorded.current) {
        deepLinkRecorded.current = true;
        trackChallengeEvent("challenge_replay", { action: "checkpoint", trigger: "deep_link", checkpoint: id === "deadline" ? "deadline" : "bonus_result" });
      }
      pauseAt(id === "deadline" ? DEADLINE : BONUS_RESULT);
      return;
    }
    const index = chapters.findIndex((chapter) => chapter.id === id);
    if (index < 0) return;
    if (!deepLinkRecorded.current) {
      deepLinkRecorded.current = true;
      trackChallengeEvent("challenge_replay", { action: "chapter", trigger: "deep_link", chapter: chapters[index].id });
    }
    const share = Number(fraction);
    pauseAt(chapterStarts[index] + chapters[index].seconds * (fraction && share >= 0 && share <= 1 ? share : 0.999));
  }, [pauseAt]);

  const snap = snapshot(seconds);
  const { chapter, index } = snap;
  const atDeadline = seconds === DEADLINE;
  const startBonus = useCallback((trigger: "user" | "idle") => {
    trackChallengeEvent("challenge_replay", { action: "bonus_start", trigger, chapter: chapter.id });
    seek(BONUS_START);
    setPlaying(true);
  }, [chapter.id, seek]);

  useEffect(() => {
    const stage = rootRef.current;
    const button = playControl.current;
    if (!atDeadline || playing || !stage || !button) return;
    if (focusPlayback.current) {
      focusPlayback.current = false;
      button.focus({ preventScroll: true });
    }

    let visible = typeof IntersectionObserver === "undefined";
    let cueTimer = 0;
    let playTimer = 0;
    const clearTimers = () => {
      window.clearTimeout(cueTimer);
      window.clearTimeout(playTimer);
    };
    const canAutoplay = () => {
      const active = document.activeElement;
      const readingWithKeyboard = active && active !== button && stage.contains(active) && active.matches(":focus-visible");
      return visible && !document.hidden && !readingWithKeyboard;
    };
    const restartIdleWait = () => {
      clearTimers();
      setBonusCue(false);
      if (!canAutoplay()) return;
      cueTimer = window.setTimeout(() => setBonusCue(true), BONUS_CUE_MS);
      playTimer = window.setTimeout(() => {
        if (canAutoplay()) startBonus("idle");
      }, BONUS_AUTOPLAY_MS);
    };
    const observer = typeof IntersectionObserver !== "undefined" ? new IntersectionObserver((entries) => {
      const next = (entries.at(-1)?.intersectionRatio ?? 0) >= 0.5;
      if (visible === next) return;
      visible = next;
      restartIdleWait();
    }, { threshold: 0.5 }) : null;
    const readingEvents = ["pointerdown", "focusin", "focusout", "wheel"] as const;
    readingEvents.forEach((event) => stage.addEventListener(event, restartIdleWait, { passive: true }));
    document.addEventListener("keydown", restartIdleWait);
    document.addEventListener("visibilitychange", restartIdleWait);
    if (observer) observer.observe(button);
    else restartIdleWait();

    return () => {
      clearTimers();
      observer?.disconnect();
      readingEvents.forEach((event) => stage.removeEventListener(event, restartIdleWait));
      document.removeEventListener("keydown", restartIdleWait);
      document.removeEventListener("visibilitychange", restartIdleWait);
      setBonusCue(false);
    };
  }, [atDeadline, playing, startBonus]);
  const atBonusResult = seconds === BONUS_RESULT;
  const atCheckpoint = atDeadline || atBonusResult;
  const ended = seconds >= TOTAL_SECONDS;
  const inHour = chapters.filter((item) => item.hour === chapter.hour);
  const step = inHour.indexOf(chapter) + 1;
  const chapterRun = chapter.effects.some(({ run }) => run === snap.lastRun) ? snap.lastRun : null;

  const jump = useCallback((target: number) => {
    const next = Math.max(0, Math.min(chapters.length - 1, target));
    trackChallengeEvent("challenge_replay", { action: "chapter", trigger: "user", chapter: chapters[next].id });
    pauseAt(chapterStarts[next]);
  }, [pauseAt]);
  const open = () => {
    trackChallengeEvent("challenge_replay", { action: "opening", trigger: "user" });
    pauseAt(0);
    setOpeningTimer(null);
    setSkipAnswer(null);
    setEvidenceMode(defaultEvidenceOpen ? "open" : "closed");
    setIntroTyped(false);
    setIntroReminder(false);
    setOpening(true);
  };
  const jumpToCheckpoint = (target: number) => {
    trackChallengeEvent("challenge_replay", { action: "checkpoint", trigger: "user", checkpoint: target === DEADLINE ? "deadline" : "bonus_result" });
    pauseAt(target);
    rootRef.current?.scrollIntoView({ block: "start", behavior: "instant" });
  };
  const startRound = useCallback((trigger: OpeningTrigger, restoreFocus = false) => {
    trackChallengeEvent("challenge_replay", { action: "start", trigger });
    stopReplayHandoff();
    const stage = rootRef.current;
    const header = headerRef.current;
    const content = replayContentRef.current;
    if (stage && header && content) {
      replayHandoff.current = {
        stage,
        parts: [stage, header, content].map((node) => ({ node, height: node.getBoundingClientRect().height })),
        animations: [],
        scrollTop: window.scrollY,
        scrollLeft: window.scrollX,
      };
      stage.setAttribute("data-replay-handoff", "");
    }
    focusPlayback.current = Boolean(stage?.contains(document.activeElement)) || restoreFocus;
    setOpening(false);
    setEvidenceMode("handoff");
    preload();
    setPlaying(true);
  }, [preload, stopReplayHandoff]);
  const skipOpening = () => {
    focusAfterSkip.current = Boolean(rootRef.current?.contains(document.activeElement));
    trackChallengeEvent("challenge_replay", { action: "skip_challenge", trigger: "user" });
    setIntroReminder(false);
    setSkipAnswer("typing");
    introRef.current?.scrollIntoView({
      block: "nearest",
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  };
  const finishSkipAnswer = useCallback(() => {
    setOpeningTimer(null);
    setSkipAnswer("shown");
    startRound("user", focusAfterSkip.current && document.activeElement === document.body);
    focusAfterSkip.current = false;
  }, [startRound]);
  useLayoutEffect(() => {
    const handoff = replayHandoff.current;
    if (opening || !handoff) return;
    // Read every natural height before setting any animated heights.
    const changes = handoff.parts.map(({ node, height }) => ({ node, height, next: node.getBoundingClientRect().height }));
    if (typeof handoff.stage.animate === "function" && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      for (const { node, height, next } of changes) {
        if (Math.abs(height - next) < 1) continue;
        handoff.animations.push(node.animate([{ height: `${height}px` }, { height: `${next}px` }], {
          duration: 440, easing: "cubic-bezier(.4, 0, .2, 1)", fill: "backwards",
        }));
      }
    }
    // Measuring the final layout can itself adjust the page's scroll anchor.
    if (window.scrollY !== handoff.scrollTop || window.scrollX !== handoff.scrollLeft) {
      window.scrollTo({ top: handoff.scrollTop, left: handoff.scrollLeft, behavior: "instant" });
    }
    const release = () => { if (replayHandoff.current === handoff) stopReplayHandoff(); };
    const frame = handoff.animations.length ? 0 : requestAnimationFrame(release);
    if (handoff.animations.length) void Promise.allSettled(handoff.animations.map((animation) => animation.finished)).then(release);
    return () => {
      cancelAnimationFrame(frame);
      release();
    };
  }, [opening, stopReplayHandoff]);
  const sceneKey = atDeadline ? "deadline" : atBonusResult ? "bonus-result" : `${chapter.id}:${chapterRun?.label ?? ""}`;
  useReplayHeight(replayContentRef, replaySceneRef, true, opening ? "opening" : sceneKey);
  useReplayHeight(evidenceFrameRef, evidenceBodyRef, !opening && evidenceOpen, `${chapter.id}:${snap.mode}:${snap.screen?.def.image ?? ""}`);
  const guideOpening = useCallback(() => setIntroTyped(true), []);
  const playbackButton = useCallback((node: HTMLButtonElement | null) => {
    playControl.current = node;
    if (!node || !focusPlayback.current) return;
    focusPlayback.current = false;
    node.focus({ preventScroll: true });
  }, []);
  const toggle = () => {
    if (!playing && atDeadline) {
      startBonus("user");
      return;
    }
    const action = playing ? "pause" : ended ? "restart" : "resume";
    trackChallengeEvent("challenge_replay", { action, trigger: "user", chapter: chapter.id });
    if (!playing && atBonusResult) seek(AFTER_START);
    else if (!playing && ended) seek(0);
    setPlaying((value) => !value);
  };
  const toggleEvidence = () => {
    trackChallengeEvent("challenge_replay", { action: evidenceOpen ? "hide_evidence" : "show_evidence", trigger: "user", chapter: chapter.id });
    stopReplayHandoff();
    if (!evidenceOpen) {
      setPlaying(false);
      preload();
    }
    setEvidenceMode(evidenceOpen ? "closed" : "open");
  };

  const inChallenge = chapter.hour === 1;
  const visibleOpeningTimer = opening ? openingTimer : null;
  const inLoop = visibleOpeningTimer?.line === "fallback";
  const loopFinished = inLoop && visibleOpeningTimer.stoppedAt !== undefined;
  const timeLeft = atDeadline || !inChallenge ? 0 : Math.ceil((60 - snap.minuteOfHour) * 60);
  const timeUsed = atCheckpoint || chapter.hour === 3 ? HOUR_SECONDS : Math.floor(snap.minuteOfHour * 60);
  const clockStatus = atDeadline ? "First hour complete" : atBonusResult ? "Bonus hour results" : inChallenge ? "60-minute challenge" : chapter.hour === 2 ? "Bonus hour" : "After the sprint";
  const clockNote = atDeadline ? "Submission cutoff" : !atBonusResult && chapter.hour !== 3 ? <>Replay timings are approximate,<br />but based on real commits.</> : null;
  const statusLabel = inLoop ? (loopFinished ? "Draw" : "Perpetual check") : clockStatus;
  const statusNote = inLoop ? (loopFinished ? "3 hours spent chasing answers" : "Time spent chasing answers") : clockNote;
  const typingSkipAnswer = skipAnswer === "typing";
  const showSkipAnswer = skipAnswer !== null;
  const playLabel = playing ? "Pause" : atDeadline ? "See bonus-hour improvements" : atBonusResult ? "Watch what came next" : ended ? "Replay" : seconds > 0 ? "Resume replay" : "Play the 1-minute replay";

  return (
    <section ref={rootRef} className={styles.stage} data-analytics-feature="technical_challenge" data-hour={chapter.hour} data-deadline={atDeadline || undefined} data-loop={inLoop || undefined} aria-label="AI Coding on the Clock replay">
      <header ref={headerRef} className={styles.top} data-opening={opening || undefined}>
        <div className={styles.clockContext}>
          <p className={styles.kicker}><span className={styles.rec} data-on={playing || undefined} aria-hidden="true" />AI-assisted coding</p>
          <div className={styles.clockStatus}>
            <span className={styles.hourChip}>{statusLabel}</span>
            {(!opening || statusNote) && <p className={styles.clockNote} aria-hidden={!statusNote || undefined}>{statusNote}</p>}
          </div>
        </div>
        <div className={styles.clockStack}>
          {visibleOpeningTimer ? <OpeningClockReadout key={visibleOpeningTimer.startedAt} timer={visibleOpeningTimer} paused={typingSkipAnswer} /> : (
            <div className={styles.chessClock}>
              <ClockReadout label="Time left" seconds={timeLeft} active={playing && inChallenge} countdown />
              <ClockReadout label={inChallenge ? "Elapsed" : "Bonus elapsed"} seconds={timeUsed} active={playing && chapter.hour === 2} />
              <PauseOffscreen />
            </div>
          )}
        </div>
        <div className={styles.replayActions} data-opening={opening || undefined} data-introduction={(opening || showSkipAnswer) || undefined}>
          <OpeningIntroduction introRef={introRef} hidden={!opening && !showSkipAnswer} answer={showSkipAnswer} typingAnswer={typingSkipAnswer} reminder={introReminder} onTyped={showSkipAnswer ? finishSkipAnswer : guideOpening} />
          {!opening && <button ref={playbackButton} type="button" data-analytics-id={playing ? "challenge-pause-replay" : atDeadline ? "challenge-start-bonus" : "challenge-play-replay"} className={styles.play} data-bonus-cue={(atDeadline && !playing && bonusCue) || undefined} onClick={toggle}>
            {playing ? <Pause size={17} aria-hidden="true" /> : atCheckpoint ? <ArrowRight size={17} aria-hidden="true" /> : ended ? <RotateCcw size={17} aria-hidden="true" /> : <Play size={17} aria-hidden="true" />}
            {playLabel}
          </button>}
        </div>
      </header>

      {!opening && (
        <ChapterTrack hour={chapter.hour} index={index} progress={snap.progress} onJump={jump} />
      )}

      <div ref={replayContentRef} className={styles.replayContent}>
        <div ref={replaySceneRef} className={styles.replayScene}>
          <div className={styles.activeScene}>
          {opening ? <OpeningMove showCue={introTyped && !typingSkipAnswer} skipping={typingSkipAnswer} onReminderChange={setIntroReminder} onStart={startRound} onTimerChange={setOpeningTimer} onSkip={skipOpening} />
            : atDeadline ? <DeadlineCard />
            : atBonusResult ? <BonusCard />
            : <DecisionResult key={chapter.id} chapter={chapter} run={chapterRun} />}
          </div>
        </div>
      </div>

      {!opening && <div className={styles.replayFooter}>
        <nav className={styles.controls} aria-label="Step navigation">
          <button type="button" data-analytics-id="challenge-previous-step" className={styles.ghost} onClick={() => jump(atCheckpoint ? index : index - 1)} disabled={index === 0}><ChevronLeft size={16} aria-hidden="true" />Previous step</button>
          <button type="button" data-analytics-id="challenge-next-step" className={styles.ghost} onClick={() => jump(index + 1)} disabled={index === chapters.length - 1}>Next step<ChevronRight size={16} aria-hidden="true" /></button>
        </nav>
        <button type="button" data-analytics-id={evidenceOpen ? "challenge-hide-evidence" : "challenge-show-evidence"} className={styles.ghost} aria-expanded={evidenceOpen} aria-controls="challenge-evidence" onClick={toggleEvidence}>
          <FileCheck2 size={16} aria-hidden="true" />{evidenceOpen ? "Hide full evidence and steps" : "Show full evidence and steps"}
        </button>
      </div>}

      {!opening && (
        <div id="challenge-evidence" className={styles.evidence} data-handoff={evidenceMode === "handoff" || undefined} hidden={!evidenceOpen}>
          {evidenceOpen && <div className={styles.evidenceContent}>
            <div ref={evidenceFrameRef} className={styles.evidenceFrame}>
              <div ref={evidenceBodyRef} className={styles.body}>
                <ChapterEvidence key={chapter.id} chapter={chapter} step={step} steps={inHour.length} defaultEvidenceOpen={defaultEvidenceOpen} />
                {snap.mode === "browser" && snap.screen ? (
                  <div className={styles.browserWrap}>
                    <MiniBoard tiles={snap.tiles} passing={snap.passing} />
                    <Browser screen={snap.screen.def} progress={snap.screen.progress} />
                  </div>
                ) : (
                  <div className={styles.board} data-celebrate={snap.mode === "celebrate" || undefined} aria-label="What the brief demands, and its state">
                    {GROUPS.map((group) => (
                      <div key={group.title} className={styles.group}>
                        <p className={styles.groupTitle}>{group.title}</p>
                        <ul className={styles.tiles}>
                          {board.filter((item) => group.tiers.includes(item.tier)).map((item) => <Tile key={item.id} item={item} tile={snap.tiles[item.id]} />)}
                        </ul>
                      </div>
                    ))}
                    <ul className={styles.legend} aria-label="Legend">
                      {(["defined", "pass", "partial", "fail"] as const).map((status) => {
                        const { icon: Icon, label } = STATUS[status];
                        return <li key={status} data-status={status}><span><Icon size={11} strokeWidth={2.8} aria-hidden="true" /></span>{label}</li>;
                      })}
                    </ul>
                    {snap.mode === "celebrate" && <Celebration />}
                  </div>
                )}
              </div>
            </div>
          </div>}
        </div>
      )}
      {!opening && inChallenge && (
        <ChapterTrack hour={2} index={index} progress={0} preview onJump={(target) => {
          jump(target);
          rootRef.current?.scrollIntoView({ block: "start", behavior: "instant" });
        }} />
      )}
      {!atDeadline && <details className={styles.replayJump}>
        <summary className={styles.ghost} data-analytics-id="challenge-jump-menu">Jump to <ChevronDown size={16} aria-hidden="true" /></summary>
        <nav className={styles.replayShortcuts} aria-label="Replay shortcuts">
          {!opening && <button type="button" data-analytics-id="challenge-opening" className={styles.ghost} onClick={() => {
            open();
            rootRef.current?.scrollIntoView({ block: "start", behavior: "instant" });
          }}>Opening</button>}
          <button type="button" data-analytics-id="challenge-deadline" className={styles.ghost} onClick={(event) => {
            focusPlayback.current = event.currentTarget.matches(":focus-visible");
            jumpToCheckpoint(DEADLINE);
          }}><Flag size={15} aria-hidden="true" />At the deadline</button>
          <button type="button" data-analytics-id="challenge-bonus-result" className={styles.ghost} aria-pressed={atBonusResult} onClick={() => jumpToCheckpoint(BONUS_RESULT)}>Bonus result</button>
        </nav>
      </details>}
      <p className="sr-only" aria-live="polite">
        {atDeadline ? `Core build submitted on time. ${runs.afterCommit.pass} of ${runs.afterCommit.total} eval checks passing.` : atBonusResult ? `Bonus hour complete. ${runs.final.pass} of ${runs.final.total} checks passing on the stricter eval.` : !opening ? `${chapter.title} Decision. ${chapter.decision} Result. ${chapter.result}` : ""}
      </p>
    </section>
  );
}
