import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { loadingTimeline, positionAt, terminalSpeed, type LoadingDynamics, type LoadingMilestones } from "./loading-dynamics";

const measured: LoadingMilestones = { ttfbMs: 100, imageRequestedMs: 200, imageLoadedMs: 600, lcpMs: 800, fcpMs: 500 };
const unknown: LoadingMilestones = { ttfbMs: null, imageRequestedMs: null, imageLoadedMs: null, lcpMs: null };

describe("measured loading timeline", () => {
  it("uses absolute measured anchors and schematic stages, without an FCP anchor", () => {
    expect(loadingTimeline(measured)).toEqual([
      { t: 0, progress: 0, stage: "start" },
      { t: 100, progress: 0.1, stage: "response" },
      { t: 200, progress: 0.25, stage: "image-request" },
      { t: 600, progress: 0.85, stage: "image-loaded" },
      { t: 800, progress: 1, stage: "visible" },
    ]);
  });

  it("interpolates linearly, hits every anchor and holds the final value", () => {
    const points = loadingTimeline(measured);
    for (const p of points) expect(positionAt(points, p.t)).toBe(p.progress);
    expect(positionAt(points, 400)).toBeCloseTo(0.55);
    expect(positionAt(points, 700)).toBeCloseTo(0.925);
    expect(positionAt(points, -1)).toBe(0);
    expect(positionAt(points, 10_000)).toBe(1);
    expect(positionAt(points, Infinity)).toBe(1);
    expect(positionAt(points, NaN)).toBe(0);
  });

  it("holds a censored car at its last known stage, never inventing a finish", () => {
    const points = loadingTimeline({ ...measured, imageLoadedMs: null, lcpMs: null });
    expect(points.at(-1)).toEqual({ t: 200, progress: 0.25, stage: "image-request" });
    expect(positionAt(points, 10_000)).toBe(0.25);
    expect(positionAt(points, 1_000_000)).toBe(0.25);
    expect(loadingTimeline(unknown)).toEqual([{ t: 0, progress: 0, stage: "start" }]);
    expect(positionAt(loadingTimeline(unknown), 10_000)).toBe(0);
    expect(positionAt([], 500)).toBe(0);
  });

  it("skips unknown middle anchors while retaining a genuinely observed finish", () => {
    const points = loadingTimeline({ ...measured, imageRequestedMs: null, imageLoadedMs: null });
    expect(points.map((p) => p.stage)).toEqual(["start", "response", "visible"]);
    expect(positionAt(points, 450)).toBeCloseTo(0.55);
    expect(positionAt(points, 800)).toBe(1);
  });

  it("collapses coincident anchors to the furthest stage, even at time zero", () => {
    const points = loadingTimeline({ ttfbMs: 0, imageRequestedMs: 0, imageLoadedMs: 500, lcpMs: 500 });
    expect(points).toEqual([
      { t: 0, progress: 0.25, stage: "image-request" },
      { t: 500, progress: 1, stage: "visible" },
    ]);
    expect(positionAt(points, 0)).toBe(0.25);
    expect(positionAt(points, -1)).toBe(0);
    expect(terminalSpeed(points)).toBeCloseTo(0.75 / 500);
  });

  it.each([
    { ttfbMs: -1 }, { imageRequestedMs: NaN }, { imageLoadedMs: Infinity },
    { imageRequestedMs: 99 }, { imageLoadedMs: 199 }, { lcpMs: 599 },
    { imageRequestedMs: null, imageLoadedMs: 99 },
  ])("rejects invalid timestamps/order: %j", (patch) => {
    expect(() => loadingTimeline({ ...measured, ...patch })).toThrow(RangeError);
  });

  it("returns a finite decorative exit speed without extrapolating the measured position", () => {
    const points = loadingTimeline(measured);
    expect(terminalSpeed(points)).toBeCloseTo(0.15 / 200);
    expect(terminalSpeed([...points, { t: 900, progress: 1, stage: "visible" }])).toBeCloseTo(0.15 / 200);
    expect(terminalSpeed([{ t: 0, progress: 0, stage: "start" }, { t: 0, progress: 1, stage: "visible" }])).toBe(0);
    expect(terminalSpeed(loadingTimeline(unknown))).toBe(0);
    expect(terminalSpeed([])).toBe(0);
    expect(positionAt(points, 900)).toBe(1);
  });

  it("stays monotonic and bounded across sparse, coincident and censored timelines", () => {
    for (const m of [measured, unknown, { ...measured, lcpMs: null }, { ...measured, imageLoadedMs: 800 }]) {
      const points = loadingTimeline(m);
      let previous = 0;
      for (let t = 0; t <= 10_000; t += 25) {
        const position = positionAt(points, t);
        expect(position).toBeGreaterThanOrEqual(previous);
        expect(position).toBeLessThanOrEqual(m.lcpMs === null ? 0.85 : 1);
        previous = position;
      }
    }
  });
});

type Preset = "astro" | "astro-optimized" | "next";
type Lane = "a" | "b" | "c";
type Resource = { path: string; type: string; start: number; end: number | null; kb: number; inFlight?: boolean };
const presets: Preset[] = ["astro", "astro-optimized", "next"];
const laneIds: Lane[] = ["a", "b", "c"];

function metrics(preset: Preset, i: number) {
  const original = preset === "astro";
  const offset = preset === "next" ? 0 : preset === "astro-optimized" ? 100 : 200;
  const hero = original ? "https://snapshot.example/images/models/HR40%2D5RZ.PNG?v=1"
    : `/images/models/optimized/HR40-5RZ-960.a1234567.avif?build=${preset}`;
  return {
    status: 200, measure: "v4", capMs: 10_000, capped: original,
    timing: { ttfb: 10 + i, fcp: 400 + offset + i, lcp: original ? null : 800 + offset + i * 20 },
    lcpDetail: { path: original ? "" : hero, element: original ? "h2" : "img" },
    waterfall: [
      { path: "/images/drawing-sheets/hr40-5rz-1280.webp", type: "image", start: 30, end: 60, kb: 80 },
      { path: "/images/models/HR40-5RZ-short-nose.png", type: "image", start: 40, end: 70, kb: 90 },
      { path: hero, type: "image", start: 200 + offset + i * 2, end: original ? 10_050 : 600 + offset + i * 3, kb: 27, ...(original ? { inFlight: true } : {}) },
    ] as Resource[],
  };
}

function makeRun(i: number) {
  const lanes = Object.fromEntries(laneIds.map((lane, j) => [lane, presets[(i + j) % 3]])) as Record<Lane, Preset>;
  return {
    page: "model", profile: "mobile", elapsedMs: 20_000, errors: [] as string[], lanes,
    results: Object.fromEntries(laneIds.map((lane) => [lane, metrics(lanes[lane], i)])) as Record<Lane, ReturnType<typeof metrics>>,
  };
}

const temporary: string[] = [];
afterEach(() => { for (const dir of temporary.splice(0)) rmSync(dir, { recursive: true, force: true }); });
function batch(count = 10, change?: (run: ReturnType<typeof makeRun>, i: number) => void) {
  const root = mkdtempSync(path.join(tmpdir(), "loading-dynamics-"));
  temporary.push(root);
  const input = path.join(root, "runs");
  mkdirSync(input);
  for (let i = 0; i < count; i += 1) {
    const run = makeRun(i);
    change?.(run, i);
    writeFileSync(path.join(input, `${String(i + 1).padStart(2, "0")}.json`), JSON.stringify(run));
  }
  return { input, output: path.join(root, "dynamics.json") };
}
function build(paths: ReturnType<typeof batch>) {
  return spawnSync(process.execPath, [fileURLToPath(new URL("../../scripts/site-race/build-loading-dynamics.mjs", import.meta.url)), paths.input, paths.output], { encoding: "utf8" });
}
function readOutput(paths: ReturnType<typeof batch>): LoadingDynamics {
  const result = build(paths);
  expect(result.stderr).toBe("");
  expect(result.status).toBe(0);
  return JSON.parse(readFileSync(paths.output, "utf8"));
}

describe("loading dynamics builder", () => {
  it("folds ten rotated runs into absolute timestamp medians and preserves censored data", () => {
    const data = readOutput(batch());
    expect(data).toMatchObject({ schema: 1, page: "model", profile: "mobile", races: 10, measure: "v4", capMs: 10_000 });
    expect(data.measuredOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(data.sources).toEqual(Array.from({ length: 10 }, (_, i) => `${String(i + 1).padStart(2, "0")}.json`));
    expect(data.lanes.a).toEqual({ ttfbMs: 14.5, imageRequestedMs: 409, imageLoadedMs: null, lcpMs: null, fcpMs: 604.5 });
    expect(data.lanes.b).toEqual({ ttfbMs: 14.5, imageRequestedMs: 309, imageLoadedMs: 713.5, lcpMs: 990, fcpMs: 504.5 });
    expect(data.lanes.c).toEqual({ ttfbMs: 14.5, imageRequestedMs: 209, imageLoadedMs: 613.5, lcpMs: 890, fcpMs: 404.5 });
    expect(positionAt(loadingTimeline(data.lanes.a), 10_000)).toBe(0.25);
    expect(positionAt(loadingTimeline(data.lanes.c), 890)).toBe(1);
  });

  it("never computes a milestone median from nine observations or substitutes FCP for LCP", () => {
    const data = readOutput(batch(10, (run, i) => {
      const next = laneIds.find((lane) => run.lanes[lane] === "next")!;
      if (i === 0) {
        run.results[next].waterfall = [];
        run.results[next].timing.lcp = null;
        run.results[next].capped = true;
      } else run.results[next].capped = true; // An observed LCP survives a later load/TTI cap.
    }));
    expect(data.lanes.c.imageRequestedMs).toBeNull();
    expect(data.lanes.c.imageLoadedMs).toBeNull();
    expect(data.lanes.c.lcpMs).toBeNull();
    expect(data.lanes.c.fcpMs).toBe(404.5);
    expect(data.lanes.c.ttfbMs).toBe(14.5);
  });

  it("prefers the exact LCP resource over a matching model filename", () => {
    const data = readOutput(batch(10, (run) => {
      for (const lane of laneIds) if (run.lanes[lane] !== "astro") {
        const m = run.results[lane];
        m.lcpDetail.path = "/cdn/selected-product-image.avif";
        m.waterfall.push({ path: m.lcpDetail.path, type: "image", start: 150, end: 500, kb: 30 });
        m.capped = true;
      }
    }));
    expect(data.lanes.b.imageRequestedMs).toBe(150);
    expect(data.lanes.c.imageLoadedMs).toBe(500);
    expect(data.lanes.c.lcpMs).toBe(890);
  });

  it("reads root run files only, filtering other pages/profiles and skipping failed attempts", () => {
    const paths = batch();
    writeFileSync(path.join(paths.input, "home.json"), JSON.stringify({ ...makeRun(0), page: "home" }));
    writeFileSync(path.join(paths.input, "desktop.json"), JSON.stringify({ ...makeRun(0), profile: "desktop" }));
    writeFileSync(path.join(paths.input, "failed.json"), JSON.stringify({ ...makeRun(0), errors: ["browser failed"] }));
    mkdirSync(path.join(paths.input, "evidence"));
    writeFileSync(path.join(paths.input, "evidence", "nested.json"), JSON.stringify(makeRun(0)));
    const result = build(paths);
    expect(result.status).toBe(0);
    expect(result.stderr).toContain("skipped failed.json");
    expect(JSON.parse(readFileSync(paths.output, "utf8")).sources).toHaveLength(10);
  });

  it.each([9, 11])("refuses %i valid runs and leaves existing output untouched", (count) => {
    const paths = batch(count);
    writeFileSync(paths.output, "existing output");
    const result = build(paths);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain(`expected exactly 10 valid model/mobile races; found ${count}`);
    expect(readFileSync(paths.output, "utf8")).toBe("existing output");
  });

  it.each(["status", "method", "cap", "presets", "incomplete", "order", "nonfinite", "ambiguous", "inflight-lcp"])(
    "rejects an invalid %s run without writing a partial dataset", (problem) => {
      const paths = batch(10, (run, i) => {
        if (i !== 0) return;
        const m = run.results.c; // next in this rotation
        if (problem === "status") m.status = 503;
        if (problem === "method") m.measure = "v3";
        if (problem === "cap") m.capMs = 30_000;
        if (problem === "presets") run.lanes.c = "astro";
        if (problem === "incomplete") run.elapsedMs = 0;
        if (problem === "order") m.waterfall[2].end = 100;
        if (problem === "nonfinite") Object.assign(m.timing, { ttfb: "100" });
        if (problem === "ambiguous") m.waterfall.push({ ...m.waterfall[2] });
        if (problem === "inflight-lcp") m.waterfall[2].inFlight = true;
      });
      const result = build(paths);
      expect(result.status).not.toBe(0);
      expect(result.stderr).toContain("skipped 01.json");
      expect(result.stderr).toContain("found 9");
      expect(existsSync(paths.output)).toBe(false);
    },
  );
});
