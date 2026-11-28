import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { RACE_PRESETS } from "../../packages/contracts/src/site-race";
import type { LaneId, LaneMetrics, RaceLaneInfo, RaceLogLine } from "../../packages/contracts/src/site-race";
import { parseRaceLog } from "./reports";
import { pairResult, resultCell, storyPairs } from "./results";
import { leaderOf, scoreLanes } from "./standings";
import { foldRaceLog, lanesOf, resultOf } from "./use-race";

// A recorded two-lane race (original vs Next.js) supplies real metrics; the optimized Astro lane is
// the Next.js lane's numbers with its JavaScript halved, so the three lanes have a known order.
const recorded = parseRaceLog(readFileSync(new URL("../../public/lab/site-race/recorded-mobile-model.ndjson", import.meta.url), "utf8"));
const metricsOf = (lane: "a" | "b") => (recorded.find((line) => line.event.type === "result" && line.event.lane === lane)!.event as { metrics: LaneMetrics }).metrics;
const original = metricsOf("a");
const next = metricsOf("b");
const optimized: LaneMetrics = { ...next, network: { ...next.network, byType: { ...next.network.byType, script: { ...next.network.byType.script, kb: next.network.byType.script.kb / 2 } } } };

const info = (preset: keyof typeof RACE_PRESETS): RaceLaneInfo => ({ url: RACE_PRESETS[preset].url, label: RACE_PRESETS[preset].label, stack: "", preset, own: true });
function threeLaneLog(seating: Record<LaneId, keyof typeof RACE_PRESETS>, extra: RaceLogLine[] = [], withResults = true): RaceLogLine[] {
  const byPreset = { astro: original, "astro-optimized": optimized, next };
  const start = recorded.find((line) => line.event.type === "start")!.event as Extract<RaceLogLine["event"], { type: "start" }>;
  return [
    { at: 0, event: { ...start, protocol: "site-race/3", lanes: { a: info(seating.a), b: info(seating.b), c: info(seating.c) } } },
    ...extra,
    ...(withResults ? (["a", "b", "c"] as const).map((lane, i) => ({ at: 10 + i, event: { type: "result" as const, lane, metrics: byPreset[seating[lane]] } })) : []),
    { at: 20, event: { type: "done", elapsedMs: 20 } },
  ];
}

describe("three-lane scoring", () => {
  it("scores the challenge and the case study from one race, challenge first", () => {
    const result = scoreLanes({ a: original, b: optimized, c: next })!;
    expect(result.duels.map((d) => [d.id, d.left, d.right])).toEqual([["challenge", "b", "c"], ["caseStudy", "a", "b"]]);
    // Each head-to-head is exactly the two-lane race of its lanes.
    const js = (id: string) => result.duels.find((d) => d.id === id)!.verdict.rounds.find((r) => r.id === "weight")!.rows.find((r) => r.id === "js")!;
    expect(js("challenge").winner).toBe("a"); // optimized Astro (left) ships less JavaScript than Next.js
    expect(result.duels[1].verdict.winner).toBe("b"); // the optimized build beats the original
  });
  it("ranks every metric from the decided head-to-heads, draws sharing a rank", () => {
    const result = scoreLanes({ a: original, b: optimized, c: next })!;
    const lcp = result.ranks.find((r) => r.id === "lcp")!;
    expect(lcp.rank).toEqual({ a: 3, b: 1, c: 1 }); // the original was stopped at the cap; B and C are identical
    const js = result.ranks.find((r) => r.id === "js")!;
    expect(js.rank.b).toBe(1);
    expect(js.rank.c).toBeGreaterThan(1);
    expect(result.standings.find((s) => s.lane === "a")!.place).toBe(3);
    expect(leaderOf(result)).toBe("b");
  });
  it("finds the seats by what each lane raced, whatever its letter", () => {
    const state = foldRaceLog(threeLaneLog({ a: "next", b: "astro", c: "astro-optimized" }), "report");
    expect(state.status).toBe("finished");
    expect(lanesOf(state)).toEqual(["b", "c", "a"]);
    const result = resultOf(state)!;
    expect(result.duels.map((d) => [d.id, d.left, d.right])).toEqual([["challenge", "c", "a"], ["caseStudy", "b", "c"]]);
  });
  it("scores a two-lane race as its one head-to-head", () => {
    const result = scoreLanes({ a: original, b: next })!;
    expect(result.duels.map((d) => d.id)).toEqual(["pair"]);
    expect(scoreLanes({ a: original })).toBeNull();
  });
});

describe("a refused browser", () => {
  it("ends the race as failed, with every lane still there and no verdict", () => {
    const busy: RaceLogLine[] = [
      { at: 1, event: { type: "phase", lane: "c", phase: "failed", detail: "No browser available" } },
      { at: 1, event: { type: "error", lane: "c", message: "All the live browsers are in use right now.", code: "busy" } },
      { at: 1, event: { type: "error", message: "All the live browsers are in use right now.", code: "busy" } },
    ];
    const state = foldRaceLog(threeLaneLog({ a: "astro", b: "astro-optimized", c: "next" }, busy, false), "live");
    expect(state.status).toBe("failed");
    expect(lanesOf(state)).toEqual(["a", "b", "c"]);
    expect(state.lanes.c.phase).toBe("failed");
    expect(resultOf(state)).toBeNull();
  });
});

describe("results data", () => {
  it("renders nothing, and never throws, before the three-lane medians are recorded", () => {
    expect(resultCell("home", "mobile", {})).toBeNull();
    // Whatever results-data.json holds, a story pair is either absent or a well-formed pair.
    for (const pair of Object.values(storyPairs())) if (pair) expect(pair.races).toBeGreaterThan(0);
    // The older before/after shape reads as "no data", not as a crash.
    expect(resultCell("home", "mobile", { "home/mobile": { races: 4, before: { lcp: 1 }, after: { lcp: 1 } } })).toBeNull();
  });

  it("are folded by build-results.mjs into one three-lane cell per page and device, and paired by the race's draw rule", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "race-runs-"));
    const run = (lanes: Record<string, string>, i: number) => ({ page: "home", profile: "mobile", lanes, results: Object.fromEntries(Object.entries(lanes).map(([lane, preset]) => [lane, { astro: original, "astro-optimized": optimized, next }[preset]])), n: i });
    writeFileSync(path.join(dir, "01.json"), JSON.stringify(run({ a: "astro", b: "astro-optimized", c: "next" }, 1)));
    writeFileSync(path.join(dir, "02.json"), JSON.stringify(run({ a: "next", b: "astro", c: "astro-optimized" }, 2)));
    writeFileSync(path.join(dir, "03.json"), JSON.stringify({ error: "HTTP 503" }));
    const out = path.join(dir, "results.json");
    execFileSync(process.execPath, [new URL("../../scripts/site-race/build-results.mjs", import.meta.url).pathname, dir, out], { stdio: "pipe" });
    const data = JSON.parse(readFileSync(out, "utf8"));
    expect(data.lanes).toEqual({ a: "astro", b: "astro-optimized", c: "next" });
    const cell = resultCell("home", "mobile", data.cells)!;
    expect(cell.races).toBe(2);
    expect(cell.lanes.c?.jsKb).toBe(next.network.byType.script.kb);
    expect(cell.lanes.b?.jsKb).toBe(next.network.byType.script.kb / 2);
    expect(cell.censored.a?.lcp).toBe(true);
    const challenge = pairResult("home", "mobile", "b", "c", cell)!;
    expect(challenge.metrics.find((m) => m.key === "jsKb")!.outcome).toBe("worse");
    expect(challenge.metrics.find((m) => m.key === "lcp")!.outcome).toBe("draw");
    const caseStudy = pairResult("home", "mobile", "a", "b", cell)!;
    expect(caseStudy.metrics.find((m) => m.key === "lcp")).toMatchObject({ outcome: "better", baseAtLeast: true });
  });
});
