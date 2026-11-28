// A race of two or three lanes, scored as head-to-heads. Every comparison goes through the same
// two-lane scorer (scoring.ts: rounds, noise-calibrated draws, lower bounds that cannot win), so a
// three-lane race is three of those on the same run (seats, not lane letters: see RACE_MATCHUPS):
//  - the case study, original → optimized,
//  - the challenge, optimized vs Next.js or a visitor's site,
//  - and original vs challenger, shown only through the standings.
// The standings and the per-metric ranks are read off those head-to-heads: a lane ranks ahead of
// another only where that head-to-head was decided, never on a gap inside single-run noise.

import { RACE_MATCHUPS, SEAT_LANE, type LaneId, type LaneMetrics, type RaceMatchupId, type RaceSeat } from "../../packages/contracts/src/site-race";
import { scoreRace, type MetricRow, type Round, type Verdict } from "./scoring";

/** Lanes whose visit is still running (a live race): their visit rounds wait instead of scoring a gap. */
export type Pending = Partial<Record<LaneId, boolean>>;

/** One head-to-head. Its verdict is positional (its "a" is `left`, its "b" is `right`); `laneOf` maps back. */
export type Duel = {
  /** A named matchup of the three-lane race, or "pair": the only head-to-head of a two-lane race. */
  id: RaceMatchupId | "pair" | "outer";
  left: LaneId;
  right: LaneId;
  verdict: Verdict;
};

/** The race lane behind a duel's positional side. */
export const laneOf = (duel: Pick<Duel, "left" | "right">, side: "a" | "b"): LaneId => (side === "a" ? duel.left : duel.right);

export type Standing = {
  lane: LaneId;
  /** 1 = first; lanes level on points share a place. */
  place: number;
  /** Head-to-heads won (a draw is half). */
  points: number;
};

/** One metric across every lane: values, and a rank per lane from the decided head-to-heads. */
export type MetricRank = {
  id: string;
  round: Round["id"];
  label: string;
  hint: string;
  format: MetricRow["format"];
  better: MetricRow["better"];
  values: Partial<Record<LaneId, number | null>>;
  censored: Partial<Record<LaneId, boolean>>;
  pending: Partial<Record<LaneId, boolean>>;
  /** 1 = best. A lane beaten in no decided head-to-head on this metric is first, so draws share a rank. */
  rank: Partial<Record<LaneId, number>>;
};

export type RaceResult = {
  lanes: LaneId[];
  /** The head-to-heads to show, the story's first: the challenge, then the case study (two lanes: one "pair"). */
  duels: Duel[];
  standings: Standing[];
  ranks: MetricRank[];
  /** Rounds still waiting for a lane's visit, across the shown head-to-heads; 0 once the result is final. */
  pending: number;
};

function duel(id: Duel["id"], left: LaneId, right: LaneId, metrics: Partial<Record<LaneId, LaneMetrics>>, pending: Pending): Duel {
  return { id, left, right, verdict: scoreRace(metrics[left]!, metrics[right]!, { a: pending[left], b: pending[right] }) };
}

/** Points per lane from a set of head-to-heads: a win is 1, a draw is ½ each. */
function standingsOf(lanes: LaneId[], duels: Duel[]): Standing[] {
  const points = Object.fromEntries(lanes.map((id) => [id, 0])) as Record<LaneId, number>;
  for (const d of duels) {
    if (d.verdict.winner === "tie") { points[d.left] += 0.5; points[d.right] += 0.5; }
    else points[laneOf(d, d.verdict.winner)] += 1;
  }
  return lanes.map((lane) => ({ lane, points: points[lane], place: 1 + lanes.filter((other) => points[other] > points[lane]).length }));
}

/** Per metric, every lane's value and rank, from every head-to-head that has the metric. */
function ranksOf(lanes: LaneId[], duels: Duel[]): MetricRank[] {
  const byId = new Map<string, MetricRank>();
  const beatenBy = new Map<string, Map<LaneId, Set<LaneId>>>();
  for (const d of duels) {
    for (const round of d.verdict.rounds) {
      for (const row of round.rows) {
        const rank = byId.get(row.id) ?? { id: row.id, round: round.id, label: row.label, hint: row.hint, format: row.format, better: row.better, values: {}, censored: {}, pending: {}, rank: {} };
        byId.set(row.id, rank);
        const beaten = beatenBy.get(row.id) ?? new Map<LaneId, Set<LaneId>>();
        beatenBy.set(row.id, beaten);
        for (const side of ["a", "b"] as const) {
          const lane = laneOf(d, side);
          if (!(lane in rank.values)) rank.values[lane] = row[side];
          if (row.censored?.[side]) rank.censored[lane] = true;
          if (row.pending?.[side]) rank.pending[lane] = true;
          if (!beaten.has(lane)) beaten.set(lane, new Set());
        }
        if (row.winner === "a" || row.winner === "b") beaten.get(laneOf(d, row.winner === "a" ? "b" : "a"))!.add(laneOf(d, row.winner));
      }
    }
  }
  for (const [id, rank] of byId) {
    const beaten = beatenBy.get(id)!;
    for (const lane of lanes) if (beaten.has(lane) && !rank.pending[lane]) rank.rank[lane] = 1 + beaten.get(lane)!.size;
  }
  return [...byId.values()];
}

/**
 * The result of a race from every lane's metrics (two or three lanes). `pending` names lanes still on
 * their visit: their visit rounds wait, as in a two-lane race. `seats` says which lane plays which
 * part (lib/site-race/lanes.ts seatingOf). Null with fewer than two lanes.
 */
export function scoreLanes(metrics: Partial<Record<LaneId, LaneMetrics>>, pending: Pending = {}, seats: Record<RaceSeat, LaneId> = SEAT_LANE): RaceResult | null {
  const lanes = (["a", "b", "c"] as const).filter((id) => !!metrics[id]);
  if (lanes.length < 2) return null;
  let shown: Duel[];
  let all: Duel[];
  if (lanes.length === 3) {
    const { challenge, caseStudy } = RACE_MATCHUPS;
    shown = [duel("challenge", seats[challenge.left], seats[challenge.right], metrics, pending), duel("caseStudy", seats[caseStudy.left], seats[caseStudy.right], metrics, pending)];
    all = [...shown, duel("outer", seats.original, seats.challenger, metrics, pending)];
  } else {
    shown = all = [duel("pair", lanes[0], lanes[1], metrics, pending)];
  }
  return { lanes, duels: shown, standings: standingsOf(lanes, all), ranks: ranksOf(lanes, all), pending: Math.max(...shown.map((d) => d.verdict.pending)) };
}

/** The lane alone in first place, if there is one (the lane that glows when the race is over). */
export function leaderOf(result: RaceResult | null): LaneId | null {
  const first = result?.standings.filter((s) => s.place === 1) ?? [];
  return first.length === 1 ? first[0].lane : null;
}
