"use client";

import { useEffect, useEffectEvent, useId, useRef, useState } from "react";
import type { CSSProperties, KeyboardEvent } from "react";
import { PauseOffscreen } from "@/components/pause-offscreen";
import styles from "./challenge-chessboard.module.css";

const FILES = ["a", "b", "c", "d", "e", "f", "g", "h"];
const RANKS = [8, 7, 6, 5, 4, 3, 2, 1];
const BACK_RANK = ["♜", "♞", "♝", "♛", "♚", "♝", "♞", "♜"] as const;
const PAWN_RANK = Array.from({ length: 8 }, () => "♟" as const);
const PIECE_ROWS = [
  { rank: 8, side: "black", pieces: BACK_RANK },
  { rank: 7, side: "black", pieces: PAWN_RANK },
  { rank: 2, side: "white", pieces: PAWN_RANK },
  { rank: 1, side: "white", pieces: BACK_RANK },
] as const;
export type OpeningLine = "chat" | "fallback" | "docs";

type Move = { from: string; to: string; notation: string; capture?: boolean };

const AGENTS = {
  codex: { label: "Codex", logo: "openai", reply: "Say the word. I’ve got a plan and a test for it." },
  claude: { label: "Claude Code", logo: "claude", reply: "I’m ready. Want to write the winning spec?" },
  copilot: { label: "Copilot", logo: "github-copilot", reply: "Waiting for your cue. We’ve got this." },
  cursor: { label: "Cursor", logo: "cursor", reply: "Let’s win this. I already opened the repo." },
} as const;
const PIECE_LINES = {
  "♜": { kind: "rook", white: "I go in straight lines. Very little drama.", black: "Pick a file. I’ll block it." },
  "♞": { kind: "knight", white: "Straight lines are a suggestion.", black: "Plot twist. I move in Ls." },
  "♝": { kind: "bishop", white: "I like to look at things diagonally.", black: "I’m taking the scenic route." },
  "♛": { kind: "queen", white: "Hey, what’s up? Need a second opinion?", black: "Hi. I’m the opinion you didn’t ask for." },
  "♚": { kind: "king", white: "I’m calm. This is my calm face.", black: "Take your time. My queen won’t." },
  "♟": { kind: "pawn", white: "Small pawn. Big promotion plans.", black: "Hey. The front line has perks, right?" },
} as const;
type PieceGlyph = keyof typeof PIECE_LINES;
export type Agent = keyof typeof AGENTS;
const AGENT_STARTS: Partial<Record<string, Agent>> = { b1: "copilot", c1: "codex", f1: "claude", g1: "cursor" };
type BoardReaction = { speaker: Agent | "white-king"; text: string };
type BoardResult = "mate" | "draw" | undefined;
const PIECE_REPLY_MS = 4000;
const KING_REASSURANCES = [
  "Easy, my queen. They’re thinking. We’ve got this. ❤️",
  "No rush, darling. Even a brilliant move needs a moment.",
  "Deep breaths. I’m right beside you. Literally.",
  "Save that royal energy. I have a feeling it’s our turn soon.",
];
const ARROW_STEPS: Partial<Record<string, readonly [number, number]>> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowDown: [0, -1],
  ArrowUp: [0, 1],
};

const OPENINGS: Record<OpeningLine, readonly Move[]> = {
  chat: [
    { from: "e2", to: "e4", notation: "1. e4" },
    { from: "e7", to: "e5", notation: "e5" },
    { from: "f1", to: "c4", notation: "2. Bc4" },
    { from: "f8", to: "c5", notation: "Bc5" },
    { from: "h2", to: "h3", notation: "3. h3" },
    { from: "d8", to: "h4", notation: "Qh4" },
    { from: "g1", to: "f3", notation: "4. Nf3" },
    { from: "h4", to: "f2", notation: "Qxf2#", capture: true },
  ],
  fallback: [
    { from: "f2", to: "h4", notation: "1... Qh4+" },
    { from: "h1", to: "g1", notation: "2. Kg1" },
    { from: "h4", to: "f2", notation: "Qf2+" },
    { from: "g1", to: "h1", notation: "3. Kh1" },
    { from: "f2", to: "h4", notation: "Qh4+" },
    { from: "h1", to: "g1", notation: "4. Kg1" },
    { from: "h4", to: "f2", notation: "Qf2+" },
    { from: "g1", to: "h1", notation: "5. Kh1" },
  ],
  docs: [
    { from: "b2", to: "b3", notation: "1. b3" },
    { from: "e7", to: "e5", notation: "e5" },
    { from: "c1", to: "b2", notation: "2. Bb2" },
    { from: "b8", to: "c6", notation: "Nc6" },
  ],
};
const NO_MOVES: readonly Move[] = [];
const FIRST_MOVE_DELAY_MS = 170;
const MOVE_INTERVAL_MS = 430;
const SETTLE_MS = 520;
const REDUCED_MOTION_SETTLE_MS = 820;
export const FALLBACK_OPENING_DURATION_MS = {
  normal: FIRST_MOVE_DELAY_MS + (OPENINGS.fallback.length - 1) * MOVE_INTERVAL_MS + SETTLE_MS,
  reduced: REDUCED_MOTION_SETTLE_MS,
};

function pieceAt(square: string, glyph: PieceGlyph, side: "black" | "white", agent?: Agent) {
  return { id: square, square, glyph, side, agent, rank: Number(square[1]), column: FILES.indexOf(square[0]), captured: false };
}

const STARTING_PIECES = PIECE_ROWS.flatMap(({ rank, side, pieces }) => pieces.map((glyph, column) => {
  const square = `${FILES[column]}${rank}`;
  return pieceAt(square, glyph, side, AGENT_STARTS[square]);
}));

// Black to move. Ng4 protects Qf2, so each check sends the white king back to the other square.
const ENDGAME_PIECES = [
  pieceAt("e8", "♚", "black"), pieceAt("f2", "♛", "black"), pieceAt("g4", "♞", "black"),
  pieceAt("a6", "♟", "black"), pieceAt("g7", "♟", "black"),
  pieceAt("h1", "♚", "white"), pieceAt("b1", "♛", "white", "codex"),
  pieceAt("a7", "♜", "white", "claude"), pieceAt("d1", "♜", "white", "copilot"),
  pieceAt("a2", "♟", "white", "cursor"), pieceAt("g2", "♟", "white"),
];
export const FALLBACK_AGENTS = ENDGAME_PIECES.flatMap(({ agent }) => agent ? [agent] : []);

function boardPosition(moves: readonly Move[], startingPieces: typeof STARTING_PIECES) {
  return moves.reduce((pieces, { from, to }) => pieces.map((piece) => {
    if (piece.captured) return piece;
    if (piece.square === from) return { ...piece, square: to };
    if (piece.square === to) return { ...piece, captured: true };
    return piece;
  }), startingPieces);
}

function moveTrail({ from, to }: Move) {
  const startFile = FILES.indexOf(from[0]);
  const startRank = Number(from[1]);
  const fileDistance = FILES.indexOf(to[0]) - startFile;
  const rankDistance = Number(to[1]) - startRank;
  const files = Math.abs(fileDistance);
  const ranks = Math.abs(rankDistance);
  const knight = Math.min(files, ranks) === 1 && Math.max(files, ranks) === 2;
  const steps = knight ? 3 : Math.max(files, ranks);

  return Array.from({ length: steps + 1 }, (_, step) => {
    const fileStep = knight && files === 1 ? Number(step === steps) : Math.min(step, files);
    const rankStep = knight && ranks === 1 ? Number(step === steps) : Math.min(step, ranks);
    return `${FILES[startFile + Math.sign(fileDistance) * fileStep]}${startRank + Math.sign(rankDistance) * rankStep}`;
  });
}

type ChessboardProps = {
  line: OpeningLine | undefined;
  waiting?: boolean;
  paused?: boolean;
  awaitingApproval?: boolean;
  reaction?: BoardReaction;
  onPieceClick?: () => void;
  onApprovalReady?: () => void;
  onPly?: (ply: number) => void;
  onFinish?: () => void;
};

function OpeningBoard({ line, waiting = false, paused = false, awaitingApproval, reaction, onPieceClick, onApprovalReady, onPly, onFinish }: ChessboardProps) {
  const moves = line ? OPENINGS[line] : NO_MOVES;
  const isEndgame = line === "fallback";
  const hasApprovalGate = line === "chat";
  const waitingForMove = waiting && !line && !paused;
  const [waitingBeat, setWaitingBeat] = useState(0);
  useEffect(() => {
    if (!waitingForMove) {
      setWaitingBeat(0);
      return;
    }
    const timer = window.setInterval(() => setWaitingBeat((beat) => (beat + 1) % (KING_REASSURANCES.length * 2)), 4000);
    return () => window.clearInterval(timer);
  }, [waitingForMove]);
  const calmingQueen = waitingForMove && waitingBeat % 2 === 1;
  const firstPlies = hasApprovalGate ? moves.length - 2 : moves.length;
  const [ply, setPly] = useState(0);
  const [settled, setSettled] = useState(false);
  const [focusId, setFocusId] = useState<string>();
  const [dialogue, setDialogue] = useState<{ id: string; result: BoardResult; announce: boolean; version: number }>();
  const boardRef = useRef<HTMLDivElement>(null);
  const helpId = useId();
  const advance = useEffectEvent((next: number) => {
    setPly(next);
    onPly?.(next);
  });
  const approvalReady = useEffectEvent(() => {
    if (awaitingApproval) onApprovalReady?.();
  });
  const finish = useEffectEvent(() => {
    setSettled(true);
    onFinish?.();
  });
  useEffect(() => {
    if (paused || moves.length === 0) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const moveInterval = line === "docs" ? 730 : MOVE_INTERVAL_MS;
    const finalSettle = line === "docs" ? 1220 : SETTLE_MS;
    const moveTime = (index: number) => FIRST_MOVE_DELAY_MS + index * moveInterval;
    const timers = reducedMotion
      ? [window.setTimeout(() => advance(firstPlies), 0)]
      : Array.from({ length: firstPlies }, (_, index) => window.setTimeout(() => advance(index + 1), moveTime(index)));
    if (hasApprovalGate) {
      timers.push(window.setTimeout(() => approvalReady(), reducedMotion ? 0 : moveTime(firstPlies - 1) + 350));
    } else {
      timers.push(window.setTimeout(() => finish(), reducedMotion ? REDUCED_MOTION_SETTLE_MS : moveTime(moves.length - 1) + finalSettle));
    }
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [firstPlies, hasApprovalGate, line, moves, paused]);

  const playFinalMoves = !paused && hasApprovalGate && ply >= firstPlies && !awaitingApproval;
  const startsWithoutGate = awaitingApproval === undefined;
  useEffect(() => {
    if (!playFinalMoves) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const deployDelay = startsWithoutGate && !reducedMotion ? 430 : 0;
    const replyDelay = deployDelay + (reducedMotion ? 180 : 430);
    const timers = [
      window.setTimeout(() => advance(firstPlies + 1), deployDelay),
      window.setTimeout(() => advance(moves.length), replyDelay),
      window.setTimeout(() => finish(), replyDelay + (reducedMotion ? 820 : 520)),
    ];
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [firstPlies, moves.length, playFinalMoves, startsWithoutGate]);

  const played = moves.slice(0, ply);
  const last = played.at(-1);
  const trail = last ? moveTrail(last) : [];
  const checkmate = hasApprovalGate && ply === moves.length;
  const result: BoardResult = settled ? (checkmate ? "mate" : isEndgame ? "draw" : undefined) : undefined;
  const pieces = boardPosition(played, isEndgame ? ENDGAME_PIECES : STARTING_PIECES);
  const scriptedSpeaker = result && reaction && pieces.find((piece) => {
    if (piece.captured) return false;
    return reaction.speaker === "white-king"
      ? piece.side === "white" && piece.glyph === "♚"
      : piece.agent === reaction.speaker;
  });
  const manualSpeaker = dialogue && dialogue.result === result && pieces.find((piece) => piece.id === dialogue.id && !piece.captured);
  const speaker = manualSpeaker || scriptedSpeaker;
  const lines = speaker && PIECE_LINES[speaker.glyph];
  const agent = speaker?.agent ? AGENTS[speaker.agent] : undefined;
  const speech = speaker && lines ? {
    speaker: speaker.agent ?? `${speaker.side}-${lines.kind}`,
    side: speaker.side,
    label: agent?.label ?? `${speaker.side === "white" ? "White" : "Black"} ${lines.kind}`,
    text: manualSpeaker ? agent?.reply ?? lines[speaker.side] : reaction?.text,
    column: FILES.indexOf(speaker.square[0]),
    rank: Number(speaker.square[1]),
  } : calmingQueen ? {
    speaker: "white-king",
    side: "white",
    label: "White king",
    text: KING_REASSURANCES[Math.floor(waitingBeat / 2)],
    column: 4,
    rank: 1,
  } : undefined;
  const tabPiece = pieces.find((piece) => !piece.captured && piece.id === focusId)
    ?? pieces.find((piece) => !piece.captured && piece.side === "white");

  useEffect(() => {
    if (!dialogue) return;
    const timeout = window.setTimeout(() => setDialogue(undefined), PIECE_REPLY_MS);
    const dismissOutside = (event: PointerEvent) => {
      const target = event.target instanceof Element ? event.target.closest("button[data-square]") : null;
      if (!target || !boardRef.current?.contains(target)) setDialogue(undefined);
    };
    document.addEventListener("pointerdown", dismissOutside, true);
    return () => {
      window.clearTimeout(timeout);
      document.removeEventListener("pointerdown", dismissOutside, true);
    };
  }, [dialogue]);

  const speak = (id: string, announce: boolean) => {
    if (paused) return;
    if (announce) onPieceClick?.();
    setDialogue((current) => ({ id, result, announce, version: (current?.version ?? 0) + 1 }));
  };

  const moveFocus = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape" && manualSpeaker) {
      setDialogue(undefined);
      event.preventDefault();
      return;
    }
    const step = ARROW_STEPS[event.key];
    const square = event.target instanceof HTMLButtonElement ? event.target.dataset.square : undefined;
    if (!step || !square) return;

    event.preventDefault();
    const column = FILES.indexOf(square[0]);
    const rank = Number(square[1]);
    const [dx, dy] = step;
    const candidates = pieces.flatMap((piece) => {
      if (piece.captured) return [];
      const horizontal = FILES.indexOf(piece.square[0]) - column;
      const vertical = Number(piece.square[1]) - rank;
      const distance = horizontal * dx + vertical * dy;
      const deviation = Math.abs(dx ? vertical : horizontal);
      return distance > 0 ? [{ square: piece.square, distance, deviation }] : [];
    });
    candidates.sort((a, b) => a.deviation - b.deviation || a.distance - b.distance);
    if (candidates[0]) event.currentTarget.querySelector<HTMLButtonElement>(`button[data-square="${candidates[0].square}"]`)?.focus({ preventScroll: true });
  };

  const caption = checkmate ? "Checkmate" : result === "draw" ? "Draw by repetition" : isEndgame ? "Perpetual check" : "Chess opening";
  const shownMoves = isEndgame ? played.slice(-2) : played;
  const notation = shownMoves.map(({ notation }) => notation).join(" ");
  return (
    <figure className={styles.figure} data-result={result}>
      <div className={styles.frame}>
        <div ref={boardRef} className={styles.board} role="group" aria-label="Chess pieces" aria-describedby={helpId} onKeyDown={moveFocus}>
          {RANKS.flatMap((rank) => FILES.map((file, column) => {
            const square = `${file}${rank}`;
            const isTarget = last?.to === square;
            const danger = (result === "mate" && square === "e1") || (isTarget && last?.capture);
            const trace = danger ? "danger" : isTarget ? "target" : last?.from === square ? "origin" : undefined;
            const trailStep = trail.indexOf(square);
            const trailDelay = trailStep < 0 ? undefined : `${Math.round(260 * trailStep / (trail.length - 1))}ms`;
            return (
              <div
                key={square}
                className={styles.square}
                aria-hidden="true"
                data-dark={(rank + column) % 2 === 1 || undefined}
                data-trace={trace}
                style={{ gridArea: `${9 - rank} / ${column + 1}`, "--landing-delay": isTarget ? trailDelay : undefined } as CSSProperties}
              >
                {trailDelay !== undefined && (
                  <span key={ply} className={styles.trail} data-trail-step={trailStep} data-trail-square={square} data-trail-ply={ply} style={{ "--trail-delay": trailDelay } as CSSProperties} />
                )}
              </div>
            );
          }))}
          {pieces.map(({ id, square, glyph, side, agent, rank, column, captured }) => {
            const travelX = (FILES.indexOf(square[0]) - column) * 100;
            const travelY = (rank - Number(square[1])) * 100;
            const puzzled = waitingForMove && !calmingQueen && id === "d1";
            const speaking = speaker?.id === id;
            const panicked = scriptedSpeaker?.id === id && reaction?.speaker === "white-king";
            const pieceGlyph = `${glyph}\uFE0E`;
            const name = `${side === "white" ? "White" : "Black"} ${PIECE_LINES[glyph].kind}`;
            return (
              <button
                key={id}
                type="button"
                className={styles.piece}
                aria-label={agent ? `${AGENTS[agent].label}, ${name.toLowerCase()} on ${square}` : `${name} on ${square}`}
                aria-hidden={captured || undefined}
                disabled={captured || paused}
                tabIndex={tabPiece?.id === id ? 0 : -1}
                data-square={captured ? undefined : square}
                data-side={side}
                data-active={(!captured && last?.to === square) || undefined}
                data-captured={captured || undefined}
                data-puzzled={puzzled || undefined}
                data-reassuring={(calmingQueen && id === "e1") || undefined}
                data-speaking={speaking || undefined}
                style={{
                  gridArea: `${9 - rank} / ${column + 1}`,
                  "--travel-x": `${travelX}%`,
                  "--travel-y": `${travelY}%`,
                } as CSSProperties}
                onFocus={() => setFocusId(id)}
                onPointerEnter={(event) => { if (event.pointerType === "mouse") speak(id, false); }}
                onClick={() => speak(id, true)}
              >
                {agent ? (
                  <span className={styles.agentPiece} data-agent={agent} title={AGENTS[agent].label}>
                    <img src={`/images/ai-logos/${AGENTS[agent].logo}.svg`} width={24} height={24} alt="" />
                    <span className={styles.agentType}>{pieceGlyph}</span>
                  </span>
                ) : puzzled ? (
                  <span className={styles.puzzledQueen}>{pieceGlyph}</span>
                ) : panicked ? <span className={styles.panickedKing}>{pieceGlyph}</span> : pieceGlyph}
              </button>
            );
          })}
          {waitingForMove && <>
            {!calmingQueen && <span className={styles.queenQuestions} aria-hidden="true"><span>?</span><span>?</span><span>?</span></span>}
            <PauseOffscreen />
          </>}
          {speech?.text && <p
            key={manualSpeaker ? `piece-${dialogue?.version}` : "script"}
            className={styles.reactionBubble}
            aria-hidden="true"
            data-speaker={speech.speaker}
            data-side={speech.side}
            data-interactive={manualSpeaker ? true : undefined}
            data-align={speech.column < 3 ? "start" : speech.column > 4 ? "end" : undefined}
            data-placement={speech.rank > 4 ? "below" : "above"}
            style={{
              "--speaker-position": (speech.column + 0.5) / FILES.length * 100,
              "--speaker-edge": `${(speech.rank > 4 ? 9 - speech.rank : speech.rank) / RANKS.length * 100}%`,
              "--piece-reply-time": manualSpeaker ? `${PIECE_REPLY_MS}ms` : undefined,
            } as CSSProperties}
          >
            <span className={styles.reactionSpeaker}>{speech.label}</span>
            <span>{speech.text}</span>
          </p>}
        </div>
        <div className={styles.boardRanks} aria-hidden="true">
          {RANKS.map((rank) => <span key={rank}>{rank}</span>)}
        </div>
        <div className={styles.boardFiles} aria-hidden="true">
          {FILES.map((file) => <span key={file}>{file}</span>)}
        </div>
      </div>
      <figcaption className={styles.caption}>
        <span>{caption}</span>
        <b>{notation || (isEndgame ? "Black to move" : "White to move")}</b>
        {last && <span className="sr-only">Latest move from {last.from} to {last.to}.</span>}
        <span className="sr-only">White pieces with AI logos represent Codex, Claude Code, Copilot, and Cursor.</span>
        <span id={helpId} className="sr-only">Use the arrow keys to focus a piece and press Enter to hear it.</span>
        <span className="sr-only" role="status">{speech?.text && (!manualSpeaker || dialogue?.announce) ? `${speech.label}: ${speech.text}` : ""}</span>
      </figcaption>
    </figure>
  );
}

export function ChallengeChessboard(props: ChessboardProps) {
  return <OpeningBoard key={props.line ?? "start"} {...props} />;
}
