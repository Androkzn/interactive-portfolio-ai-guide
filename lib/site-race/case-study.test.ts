import { describe, expect, it } from "vitest";
import {
  ALSO_FIXED, CACHING, CHALLENGE, DIAGNOSIS, HEADLINE, MIGRATION, RENDER_DELAY, RESULT_TABLE, SECOND_ORDER, SOURCES,
  challengeCosts, challengeVerdict, formatMetric, type PairMetric, type PairResult, type SourceId,
} from "./case-study";

const metric = (key: string, outcome: PairMetric["outcome"], unit: PairMetric["unit"] = "ms"): PairMetric => ({ key, label: key.toUpperCase(), unit, base: 1000, candidate: 1000, outcome });
const pair = (metrics: PairMetric[], races = 5): PairResult => ({ base: "b", candidate: "c", page: "home", profile: "mobile", races, metrics });

describe("challengeVerdict", () => {
  it("is pending without a result, without races, or without a decided metric", () => {
    expect(challengeVerdict(null).state).toBe("pending");
    expect(challengeVerdict(pair([metric("lcp", "better")], 0)).state).toBe("pending");
    expect(challengeVerdict(pair([metric("lcp", null)])).state).toBe("pending");
  });

  it("is behind as soon as one metric is slower, whatever else is faster", () => {
    const verdict = challengeVerdict(pair([metric("lcp", "better"), metric("tbt", "worse"), metric("kb", "draw")]));
    expect(verdict).toEqual({ state: "behind", worse: [metric("tbt", "worse")] });
  });

  it("is level when every decided metric is a draw, ahead when one is faster", () => {
    expect(challengeVerdict(pair([metric("lcp", "draw"), metric("tbt", "draw")])).state).toBe("level");
    const verdict = challengeVerdict(pair([metric("lcp", "better"), metric("tbt", "draw"), metric("kb", null)]));
    expect(verdict).toEqual({ state: "ahead", better: [metric("lcp", "better")] });
  });

  it("is decided by timings only: heavier bytes are a cost, never the verdict", () => {
    const result = pair([metric("lcp", "draw"), metric("load", "better"), metric("jsKb", "worse", "KB"), metric("imageKb", "better", "KB")]);
    expect(challengeVerdict(result)).toEqual({ state: "ahead", better: [metric("load", "better")] });
    expect(challengeCosts(result)).toEqual([metric("jsKb", "worse", "KB")]);
    expect(challengeVerdict(pair([metric("jsKb", "worse", "KB")])).state).toBe("pending");
    expect(challengeCosts(pair([metric("jsKb", "worse", "KB")], 0))).toEqual([]);
  });
});

describe("formatMetric", () => {
  it("formats times, bytes, lower bounds and missing values", () => {
    expect(formatMetric(620, "ms")).toBe("620 ms");
    expect(formatMetric(1840, "ms")).toBe("1.84 s");
    expect(formatMetric(457, "KB")).toBe("457 KB");
    expect(formatMetric(5903, "KB")).toBe("5.8 MB");
    expect(formatMetric(10000, "ms", true)).toBe("> 10.00 s");
    expect(formatMetric(null, "ms")).toBe("—");
  });
});

describe("case study figures", () => {
  it("name a known source for every figure", () => {
    const used: SourceId[] = [
      ...HEADLINE.line.map((f) => f.source),
      ...RENDER_DELAY.hints.items.map((f) => f.source), RENDER_DELAY.phases.source, RENDER_DELAY.trace.source,
      ...RENDER_DELAY.result.map((f) => f.source), ...RENDER_DELAY.sources,
      ...SECOND_ORDER.found.map((f) => f.figure.source), SECOND_ORDER.result.source, ...SECOND_ORDER.sources,
      CACHING.symptom.source, CACHING.result.source, ...CACHING.sources,
      ...ALSO_FIXED.flatMap((item) => [item.figure.source, ...item.sources]),
      ...RESULT_TABLE.sources, ...MIGRATION.sources,
      ...CHALLENGE.work.found.map((f) => f.figure.source), ...CHALLENGE.work.sources,
    ];
    for (const id of used) expect(SOURCES[id], id).toBeDefined();
  });

  it("keep the baseline's LCP phases as recorded (mobile: bytes in by 350 ms, painted 2,050 ms later)", () => {
    const ms = RENDER_DELAY.phases.mobile.map((p) => p.ms);
    expect(ms).toEqual([20, 240, 90, 2050]);
    expect(ms.slice(0, 3).reduce((a, b) => a + b, 0)).toBe(350);
  });

  it("keep the trace's order of events", () => {
    const { loaded, painted, paintedWithoutLayers } = RENDER_DELAY.trace;
    expect(loaded).toBeLessThan(paintedWithoutLayers);
    expect(paintedWithoutLayers).toBeLessThan(painted);
    expect(DIAGNOSIS.length).toBeGreaterThan(0);
  });
});
