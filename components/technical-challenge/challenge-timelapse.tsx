"use client";

import { memo, useCallback, useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import type { LucideIcon } from "lucide-react";
import {
  ArrowDown, ArrowRight, Check, ChevronLeft, ChevronRight, Clock3, FileCheck2, Flag, FlaskConical, Library, Lightbulb, Lock, MessageSquare, MousePointer2,
  Pause, Play, RotateCcw, ShieldAlert, ShieldCheck, TriangleAlert, X,
} from "lucide-react";
import { trackPortfolioEvent } from "@/lib/portfolio-analytics";
import { board, challengeIntroduction, chapterStarts, chapters, REQUIRED_IDS, runs, screens, snapshot, TOTAL_SECONDS } from "@/lib/technical-challenge/story";
import type { BoardItem, BrowserTab, Chapter, EvalRun, ItemTier, Screen, TileState, TileStatus } from "@/lib/technical-challenge/story";
import { ChallengeChessboard, FALLBACK_OPENING_DURATION_MS } from "./challenge-chessboard";
import type { OpeningLine } from "./challenge-chessboard";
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
const HOURS = [
  { hour: 1 as const, title: "One-hour core challenge", note: "60 min" },
  { hour: 2 as const, title: "Bonus hour, by choice", note: "60 min" },
  { hour: 3 as const, title: "After the sprint", note: "later" },
];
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
const DEADLINE = chapterStarts[chapters.findIndex(({ hour }) => hour === 2)] - 0.001;
const BONUS_RESULT = chapterStarts[chapters.findIndex(({ hour }) => hour === 3)] - 0.001;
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
const SEGMENTS = ["a", "b", "c", "d", "e", "f", "g"];
const LIT_SEGMENTS: Record<string, string> = {
  "0": "abcdef", "1": "bc", "2": "abdeg", "3": "abcdg", "4": "bcfg",
  "5": "acdfg", "6": "acdefg", "7": "abc", "8": "abcdefg", "9": "abcdfg",
};

const ClockReadout = memo(function ClockReadout({ label, seconds, active, fallen = false }: {
  label: string;
  seconds: number;
  active: boolean;
  fallen?: boolean;
}) {
  const time = formatClock(seconds);
  return (
    <div className={styles.clockFace} data-active={active || undefined} data-fallen={fallen || undefined} role="timer" aria-label={`${label}, ${time}`}>
      <span className={styles.clockLabel} aria-hidden="true">{label}{fallen && <Flag size={12} />}</span>
      <span className={styles.clockDigits} aria-hidden="true">
        {Array.from(time, (digit, i) => digit === ":" ? <span key={i} className={styles.colon} /> : (
          <span key={i} className={styles.digit}>
            {SEGMENTS.map((segment) => <i key={segment} data-segment={segment} data-lit={LIT_SEGMENTS[digit].includes(segment) || undefined} />)}
          </span>
        ))}
      </span>
    </div>
  );
});

const HOUR_SECONDS = 60 * 60;
const FALLBACK_SECONDS = 3 * HOUR_SECONDS;

function FallbackClock({ finished }: { finished: boolean }) {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (finished) return;
    const duration = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? FALLBACK_OPENING_DURATION_MS.reduced : FALLBACK_OPENING_DURATION_MS.normal;
    const startedAt = performance.now();
    let frame = requestAnimationFrame(tick);
    function tick(now: number) {
      const progress = Math.min(1, Math.max(0, (now - startedAt) / duration));
      setElapsed(Math.floor(progress * FALLBACK_SECONDS));
      if (progress < 1) frame = requestAnimationFrame(tick);
    }
    return () => cancelAnimationFrame(frame);
  }, [finished]);

  const timeUsed = finished ? FALLBACK_SECONDS : elapsed;
  const timeLeft = Math.max(0, HOUR_SECONDS - timeUsed);
  return (
    <>
      <div className={styles.chessClock}>
        <ClockReadout label="Time left" seconds={timeLeft} active={timeLeft > 0} fallen={timeLeft === 0} />
        <ClockReadout label="What-if elapsed" seconds={timeUsed} active={!finished} />
      </div>
      <div className={styles.clockStatus}>
        <span className={styles.hourChip}>{finished ? "Draw" : "Perpetual check"}</span>
        <p className={styles.clockNote}>{finished ? "3 hours spent chasing answers" : "Time spent chasing answers"}</p>
      </div>
    </>
  );
}

const MOVES: { line: OpeningLine; label: string }[] = [
  { line: "chat", label: "Paste the brief and ask AI to build it all" },
  { line: "fallback", label: "Test the model fallback" },
  { line: "docs", label: "Write a spec and plan the acceptance tests" },
];
const CHAT_UPDATES = [
  "Implemented chat and model fallback.",
  "Generated a test suite.",
  "Ran the suite. All tests passed.",
  "Tried the chat in the browser. It works.",
];
const OPENING_REMINDER_MS = 15_000;
const OPENING_IDLE_MS = 30_000;
const REDUCED_MOTION_QUEEN_CUE_MS = 5_000;
const OPENING_REMINDER = "Hurry up. Pick a move before I play mine.";
type LoopClock = "idle" | "running" | "finished";
type OpeningTrigger = "user" | "idle";

const OpeningIntroduction = memo(function OpeningIntroduction({ hidden, reminder, onTyped }: { hidden: boolean; reminder: boolean; onTyped: () => void }) {
  const bubble = useRef<HTMLDivElement>(null);
  const [characters, setCharacters] = useState(challengeIntroduction.length);

  useEffect(() => {
    const element = bubble.current;
    if (!element) return;
    if (typeof IntersectionObserver === "undefined") {
      onTyped();
      return;
    }

    let timeout = 0;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry || entry.intersectionRatio < 0.5) return;
      observer.disconnect();
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        onTyped();
        return;
      }
      let count = 0;
      setCharacters(count);
      const typeLetter = () => {
        count += 1;
        setCharacters(count);
        if (count < challengeIntroduction.length) timeout = window.setTimeout(typeLetter, 18);
        else onTyped();
      };
      timeout = window.setTimeout(typeLetter, 120);
    }, { threshold: 0.5 });

    observer.observe(element);
    return () => { observer.disconnect(); window.clearTimeout(timeout); };
  }, [onTyped]);

  return (
    <div ref={bubble} className={styles.openingIntro} data-arriving={characters < challengeIntroduction.length || undefined} hidden={hidden}>
      <img src="/images/andrei-tekhtelev-avatar-240.webp" alt="Andrei Tekhtelev" width={62} height={62} loading="lazy" />
      <p className={styles.introBubble}>
        <span className="sr-only">{challengeIntroduction}</span>
        <span aria-hidden="true">
          <span data-typing={characters < challengeIntroduction.length || undefined}>{challengeIntroduction.slice(0, characters)}</span>
          <span className={styles.introUntyped}>{challengeIntroduction.slice(characters)}</span>
        </span>
      </p>
      <p className={`${styles.introBubble} ${styles.introReminder}`} data-visible={reminder || undefined} aria-hidden="true">{OPENING_REMINDER}</p>
      <span className="sr-only" role="status">{reminder ? OPENING_REMINDER : ""}</span>
    </div>
  );
});

function OpeningMove({ showCue, onReminderChange, onStart, onLoopChange }: {
  showCue: boolean;
  onReminderChange: (visible: boolean) => void;
  onStart: (trigger: OpeningTrigger) => void;
  onLoopChange: (clock: LoopClock) => void;
}) {
  const [move, setMove] = useState<OpeningLine>();
  const [finished, setFinished] = useState(false);
  const [queenWaiting, setQueenWaiting] = useState(false);
  const [chatPly, setChatPly] = useState(0);
  const [chatReview, setChatReview] = useState<"building" | "ready" | "approved">("building");
  const firstMove = useRef<HTMLButtonElement>(null);
  const focusRetry = useRef(false);
  const choseManually = useRef(false);
  const attempt = useRef<{ scenario: OpeningLine; trigger: OpeningTrigger; startedAt: number } | null>(null);

  const recordChoice = useCallback((scenario: OpeningLine, trigger: OpeningTrigger) => {
    attempt.current = { scenario, trigger, startedAt: performance.now() };
    trackChallengeEvent("challenge_move", { scenario, trigger });
  }, []);

  useEffect(() => {
    if (!showCue || move || choseManually.current) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const queenTimer = reducedMotion ? window.setTimeout(() => {
      if (!choseManually.current) setQueenWaiting(true);
    }, REDUCED_MOTION_QUEEN_CUE_MS) : 0;
    const reminderTimer = window.setTimeout(() => {
      if (!choseManually.current) onReminderChange(true);
    }, OPENING_REMINDER_MS);
    const moveTimer = window.setTimeout(() => {
      if (choseManually.current || attempt.current) return;
      onReminderChange(false);
      recordChoice("docs", "idle");
      setMove("docs");
    }, OPENING_IDLE_MS);
    return () => {
      window.clearTimeout(queenTimer);
      window.clearTimeout(reminderTimer);
      window.clearTimeout(moveTimer);
    };
  }, [move, onReminderChange, recordChoice, showCue]);

  const selectMove = (next?: OpeningLine) => {
    if (next === move) return;
    if (next) {
      choseManually.current = true;
      recordChoice(next, "user");
    }
    setQueenWaiting(false);
    onReminderChange(false);
    focusRetry.current = false;
    setFinished(false);
    setChatPly(0);
    setChatReview("building");
    onLoopChange(next === "fallback" ? "running" : "idle");
    setMove(next);
  };
  const retry = () => {
    trackChallengeEvent("challenge_replay", { action: "try_again", trigger: "user" });
    selectMove();
    firstMove.current?.focus({ preventScroll: true });
  };
  const reportMove = (ply: number) => {
    if (move === "chat") setChatPly(ply);
  };
  const askForApproval = useCallback(() => setChatReview("ready"), []);
  const retryControl = useCallback((button: HTMLButtonElement | null) => {
    if (!button || !focusRetry.current) return;
    focusRetry.current = false;
    button.focus({ preventScroll: true });
  }, []);
  const finishOpening = useCallback(() => {
    const current = attempt.current;
    if (!move || current?.scenario !== move) return;
    attempt.current = null;
    trackChallengeEvent("challenge_outcome", {
      scenario: move,
      trigger: current.trigger,
      result: move === "docs" ? "accepted" : move === "chat" ? "checkmate" : "draw",
      duration_ms: Math.round(performance.now() - current.startedAt),
    });
    if (move === "docs") {
      onStart(current.trigger);
      return;
    }
    if (move === "fallback") onLoopChange("finished");
    setFinished(true);
  }, [move, onLoopChange, onStart]);
  return (
    <article className={`${styles.card} ${styles.opening}`} data-kind="spec">
      <div className={styles.openingCopy}>
        <p className={styles.cardMeta}><span className={styles.kind}>Opening</span> NimbusStack knowledge assistant</p>
        <h3 className={styles.cardTitle}>Your move</h3>
        <p className={styles.did}>You’re playing White. The brief calls for a live assistant that answers from client documents. You have AI agents and one hour.</p>
      </div>
      <div className={styles.openingBoard}>
        <ChallengeChessboard
          line={move}
          waiting={queenWaiting && !move}
          awaitingApproval={move === "chat" && chatReview !== "approved"}
          onApprovalReady={askForApproval}
          onPly={reportMove}
          onFinish={finishOpening}
        />
      </div>
      <div className={styles.moves} data-guide={(showCue && !move) || undefined} role="group" aria-label="Choose your opening move">
        <p className={styles.movePrompt} onAnimationIteration={(event) => {
          if (event.target === event.currentTarget && !choseManually.current) setQueenWaiting(true);
        }}><ArrowDown size={16} aria-hidden="true" />Choose an option to play your opening move.</p>
        {MOVES.map(({ line, label }, index) => (
          <button
            key={line}
            ref={index === 0 ? firstMove : undefined}
            type="button"
            data-analytics-id={`challenge-move-${line}`}
            aria-pressed={move === line}
            data-result={finished && move === line ? (line === "chat" ? "mate" : "draw") : undefined}
            onClick={() => selectMove(line)}
          >{label}</button>
        ))}
      </div>
      <div className={styles.openingFeedback} aria-live="polite">
        {move === "chat" && <div className={styles.chatFeedback}>
          <div className={styles.promptTranscript} data-pending={finished || undefined} aria-hidden={finished || undefined}>
            <p className={styles.transcriptLabel}>Simulated agent chat</p>
            <div className={styles.transcriptMessage}><b>You</b><p>Here’s the brief. Build everything it asks for.</p></div>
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
              <button type="button" data-analytics-id="challenge-approve-deploy" className={styles.deployReply} data-pending={chatReview !== "ready" || undefined} disabled={chatReview !== "ready" || finished} onClick={(event) => {
                focusRetry.current = event.currentTarget.matches(":focus-visible");
                trackChallengeEvent("challenge_replay", { action: "approve_deploy", trigger: "user" });
                setChatReview("approved");
              }}>Yes, deploy <ArrowRight size={15} aria-hidden="true" /></button>
              <div className={styles.transcriptMessage} data-pending={chatReview !== "approved" || undefined}><b>You</b><p>Yes, deploy.</p></div>
            </div>
          </div>
          <div className={styles.reveal} data-result="mate" data-pending={!finished || undefined} aria-hidden={!finished || undefined}>
            <p><b>Checkmate. The brief’s grounding rule failed.</b></p>
            <dl className={styles.reviewExchange}>
              <div><dt>Reviewer</dt><dd>Does Nimbus Edge support SAML 2.0?</dd></div>
              <div><dt>Assistant</dt><dd>Yes, Nimbus Edge supports SAML 2.0.</dd></div>
            </dl>
            <p>Nimbus Edge never appears in the supplied documents. The brief makes one unsupported answer an automatic failure. The green test suite never checked this case.</p>
            <button ref={finished ? retryControl : undefined} type="button" data-analytics-id="challenge-retry-checkmate" className={styles.retry} disabled={!finished} onClick={retry}>Try another move <RotateCcw size={14} aria-hidden="true" /></button>
          </div>
        </div>}
        {move === "docs" && <div className={styles.reveal} data-result="start">
          <p><b>Good move. Challenge accepted.</b> I used specification-driven development. I planned the acceptance tests, then had the agents build against the spec.</p>
        </div>}
        {finished && move === "fallback" && <div className={styles.reveal} data-result="draw">
          <p><b>Draw by repetition.</b> The backup keeps answering. Without an agreed answer to check against, you spend three hours chasing the same inconsistencies.</p>
          <button ref={retryControl} type="button" data-analytics-id="challenge-retry-draw" className={styles.retry} onClick={retry}>Try another move <RotateCcw size={14} aria-hidden="true" /></button>
        </div>}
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

export function ChallengeTimelapse({ defaultEvidenceOpen = false }: { defaultEvidenceOpen?: boolean }) {
  const [seconds, setSeconds] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [opening, setOpening] = useState(true);
  const [loopClock, setLoopClock] = useState<LoopClock>("idle");
  const [evidenceOpen, setEvidenceOpen] = useState(defaultEvidenceOpen);
  const [introTyped, setIntroTyped] = useState(false);
  const [introReminder, setIntroReminder] = useState(false);
  const [bonusCue, setBonusCue] = useState(false);
  const rootRef = useRef<HTMLElement>(null);
  const playControl = useRef<HTMLButtonElement>(null);
  const focusPlayback = useRef(false);
  const position = useRef(0);
  const preloaded = useRef(false);
  const deepLinkRecorded = useRef(false);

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
      const next = position.current + (now - last) / 1000;
      last = now;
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
    setPlaying(false);
    setOpening(false);
    seek(target);
  }, [seek]);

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
  useEffect(() => {
    const stage = rootRef.current;
    const button = playControl.current;
    if (!atDeadline || playing || !stage || !button) return;
    if (focusPlayback.current) {
      focusPlayback.current = false;
      button.focus({ preventScroll: true });
    }

    let armed = false;
    let cancelled = false;
    let cueTimer = 0;
    let playTimer = 0;
    const clearTimers = () => {
      window.clearTimeout(cueTimer);
      window.clearTimeout(playTimer);
    };
    const cancel = () => {
      if (!armed || cancelled) return;
      cancelled = true;
      clearTimers();
      setBonusCue(false);
    };
    const arm = () => {
      if (armed || document.hidden) return;
      const active = document.activeElement;
      if (active && active !== button && stage.contains(active) && active.matches(":focus-visible")) return;
      armed = true;
      cueTimer = window.setTimeout(() => setBonusCue(true), BONUS_CUE_MS);
      playTimer = window.setTimeout(() => {
        trackChallengeEvent("challenge_replay", { action: "bonus_start", trigger: "idle" });
        setPlaying(true);
      }, BONUS_AUTOPLAY_MS);
    };
    const observer = typeof IntersectionObserver !== "undefined" ? new IntersectionObserver((entries) => {
      const entry = entries.at(-1);
      if (entry && entry.intersectionRatio >= 0.5) arm();
      else cancel();
    }, { threshold: 0.5 }) : null;
    const cancelIfHidden = () => { if (document.hidden) cancel(); };
    const readingEvents = ["pointerdown", "click", "focusin", "wheel"] as const;
    readingEvents.forEach((event) => stage.addEventListener(event, cancel, { passive: true }));
    document.addEventListener("keydown", cancel, true);
    document.addEventListener("visibilitychange", cancelIfHidden);
    if (observer) observer.observe(button);
    else arm();

    return () => {
      clearTimers();
      observer?.disconnect();
      readingEvents.forEach((event) => stage.removeEventListener(event, cancel));
      document.removeEventListener("keydown", cancel, true);
      document.removeEventListener("visibilitychange", cancelIfHidden);
      setBonusCue(false);
    };
  }, [atDeadline, playing]);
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
    setLoopClock("idle");
    setEvidenceOpen(defaultEvidenceOpen);
    setIntroReminder(false);
    setOpening(true);
  };
  const jumpToCheckpoint = (target: number) => {
    trackChallengeEvent("challenge_replay", { action: "checkpoint", trigger: "user", checkpoint: target === DEADLINE ? "deadline" : "bonus_result" });
    pauseAt(target);
    rootRef.current?.scrollIntoView({ block: "start", behavior: "instant" });
  };
  const startRound = useCallback((trigger: OpeningTrigger) => {
    trackChallengeEvent("challenge_replay", { action: "start", trigger });
    focusPlayback.current = Boolean(rootRef.current?.contains(document.activeElement));
    setOpening(false);
    setEvidenceOpen(true);
    preload();
    setPlaying(true);
  }, [preload]);
  const guideOpening = useCallback(() => setIntroTyped(true), []);
  const playbackButton = useCallback((node: HTMLButtonElement | null) => {
    playControl.current = node;
    if (!node || !focusPlayback.current) return;
    focusPlayback.current = false;
    node.focus({ preventScroll: true });
  }, []);
  const toggle = () => {
    const action = playing ? "pause" : atDeadline ? "bonus_start" : ended ? "restart" : "resume";
    trackChallengeEvent("challenge_replay", { action, trigger: "user", chapter: chapter.id });
    if (!playing && ended) seek(0);
    setPlaying((value) => !value);
  };
  const toggleEvidence = () => {
    trackChallengeEvent("challenge_replay", { action: evidenceOpen ? "hide_evidence" : "show_evidence", trigger: "user", chapter: chapter.id });
    if (!evidenceOpen) {
      setPlaying(false);
      preload();
    }
    setEvidenceOpen(!evidenceOpen);
  };

  const inChallenge = chapter.hour === 1;
  const inLoop = opening && loopClock !== "idle";
  const timeLeft = atDeadline || !inChallenge ? 0 : Math.ceil((60 - snap.minuteOfHour) * 60);
  const timeUsed = atCheckpoint || chapter.hour === 3 ? HOUR_SECONDS : Math.floor(snap.minuteOfHour * 60);
  const clockStatus = atDeadline ? "First hour complete" : atBonusResult ? "Bonus complete" : inChallenge ? "60-minute challenge" : chapter.hour === 2 ? "Bonus hour" : "After the sprint";
  const clockNote = atDeadline ? "Submission cutoff" : !atBonusResult && chapter.hour !== 3 ? "Replay timings are approximate" : null;
  const playLabel = playing ? "Pause" : atDeadline ? "See bonus-hour improvements" : atBonusResult ? "Watch what came next" : ended ? "Replay" : seconds > 0 ? "Resume replay" : "Play the 1-minute replay";

  return (
    <section ref={rootRef} className={styles.stage} data-analytics-feature="technical_challenge" data-hour={chapter.hour} data-deadline={atDeadline || undefined} data-loop={inLoop || undefined} aria-label="AI Coding on the Clock replay">
      <header className={styles.top}>
        <div className={styles.clockStack}>
          <p className={styles.kicker}><span className={styles.rec} data-on={playing || undefined} aria-hidden="true" />NimbusStack · AI Coding on the Clock</p>
          {inLoop ? <FallbackClock finished={loopClock === "finished"} /> : <>
            <div className={styles.chessClock}>
              <ClockReadout label="Time left" seconds={timeLeft} active={playing && inChallenge} />
              <ClockReadout label={inChallenge ? "Elapsed" : "Bonus elapsed"} seconds={timeUsed} active={playing && chapter.hour === 2} />
            </div>
            <div className={styles.clockStatus}>
              <span className={styles.hourChip}>{clockStatus}</span>
              {clockNote && <p className={styles.clockNote}>{clockNote}</p>}
            </div>
          </>}
        </div>
        <div className={styles.replayActions} data-opening={opening || undefined}>
          <OpeningIntroduction hidden={!opening} reminder={introReminder} onTyped={guideOpening} />
          {!opening && <button ref={playbackButton} type="button" data-analytics-id={playing ? "challenge-pause-replay" : atDeadline ? "challenge-start-bonus" : "challenge-play-replay"} className={styles.play} data-bonus-cue={(atDeadline && !playing && bonusCue) || undefined} onClick={toggle}>
            {playing ? <Pause size={17} aria-hidden="true" /> : atCheckpoint ? <ArrowRight size={17} aria-hidden="true" /> : ended ? <RotateCcw size={17} aria-hidden="true" /> : <Play size={17} aria-hidden="true" />}
            {playLabel}
          </button>}
        </div>
      </header>

      {opening ? <OpeningMove showCue={introTyped} onReminderChange={setIntroReminder} onStart={startRound} onLoopChange={setLoopClock} />
        : atDeadline ? <DeadlineCard />
        : atBonusResult ? <BonusCard />
        : <DecisionResult key={chapter.id} chapter={chapter} run={chapterRun} />}

      <div className={styles.replayFooter}>
        {!opening && <button type="button" data-analytics-id={evidenceOpen ? "challenge-hide-evidence" : "challenge-show-evidence"} className={styles.ghost} aria-expanded={evidenceOpen} aria-controls="challenge-evidence" onClick={toggleEvidence}>
          <FileCheck2 size={16} aria-hidden="true" />{evidenceOpen ? "Hide full evidence and steps" : "Show full evidence and steps"}
        </button>}
        {!atDeadline && <nav className={styles.replayShortcuts} aria-label="Replay shortcuts">
          {!opening && <button type="button" data-analytics-id="challenge-opening" className={styles.ghost} onClick={() => {
            open();
            rootRef.current?.scrollIntoView({ block: "start", behavior: "instant" });
          }}>Opening</button>}
          <button type="button" data-analytics-id="challenge-deadline" className={styles.ghost} onClick={(event) => {
            focusPlayback.current = event.currentTarget.matches(":focus-visible");
            jumpToCheckpoint(DEADLINE);
          }}><Flag size={15} aria-hidden="true" />At the deadline</button>
          <button type="button" data-analytics-id="challenge-bonus-result" className={styles.ghost} aria-pressed={atBonusResult} onClick={() => jumpToCheckpoint(BONUS_RESULT)}>Bonus result</button>
        </nav>}
      </div>

      {!opening && (
        <div id="challenge-evidence" className={styles.evidence} hidden={!evidenceOpen}>
          {evidenceOpen && <div className={styles.evidenceContent}>
            <div className={styles.body}>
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

            <nav className={styles.chapters} aria-label="Chapters">
              {HOURS.map(({ hour, title, note }) => (
                <div key={hour} className={styles.hourTrack} data-hour={hour}>
                  <p className={styles.hourTitle}>{title} <span>{note}</span></p>
                  <ol className={styles.segments}>
                    {chapters.map((item, i) => item.hour !== hour ? null : (
                      <Segment key={item.id} item={item} i={i} state={i < index ? "done" : i === index ? "now" : "next"} fill={i < index ? 100 : i === index ? snap.progress * 100 : 0} onJump={jump} />
                    ))}
                  </ol>
                </div>
              ))}
            </nav>

            <div className={styles.controls}>
              <button type="button" data-analytics-id="challenge-previous-step" className={styles.ghost} onClick={() => jump(atCheckpoint ? index : index - 1)} disabled={index === 0}><ChevronLeft size={16} aria-hidden="true" />Previous step</button>
              <button type="button" data-analytics-id="challenge-next-step" className={styles.ghost} onClick={() => jump(index + 1)} disabled={index === chapters.length - 1}>Next step<ChevronRight size={16} aria-hidden="true" /></button>
            </div>
          </div>}
        </div>
      )}
      <p className="sr-only" aria-live="polite">
        {atDeadline ? `Core build submitted on time. ${runs.afterCommit.pass} of ${runs.afterCommit.total} eval checks passing.` : atBonusResult ? `Bonus hour complete. ${runs.final.pass} of ${runs.final.total} checks passing on the stricter eval.` : !opening ? `${chapter.title} Decision. ${chapter.decision} Result. ${chapter.result}` : ""}
      </p>
    </section>
  );
}
