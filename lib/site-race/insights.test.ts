import { LANE_PRESETS, OWN_HOST_PATTERN, RACE_PRESETS, SEAT_LANE } from "../../packages/contracts/src/site-race";
import { describe, expect, it } from "vitest";
import { band, CURVES, logNormalScore, performanceScore } from "./lighthouse-score";
import { emptyHistogram, frameProgress, histogram, speedIndex, visuallyComplete } from "./visual-progress";
import { buildForUrl, identityOf, isOwnLane, seatingOf } from "./lanes";

describe("logNormalScore", () => {
  const lcp = CURVES.mobile.lcp;
  it("hits Lighthouse's control points", () => {
    expect(logNormalScore(lcp, lcp.p10)).toBeCloseTo(0.9, 2);
    expect(logNormalScore(lcp, lcp.median)).toBeCloseTo(0.5, 2);
    expect(logNormalScore(lcp, 0)).toBe(1);
  });
  it("falls monotonically and stays inside its band", () => {
    const values = [500, 1500, 2500, 3000, 4000, 6000, 12000, 30000].map((v) => logNormalScore(lcp, v));
    for (let i = 1; i < values.length; i += 1) expect(values[i]).toBeLessThanOrEqual(values[i - 1]);
    expect(logNormalScore(lcp, 3000)).toBeLessThan(0.9);
    expect(logNormalScore(lcp, 30000)).toBeLessThan(0.05);
  });
});

describe("performanceScore", () => {
  it("weights five metrics into 0–100", () => {
    const fast = performanceScore({ fcp: 900, si: 1200, lcp: 1400, tbt: 50, cls: 0 }, "mobile");
    const slow = performanceScore({ fcp: 3500, si: 9000, lcp: 30000, tbt: 900, cls: 0.3 }, "mobile");
    expect(fast.score).toBeGreaterThanOrEqual(95);
    expect(slow.score).toBeLessThan(30);
    expect(fast.parts.reduce((sum, part) => sum + part.weight, 0)).toBeCloseTo(1, 6);
  });
  it("refuses to score with a metric missing", () => {
    expect(performanceScore({ fcp: 900, si: null, lcp: 1400, tbt: 50, cls: 0 }, "mobile").score).toBeNull();
  });
  it("bands like Lighthouse", () => {
    expect([band(95), band(90), band(89), band(50), band(49)]).toEqual(["good", "good", "average", "average", "poor"]);
  });
});

describe("visual progress", () => {
  const solid = (r: number, g: number, b: number, n = 100) => {
    const px = new Uint8ClampedArray(n * 4);
    for (let i = 0; i < px.length; i += 4) { px[i] = r; px[i + 1] = g; px[i + 2] = b; px[i + 3] = 255; }
    return px;
  };
  it("ignores near-white pixels", () => {
    expect(histogram(solid(250, 250, 250))[0].reduce((a, b) => a + b, 0)).toBe(0);
    expect(histogram(solid(10, 20, 30))[0][10]).toBe(100);
  });
  it("measures progress from blank to target", () => {
    const target = histogram(solid(10, 20, 30, 100));
    const half = histogram(solid(10, 20, 30, 50));
    expect(frameProgress(emptyHistogram(), emptyHistogram(), target)).toBe(0);
    expect(frameProgress(half, emptyHistogram(), target)).toBe(0.5);
    expect(frameProgress(target, emptyHistogram(), target)).toBe(1);
  });
  it("integrates Speed Index from navigation start", () => {
    // Blank until 1 s, half painted until 2 s, complete after: 1000 + 500 = 1500.
    const points = [{ t: -200, progress: 0 }, { t: 1000, progress: 0.5 }, { t: 2000, progress: 1 }, { t: 2600, progress: 1 }];
    expect(speedIndex(points)).toBe(1500);
    expect(visuallyComplete(points)).toBe(2000);
    expect(speedIndex([])).toBeNull();
  });
});

describe("lanes", () => {
  it("has a preset per seat, each on a frozen snapshot host the race API counts as ours", () => {
    expect(Object.keys(RACE_PRESETS)).toEqual(["astro", "astro-optimized", "next"]);
    expect(LANE_PRESETS).toEqual({ a: "astro", b: "astro-optimized", c: "next" });
    for (const [id, preset] of Object.entries(RACE_PRESETS)) {
      expect(LANE_PRESETS[preset.lane]).toBe(id);
      expect(OWN_HOST_PATTERN.test(new URL(preset.url).hostname), preset.url).toBe(true);
      expect(buildForUrl(`${preset.url}boom-pumps/hr40-5rz/`)).toBe(id);
    }
    expect(new URL(RACE_PRESETS["astro-optimized"].url).hostname).toBe("site-race-astro-optimized.a-tekhtelev.workers.dev");
  });
  it("labels races saved on past hosts with the build they served", () => {
    const past: [string, string][] = [
      ["https://demo.hrconcretepumps.pages.dev/", "astro"],
      ["https://hrconcretepumps.pages.dev/pumps/", "astro"],
      ["https://demo.hr-concrete-pumps-next.pages.dev/", "next"],
      ["https://124fd5ad.hr-concrete-pumps-next.pages.dev/", "next"],
      ["https://hr-concrete-pumps-next.pages.dev/", "next"],
      ["https://hr-concrete-pumps-next-edge.a-tekhtelev.workers.dev/", "next"],
    ];
    for (const [url, build] of past) {
      expect(buildForUrl(url), url).toBe(build);
      expect(OWN_HOST_PATTERN.test(new URL(url).hostname), url).toBe(true);
    }
    expect(buildForUrl("https://example.com/")).toBeNull();
  });
  it("names each lane by its seat before a race, and a visitor's site as theirs", () => {
    expect(identityOf(null, "a")).toMatchObject({ kind: "original", label: "Astro original" });
    expect(identityOf(null, "b")).toMatchObject({ kind: "optimized", label: "Astro optimized" });
    expect(identityOf(null, "c")).toMatchObject({ kind: "next", label: "Next.js" });
    const visitor = { url: "https://example.com/", label: "example.com", stack: "Challenger", preset: null, own: false };
    expect(identityOf(visitor, "c")).toMatchObject({ kind: "visitor", label: "example.com" });
    expect(isOwnLane({ url: "https://demo.hrconcretepumps.pages.dev/", label: "x", stack: "", preset: null })).toBe(true);
  });
  it("seats lanes by what they raced, whatever their letter", () => {
    const info = (preset: keyof typeof RACE_PRESETS) => ({ url: RACE_PRESETS[preset].url, label: preset, stack: "", preset, own: true });
    expect(seatingOf([{ id: "a", info: info("next") }, { id: "b", info: info("astro") }, { id: "c", info: info("astro-optimized") }]))
      .toEqual({ original: "b", optimized: "c", challenger: "a" });
    // A seat claimed twice cannot be trusted: the default seating stands.
    expect(seatingOf([{ id: "a", info: info("next") }, { id: "b", info: info("next") }, { id: "c", info: info("astro") }])).toEqual(SEAT_LANE);
  });
});
