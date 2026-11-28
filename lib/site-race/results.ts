// The medians the result blocks show (lib/site-race/results-data.json, written by
// scripts/site-race/build-results.mjs): one cell per page and device, each with every lane's
// medians from the same three-lane races. Every read here tolerates a file with no data yet (the
// three snapshots are re-measured after each re-freeze), a cell or a lane that is missing, and a
// file in the older before/after shape: the page renders its empty state, never an error.

import { RACE_MATCHUPS, SEAT_LANE, type LaneId, type RacePageId, type RaceProfile } from "../../packages/contracts/src/site-race";
import resultsData from "./results-data.json";
import { compare, drawRuleOf } from "./scoring";

type Medians = Record<string, number | null>;
export type ResultCell = {
  races: number;
  lanes: Partial<Record<LaneId, Medians>>;
  /** Which medians are lower bounds ("> cap": most races hit the cap there). */
  censored: Partial<Record<LaneId, Record<string, boolean>>>;
};

type ResultsFile = { measuredOn?: string | null; capMs?: number | null; cells?: Record<string, unknown> };
const file = resultsData as ResultsFile;

/** The first-page cap the folded races ran under; the current cap before there is any data. */
export const RESULTS_CAP_MS = typeof file.capMs === "number" ? file.capMs : 10_000;
export const RESULTS_MEASURED_ON = file.measuredOn ?? null;

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

/** One page and device, or null when it has not been measured in the current shape. */
export function resultCell(page: RacePageId, profile: RaceProfile, cells: Record<string, unknown> | undefined = file.cells): ResultCell | null {
  const cell = cells?.[`${page}/${profile}`];
  if (!isRecord(cell) || !isRecord(cell.lanes) || typeof cell.races !== "number" || cell.races < 1) return null;
  return { races: cell.races, lanes: cell.lanes as ResultCell["lanes"], censored: isRecord(cell.censored) ? (cell.censored as ResultCell["censored"]) : {} };
}

/** A lane's median, or null when the cell, the lane or the metric is missing. */
export function medianOf(cell: ResultCell | null, lane: LaneId, key: string): number | null {
  const value = cell?.lanes[lane]?.[key];
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

/** The median is a lower bound: most of its races hit the cap. */
export const censoredOf = (cell: ResultCell | null, lane: LaneId, key: string) => !!cell?.censored[lane]?.[key];

/** The whole first page's weight: the warm-up's count where the cap cut the timed load short. */
export const pageWeightOf = (cell: ResultCell | null, lane: LaneId) => medianOf(cell, lane, "fullPageKb") ?? medianOf(cell, lane, "totalKb");

/** The fewest races behind any of these cells; null when none is measured. */
export function racesBehind(cells: (ResultCell | null)[]): number | null {
  const counts = cells.filter((cell): cell is ResultCell => !!cell).map((cell) => cell.races);
  return counts.length ? Math.min(...counts) : null;
}

// ── Pairs for the lab page's story (case study A → B, challenge B vs C) ──
// Same shape as PairResult / PairMetric in lib/site-race/case-study.ts (the story's interface),
// declared here so the medians' reader does not depend on the page's copy module.

export type PairMetric = {
  key: string;
  label: string;
  unit: "ms" | "KB";
  base: number | null;
  candidate: number | null;
  baseAtLeast?: boolean;
  candidateAtLeast?: boolean;
  /** For the candidate, by the race's draw rule; null when either median is missing. */
  outcome: "better" | "draw" | "worse" | null;
};
export type PairResult = { base: LaneId; candidate: LaneId; page: string; profile: RaceProfile; races: number; metrics: PairMetric[] };

/** The medians a pair compares, each with the race's draw rule (lib/site-race/scoring.ts NOISE id). */
const PAIR_METRICS: { key: string; label: string; unit: PairMetric["unit"]; rule: string }[] = [
  { key: "lcp", label: "Largest contentful paint", unit: "ms", rule: "lcp" },
  { key: "load", label: "Fully loaded", unit: "ms", rule: "load" },
  { key: "tbt", label: "Total blocking time", unit: "ms", rule: "tbt" },
  { key: "fullPageKb", label: "Page weight", unit: "KB", rule: "total" },
  { key: "imageKb", label: "Images", unit: "KB", rule: "images" },
  { key: "jsKb", label: "JavaScript", unit: "KB", rule: "js" },
  { key: "repeatLcp", label: "Return visit LCP", unit: "ms", rule: "repeat-lcp" },
  { key: "tap:hr40-5rz:content", label: "Tap → product page", unit: "ms", rule: "nav-content" },
];

/**
 * One pair of lanes from the three-lane medians: `base` is the bar (A for the case study, B for the
 * challenge), `candidate` the lane judged against it. Each metric's outcome applies the same draw
 * rule the live race scores with, so the page and the race never disagree. Metrics neither lane
 * measured are left out; null when the cell or either lane has no data yet.
 */
export function pairResult(page: RacePageId, profile: RaceProfile, base: LaneId, candidate: LaneId, cell: ResultCell | null = resultCell(page, profile)): PairResult | null {
  if (!cell?.lanes[base] || !cell.lanes[candidate]) return null;
  const metrics = PAIR_METRICS.flatMap(({ key, label, unit, rule }): PairMetric[] => {
    const b = medianOf(cell, base, key), c = medianOf(cell, candidate, key);
    if (b === null && c === null) return [];
    const baseAtLeast = censoredOf(cell, base, key), candidateAtLeast = censoredOf(cell, candidate, key);
    const noise = drawRuleOf(rule) ?? { abs: 0, rel: 0.05 };
    const winner = compare(b, c, "lower", noise.abs, noise.rel, { a: baseAtLeast, b: candidateAtLeast });
    const outcome = winner === null ? null : winner === "tie" ? "draw" : winner === "b" ? "better" : "worse";
    return [{ key, label, unit, base: b, candidate: c, ...(baseAtLeast ? { baseAtLeast } : {}), ...(candidateAtLeast ? { candidateAtLeast } : {}), outcome }];
  });
  return { base, candidate, page, profile, races: cell.races, metrics };
}

/** The lab page's two live pairs for one page and device: the case study (A → B) and the challenge (B vs C). */
export function storyPairs(page: RacePageId = "home", profile: RaceProfile = "mobile"): { caseStudy: PairResult | null; challenge: PairResult | null } {
  const { caseStudy, challenge } = RACE_MATCHUPS;
  return {
    caseStudy: pairResult(page, profile, SEAT_LANE[caseStudy.left], SEAT_LANE[caseStudy.right]),
    challenge: pairResult(page, profile, SEAT_LANE[challenge.left], SEAT_LANE[challenge.right]),
  };
}
