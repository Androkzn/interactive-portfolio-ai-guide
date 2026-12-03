// Build a schematic loading-stage timeline from exactly ten comparable, complete races.
// Reads saved root-level JSON files only; never starts a browser or fetches a resource.
// node scripts/site-race/build-loading-dynamics.mjs <input-dir> [output.json]
import { readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const CAP_MS = 10_000;
const COUNT = 10;
const LANES = ["a", "b", "c"];
const SLOT = { astro: "a", "astro-optimized": "b", next: "c" };
const FIELDS = ["ttfbMs", "imageRequestedMs", "imageLoadedMs", "lcpMs", "fcpMs"];
const record = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const exactLanes = (value) => record(value) && Object.keys(value).length === 3
  && LANES.every((lane) => Object.hasOwn(value, lane));

function timestamp(value, label) {
  if (value === null || value === undefined) return null;
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > CAP_MS) {
    throw new Error(`${label}: expected a timestamp inside the 0–${CAP_MS}ms observation window`);
  }
  return value;
}

function pathname(value) {
  if (typeof value !== "string") return "";
  try { return decodeURIComponent(new URL(value, "https://recorded.invalid").pathname); }
  catch { return ""; }
}

// Only the main model render: exclude drawing-sheets, short-nose, working-range and other models.
// Accept original files, optimized sizes/hashes, absolute URLs, query strings and encoded paths.
const HERO = /(?:^|\/)models\/(?:optimized\/)?hr40-5rz(?:-\d+)?(?:\.[a-z0-9_-]+)?\.(?:png|jpe?g|webp|avif)$/i;

function heroResource(metrics, preset) {
  if (!Array.isArray(metrics.waterfall)) throw new Error("missing waterfall");
  const images = metrics.waterfall.filter((entry) => record(entry) && entry.type === "image");
  // A capped Original often reports a text heading as lcpDetail; it is not the missing hero.
  const detail = metrics.lcpDetail?.path;
  const exact = preset === "astro" && metrics.timing.lcp == null ? []
    : images.filter((entry) => typeof detail === "string" && detail.length > 0 && entry.path === detail);
  const matches = exact.length ? exact : images.filter((entry) => HERO.test(pathname(entry.path)));
  if (matches.length > 1) throw new Error("ambiguous hero image in waterfall");
  return matches[0] ?? null;
}

function milestones(metrics, preset) {
  if (!record(metrics) || metrics.status !== 200 || metrics.measure !== "v4"
    || metrics.capMs !== CAP_MS || typeof metrics.capped !== "boolean" || !record(metrics.timing)) {
    throw new Error("every lane must have status 200, method v4, cap 10000 and complete timing metadata");
  }
  const hero = heroResource(metrics, preset);
  if (hero?.inFlight !== undefined && typeof hero.inFlight !== "boolean") {
    throw new Error("invalid hero inFlight flag");
  }
  const m = {
    ttfbMs: timestamp(metrics.timing.ttfb, "ttfb"),
    imageRequestedMs: timestamp(hero?.start, "hero request"),
    // An in-flight end is when observation stopped, not when the resource finished.
    imageLoadedMs: hero?.inFlight ? null : timestamp(hero?.end, "hero response"),
    // capped can also mean load/TTI was unfinished after an observed LCP: retain that LCP.
    lcpMs: timestamp(metrics.timing.lcp, "lcp"),
    fcpMs: timestamp(metrics.timing.fcp, "fcp"),
  };
  if (hero?.inFlight && m.lcpMs !== null) throw new Error("hero still in flight at an observed LCP");
  let previous = 0;
  for (const key of FIELDS.slice(0, 4)) {
    const t = m[key];
    if (t === null) continue;
    if (t < previous) throw new Error(`invalid milestone order at ${key}`);
    previous = t;
  }
  return m;
}

function validateRun(run) {
  if (run.error || (run.errors !== undefined && (!Array.isArray(run.errors) || run.errors.length))) {
    throw new Error("run contains errors");
  }
  if (!Number.isFinite(run.elapsedMs) || run.elapsedMs <= 0 || !exactLanes(run.lanes) || !exactLanes(run.results)) {
    throw new Error("run did not complete all three lanes");
  }
  const presets = Object.values(run.lanes);
  if (new Set(presets).size !== 3 || !presets.every((preset) => Object.hasOwn(SLOT, preset))) {
    throw new Error("expected exactly astro, astro-optimized and next");
  }
  return Object.fromEntries(LANES.map((lane) => [SLOT[run.lanes[lane]], milestones(run.results[lane], run.lanes[lane])]));
}

function medianTen(values) {
  // Keep missing/censored observations in the cohort; never report a median of fewer runs.
  if (values.length !== COUNT || values.some((value) => typeof value !== "number" || !Number.isFinite(value))) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return (sorted[4] + sorted[5]) / 2;
}

async function main() {
  const [input, output, ...extra] = process.argv.slice(2);
  if (!input || extra.length) throw new Error("usage: build-loading-dynamics.mjs <input-dir> [output.json]");
  const directory = path.resolve(input);
  const target = output ? path.resolve(output)
    : fileURLToPath(new URL("../../lib/site-race/loading-dynamics-data.json", import.meta.url));
  const files = (await readdir(directory, { withFileTypes: true }))
    .filter((entry) => entry.isFile() && entry.name.endsWith(".json") && path.join(directory, entry.name) !== target)
    .map((entry) => entry.name).sort();
  const runs = [];
  for (const file of files) {
    try {
      const run = JSON.parse(await readFile(path.join(directory, file), "utf8"));
      if (!record(run) || run.page !== "model" || run.profile !== "mobile") continue;
      runs.push({ file, lanes: validateRun(run) });
    } catch (error) {
      console.warn(`skipped ${file}: ${error.message}`);
    }
  }
  if (runs.length !== COUNT) {
    throw new Error(`expected exactly ${COUNT} valid model/mobile races; found ${runs.length}. Output was not changed.`);
  }
  const data = {
    schema: 1,
    measuredOn: new Date().toISOString().slice(0, 10),
    page: "model", profile: "mobile", races: COUNT, measure: "v4", capMs: CAP_MS,
    lanes: Object.fromEntries(LANES.map((lane) => [lane,
      Object.fromEntries(FIELDS.map((field) => [field, medianTen(runs.map((run) => run.lanes[lane][field]))])),
    ])),
    sources: runs.map((run) => run.file),
  };
  await writeFile(target, `${JSON.stringify(data, null, 2)}\n`);
  console.log(`${COUNT} model/mobile races → ${path.relative(process.cwd(), target)}`);
}

main().catch((error) => { console.error(error.message); process.exitCode = 1; });
