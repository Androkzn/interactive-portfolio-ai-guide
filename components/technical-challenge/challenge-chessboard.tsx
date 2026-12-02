"use client";

import { useEffect, useEffectEvent, useState } from "react";
import type { CSSProperties } from "react";
import styles from "./challenge-chessboard.module.css";

const FILES = ["a", "b", "c", "d", "e", "f", "g", "h"];
const RANKS = [8, 7, 6, 5, 4, 3, 2, 1];
const BACK_RANK = ["♜", "♞", "♝", "♛", "♚", "♝", "♞", "♜"];
const PAWN_RANK = Array.from({ length: 8 }, () => "♟");
const PIECE_ROWS = [
  { rank: 8, side: "black", pieces: BACK_RANK },
  { rank: 7, side: "black", pieces: PAWN_RANK },
  { rank: 2, side: "white", pieces: PAWN_RANK },
  { rank: 1, side: "white", pieces: BACK_RANK },
] as const;
export type OpeningLine = "chat" | "fallback" | "docs";

type Move = { from: string; to: string; notation: string; capture?: boolean };

const AGENTS = {
  codex: { label: "Codex", logo: "openai" },
  claude: { label: "Claude Code", logo: "anthropic" },
  cursor: { label: "Cursor", logo: "cursor" },
} as const;
type Agent = keyof typeof AGENTS;
const AGENT_STARTS: Partial<Record<string, Agent>> = { c1: "codex", f1: "claude", g1: "cursor" };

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

function pieceAt(square: string, glyph: string, side: "black" | "white", agent?: Agent) {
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
  pieceAt("a7", "♜", "white", "claude"), pieceAt("d1", "♜", "white", "cursor"),
  pieceAt("a2", "♟", "white"), pieceAt("g2", "♟", "white"),
];

function boardPosition(moves: readonly Move[], startingPieces: typeof STARTING_PIECES) {
  return moves.reduce((pieces, { from, to }) => pieces.map((piece) => {
    if (piece.captured) return piece;
    if (piece.square === from) return { ...piece, square: to };
    if (piece.square === to) return { ...piece, captured: true };
    return piece;
  }), startingPieces);
}

function MovePath({ move }: { move: Move }) {
  const startX = FILES.indexOf(move.from[0]) + 0.5;
  const startY = RANKS.indexOf(Number(move.from[1])) + 0.5;
  const deltaX = FILES.indexOf(move.to[0]) + 0.5 - startX;
  const deltaY = RANKS.indexOf(Number(move.to[1])) + 0.5 - startY;
  const distance = Math.hypot(deltaX, deltaY);
  const startInset = 0.08;
  const endInset = 0.28;
  const asPercentage = (squares: number) => `${squares / FILES.length * 100}%`;

  return (
    <span
      className={styles.movePath}
      data-mate={move.notation.endsWith("#") || undefined}
      style={{
        left: asPercentage(startX + deltaX / distance * startInset),
        top: asPercentage(startY + deltaY / distance * startInset),
        width: asPercentage(distance - startInset - endInset),
        "--move-angle": `${Math.atan2(deltaY, deltaX)}rad`,
      } as CSSProperties}
    />
  );
}

type ChessboardProps = {
  line: OpeningLine | undefined;
  waiting?: boolean;
  awaitingApproval?: boolean;
  onApprovalReady?: () => void;
  onPly?: (ply: number) => void;
  onFinish?: () => void;
};

function OpeningBoard({ line, waiting = false, awaitingApproval, onApprovalReady, onPly, onFinish }: ChessboardProps) {
  const moves = line ? OPENINGS[line] : NO_MOVES;
  const isEndgame = line === "fallback";
  const hasApprovalGate = line === "chat";
  const firstPlies = hasApprovalGate ? moves.length - 2 : moves.length;
  const [ply, setPly] = useState(0);
  const [settled, setSettled] = useState(false);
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
    if (moves.length === 0) return;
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
  }, [firstPlies, hasApprovalGate, line, moves]);

  const playFinalMoves = hasApprovalGate && ply >= firstPlies && !awaitingApproval;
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
  const result = settled ? (line === "chat" ? "mate" : isEndgame ? "draw" : undefined) : undefined;
  const caption = result === "mate" ? "Checkmate" : result === "draw" ? "Draw by repetition" : isEndgame ? "Perpetual check" : "Chess opening";
  const shownMoves = isEndgame ? played.slice(-2) : played;
  const notation = shownMoves.map(({ notation }) => notation).join(" ");
  return (
    <figure className={styles.figure} data-result={result}>
      <div className={styles.frame} aria-hidden="true">
        <div className={styles.board}>
          {RANKS.flatMap((rank) => FILES.map((file, column) => {
            const square = `${file}${rank}`;
            const isTarget = last?.to === square;
            const danger = (result === "mate" && square === "e1") || (isTarget && last?.capture);
            const trace = danger ? "danger" : isTarget ? "target" : last?.from === square ? "origin" : undefined;
            return (
              <div
                key={square}
                className={styles.square}
                data-dark={(rank + column) % 2 === 1 || undefined}
                data-trace={trace}
                style={{ gridArea: `${9 - rank} / ${column + 1}` }}
              >
                {column === 0 && <span className={styles.rank}>{rank}</span>}
                {rank === 1 && <span className={styles.file}>{file}</span>}
              </div>
            );
          }))}
          {last && <MovePath key={ply} move={last} />}
          {boardPosition(played, isEndgame ? ENDGAME_PIECES : STARTING_PIECES).map(({ id, square, glyph, side, agent, rank, column, captured }) => {
            const travelX = (FILES.indexOf(square[0]) - column) * 100;
            const travelY = (rank - Number(square[1])) * 100;
            const puzzled = waiting && !line && id === "d1";
            const pieceGlyph = `${glyph}\uFE0E`;
            return (
              <span
                key={id}
                className={styles.piece}
                data-side={side}
                data-active={(!captured && last?.to === square) || undefined}
                data-captured={captured || undefined}
                data-puzzled={puzzled || undefined}
                style={{
                  gridArea: `${9 - rank} / ${column + 1}`,
                  "--travel-x": `${travelX}%`,
                  "--travel-y": `${travelY}%`,
                } as CSSProperties}
              >
                {agent ? (
                  <span className={styles.agentPiece} data-agent={agent} title={AGENTS[agent].label}>
                    <img src={`/images/ai-logos/${AGENTS[agent].logo}.svg`} width={24} height={24} alt="" />
                    <span className={styles.agentType}>{pieceGlyph}</span>
                  </span>
                ) : puzzled ? (
                  <>
                    <span className={styles.puzzledQueen}>{pieceGlyph}</span>
                    <span className={styles.queenQuestions} aria-hidden="true"><span>?</span><span>?</span><span>?</span></span>
                  </>
                ) : pieceGlyph}
              </span>
            );
          })}
        </div>
      </div>
      <figcaption className={styles.caption}>
        <span>{caption}</span>
        <b>{notation || (isEndgame ? "Black to move" : "White to move")}</b>
        {last && <span className="sr-only">Latest move from {last.from} to {last.to}.</span>}
        <span className="sr-only">White pieces with AI logos represent Codex, Claude Code, and Cursor.</span>
      </figcaption>
    </figure>
  );
}

export function ChallengeChessboard(props: ChessboardProps) {
  return <OpeningBoard key={props.line ?? "start"} {...props} />;
}
