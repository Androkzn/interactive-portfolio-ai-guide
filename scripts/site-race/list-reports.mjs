#!/usr/bin/env node
// Lists the races the site-race Worker saved, newest first, each with the link that
// opens its full report in the lab. The lab page itself never lists earlier races.
//
//   node scripts/site-race/list-reports.mjs [--limit 20] [--site http://localhost:3000]
//
// The "method" column is the measurement tag: reports without one are v1, made before
// bytes stopped being double-counted (decoded + encoded) and before the TBT/TTI window fix.
// Compare races only within one method. The version is the Worker version that ran it.

const arg = (name, fallback) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : fallback; };
const api = arg("api", "https://site-race-api.a-tekhtelev.workers.dev");
const site = arg("site", "http://localhost:3000");
const limit = arg("limit", "20");

const res = await fetch(`${api}/reports?limit=${limit}`);
if (!res.ok) throw new Error(`listing failed: ${res.status} ${await res.text()}`);
const { reports } = await res.json();
if (!reports.length) console.log("No saved races yet.");

const lcp = (lane, capMs = 30000) => (lane.lcp !== null ? `${(lane.lcp / 1000).toFixed(2)} s` : lane.capped ? `> ${capMs / 1000} s` : "n/a");
const build = (url) => { const host = new URL(url).hostname; return host.split(".")[0].replace(/^hr-?concrete-?pumps(-next)?$/, (_, next) => (next ? "next (production)" : "original")); };
for (const row of reports) {
  const saved = new Date(row.savedAt).toLocaleString("en-CA", { dateStyle: "short", timeStyle: "short" });
  console.log([
    saved.padEnd(22),
    `${row.measure ?? "v1"}${row.version ? `@${row.version.slice(0, 8)}` : ""}`.padEnd(12),
    row.page.padEnd(10),
    row.profile.padEnd(8),
    // Two-lane rows (before the three-lane race): original vs a Next.js build. Three-lane rows: a · b · c.
    (row.lanes.c ? "three builds" : `vs ${build(row.lanes.b.url)}`).padEnd(22),
    `LCP ${["a", "b", "c"].filter((id) => row.lanes[id]).map((id) => lcp(row.lanes[id], row.capMs)).join(" · ")}`.padEnd(34),
    `${site}/lab/site-race/?report=${row.id}#race`,
  ].join(" "));
}
