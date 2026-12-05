// Folds saved race runs (scripts/site-race/run-races.mjs: one JSON per race with lanes {a,b,c} naming
// the preset each lane raced, and results {a,b,c}) into lib/site-race/results-data.json, the medians
// the result blocks show.
//   node scripts/site-race/build-results.mjs <dir-of-race-jsons> [out.json]   (default: lib/site-race/results-data.json)
// One cell per page and device, holding every build's medians from the same races, keyed by the
// story's lane (a = astro, b = astro-optimized, c = next, as LANE_PRESETS in packages/contracts),
// whichever lane a run happened to give it. A two-lane run (older runs: astro vs next) adds to the
// lanes it raced. Per lane: the first page (cold load), and for journey races the repeat visit and
// each tap of the visit. A value that hit its cap counts as the cap, and the median is flagged
// censored when most races hit it, so the page can say "> cap" instead of pretending it is a
// measurement. The first-page cap the races ran under is saved as top-level capMs.
import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const [dir, outPath] = process.argv.slice(2);
if (!dir) { console.error("usage: build-results.mjs <dir>"); process.exit(1); }
/** The story's lane for each preset: LANE_PRESETS in packages/contracts/src/site-race.ts, inverted. */
const SLOT = { astro: "a", "astro-optimized": "b", next: "c" };

const median = (xs) => {
  const v = xs.filter((x) => typeof x === "number").sort((a, b) => a - b);
  if (!v.length) return null;
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
};
/** [value, censored] pairs → { value: median, censored: majority } */
const fold = (pairs) => {
  const ok = pairs.filter((p) => p && typeof p[0] === "number");
  if (!ok.length) return null;
  return { value: median(ok.map((p) => p[0])), censored: ok.filter((p) => p[1]).length > ok.length / 2 };
};
const first = {
  lcp: (m) => [m.timing.lcp ?? (m.capped ? m.capMs ?? 30000 : null), m.timing.lcp === null && m.capped],
  load: (m) => [m.timing.load ?? (m.capped ? m.capMs ?? 30000 : null), m.timing.load === null && m.capped],
  tbt: (m) => [m.timing.tbt, m.capped && m.timing.tti === null],
  totalKb: (m) => [m.network.totalKb, m.capped && m.timing.load === null],
  // A lane cut off by the cap before its load event has only part of the page: take the whole page
  // from the warm-up load (protocol 2). Every other lane observed its full load, so what arrived is the
  // page (the warm-up counts to the load event and misses scripts that start after the hero).
  // The whole page is never lighter than what already arrived before the cap: a warm-up that reports
  // less (seen on the original Astro build, 229 KB against 2.1 MB already in) is floored at that.
  fullPageKb: (m) => (m.capped && m.timing.load === null
    ? (m.fullPage?.kb != null ? [Math.max(m.fullPage.kb, m.network.totalKb), false] : [m.network.totalKb, true])
    : [m.network.totalKb, false]),
  imageKb: (m) => [m.network.byType.image.kb, m.capped && m.timing.load === null],
  jsKb: (m) => [m.network.byType.script.kb, m.capped && m.timing.load === null],
};
const step = (s, key) => (!s ? null : s.skipped || s[key] === null ? [s.capMs, true] : [s[key], false]);

const cells = {};
let races = 0;
/** The first-page cap of every folded race (lane metrics, else a saved start event), for the page copy. */
const caps = new Set();
for (const file of (await readdir(dir)).filter((f) => f.endsWith(".json")).sort()) {
  const run = JSON.parse(await readFile(path.join(dir, file), "utf8"));
  if (run.error || !run.results || !run.lanes) continue;
  // Slot → metrics, by the preset each lane raced. A run with a lane that is not a preset, or that
  // did not finish every lane, is left out: medians of different races must not mix.
  const sides = {};
  for (const [lane, preset] of Object.entries(run.lanes)) {
    const slot = SLOT[preset];
    if (slot && run.results[lane]) sides[slot] = run.results[lane];
  }
  if (Object.keys(sides).length < 2 || Object.keys(sides).length < Object.keys(run.lanes).length) { console.warn(`skipped ${file}: not every lane is a finished preset`); continue; }
  races += 1;
  for (const m of Object.values(sides)) {
    const cap = m.capMs ?? run.capMs ?? run.start?.capMs;
    if (typeof cap === "number") caps.add(cap);
  }
  const cell = (cells[`${run.page}/${run.profile}`] ??= { n: 0, lanes: {} });
  cell.n += 1;
  for (const [slot, m] of Object.entries(sides)) {
    const acc = (cell.lanes[slot] ??= {});
    for (const [name, fn] of Object.entries(first)) (acc[name] ??= []).push(fn(m));
    if (m.repeat && !m.repeat.skipped) {
      // The cap only when the reload never finished; a finished reload without an LCP entry is left out.
      (acc.repeatLcp ??= []).push(m.repeat.capped && m.repeat.load === null ? [m.repeat.capMs, true] : m.repeat.lcp === null ? null : [m.repeat.lcp, false]);
      (acc.repeatKb ??= []).push([m.repeat.net.kb, false]);
      (acc.repeatRequests ??= []).push([m.repeat.net.network, false]);
    }
    for (const s of m.navigationSteps ?? []) {
      const key = s.to.replace(/^\/|\/$/g, "").split("/").pop() || "home";
      (acc[`tap:${key}:content`] ??= []).push(step(s, "content"));
      (acc[`tap:${key}:image`] ??= []).push(step(s, "image"));
      (acc[`tap:${key}:kb`] ??= []).push(s.skipped ? null : [s.net.kb, !!s.capped]);
    }
  }
}

// The page says "> cap" and "stopped at the cap" with this number. Races under different caps should
// not be mixed; if they are, the longest cap is the honest bound for a censored median.
const capMs = caps.size ? Math.max(...caps) : null;
if (caps.size > 1) console.warn(`warning: races ran under different caps (${[...caps].sort((a, b) => a - b).join(", ")} ms); recording capMs ${capMs}`);
if (capMs === null) console.warn("warning: no lane recorded its cap; capMs left out (the page falls back to the current cap)");
const out = { measuredOn: races ? new Date().toISOString().slice(0, 10) : null, lanes: Object.fromEntries(Object.entries(SLOT).map(([preset, slot]) => [slot, preset])), ...(capMs === null ? {} : { capMs }), cells: {} };
for (const [key, c] of Object.entries(cells)) {
  const folded = Object.fromEntries(Object.entries(c.lanes).map(([slot, acc]) => [slot, Object.fromEntries(Object.entries(acc).map(([k, v]) => [k, fold(v)]))]));
  out.cells[key] = {
    races: c.n,
    // Plain medians per lane…
    lanes: Object.fromEntries(Object.entries(folded).map(([slot, side]) => [slot, Object.fromEntries(Object.entries(side).map(([k, v]) => [k, v?.value ?? null]))])),
    // …and which of them are lower bounds ("> cap").
    censored: Object.fromEntries(Object.entries(folded).map(([slot, side]) => [slot, Object.fromEntries(Object.entries(side).filter(([, v]) => v?.censored).map(([k]) => [k, true]))])),
  };
}
const target = outPath ? path.resolve(outPath) : path.join(path.dirname(fileURLToPath(import.meta.url)), "../../lib/site-race/results-data.json");
await writeFile(target, JSON.stringify(out, null, 2) + "\n");
console.log(`${races} races → ${Object.keys(out.cells).length} cells → ${path.relative(process.cwd(), target)}`);
