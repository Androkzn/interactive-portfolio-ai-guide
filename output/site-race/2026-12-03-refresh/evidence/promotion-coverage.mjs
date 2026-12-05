import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const hash = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const textOf = html => html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, '').replace(/<!--.*?-->/g, '').replace(/<[^>]*>/g, ' ').replaceAll('&gt;', '>').replaceAll('&lt;', '<').replaceAll('&amp;', '&').replace(/\s+/g, ' ').trim();
const json = async file => JSON.parse(await fs.readFile(file, 'utf8'));
function equalCompiled(actual, expected, key = 'summary') {
  if (typeof expected === 'number') {
    // Minification shortens floating-point median artifacts (e.g. .150000000001).
    assert.ok(typeof actual === 'number' && Math.abs(actual - expected) <= Math.max(1, Math.abs(expected)) * 1e-12, 'Compiled metric differs: ' + key);
  } else if (expected && typeof expected === 'object') {
    assert.deepEqual(Object.keys(actual).sort(), Object.keys(expected).sort(), 'Compiled keys differ: ' + key);
    for (const name of Object.keys(expected)) equalCompiled(actual[name], expected[name], key + '/' + name);
  } else assert.equal(actual, expected, 'Compiled value differs: ' + key);
}
export const scope = {
  requestedAt: '2026-12-03',
  target: '60 valid three-lane races: 10 per page/profile cell, identical protocol and caps',
  current: ['homepage cards', 'LCP percentages and ratios', 'winner', 'graph and car motion', 'detail result cards and tables', 'current story JavaScript and trade-off figures', 'all extended metrics', 'per-cell dates and latest update date'],
  historical: 'Keep PageSpeed baselines, optimization commit figures and dated single-run recordings unchanged.',
  source: 'Latest committed main, including narrative wiring commit 4c8ed0e8b973ebcd632232a694e93f1080ad8f42; exclude uncommitted UI work.',
  checks: ['60 raw valid races and six groups of ten', 'summary and dynamics same model/mobile cohort', 'all compiled cell metrics and dates equal generated JSON', 'homepage model LCP and percentage match cohort', 'detail current JS narrative matches home/mobile', 'full tests, typecheck, build and static export', 'immutable deployment and stable alias asset hashes', 'root out synced assets first, HTML last; all copied hashes and localhost:3000 checked'],
  commitOnly: ['lib/site-race/results-data.json', 'lib/site-race/loading-dynamics-data.json'],
};

function extractObject(body, start) {
  let depth = 0, quote = null, escape = false;
  for (let i = start; i < body.length; i++) {
    const c = body[i];
    if (quote) { if (escape) escape = false; else if (c === '\\') escape = true; else if (c === quote) quote = null; continue; }
    if (c === '"' || c === "'") { quote = c; continue; }
    if (c === '{') depth++;
    if (c === '}' && --depth === 0) return body.slice(start, i + 1);
  }
  throw Error('Incomplete compiled result object');
}

export async function verifyFreshNumbers(worktree, summary) {
  const directory = path.join(worktree, 'out');
  const chunks = path.join(directory, '_next/static/chunks');
  const compiled = [];
  for (const name of await fs.readdir(chunks)) {
    if (!name.endsWith('.js')) continue;
    const body = await fs.readFile(path.join(chunks, name), 'utf8');
    if (!Object.keys(summary.cells).every(cell => body.includes(cell))) continue;
    const pattern = /\.exports=(\{measuredOn:)/g;
    for (const match of body.matchAll(pattern)) {
      const start = match.index + match[0].indexOf('{');
      const value = vm.runInNewContext('(' + extractObject(body, start) + ')', Object.create(null), { timeout: 1000 });
      if (!value.cells) continue;
      equalCompiled(value, summary);
      compiled.push({ file: name, sha256: hash(body) });
    }
  }
  assert.ok(compiled.length, 'No exact compiled six-cell summary found');
  const home = textOf(await fs.readFile(path.join(directory, 'index.html'), 'utf8'));
  const detail = textOf(await fs.readFile(path.join(directory, 'lab/site-race/index.html'), 'utf8'));
  const model = summary.cells['model/mobile'];
  const expected = [];
  for (const [lane, label] of [['a','Astro original'], ['b','Astro optimized'], ['c','Next.js rebuild']]) {
    const value = model.censored[lane]?.lcp ? `>${summary.capMs / 1000}s` : `${(model.lanes[lane].lcp / 1000).toFixed(3)}s`;
    assert.ok(home.includes(value), 'Homepage is missing measured LCP for ' + label + ': ' + value);
    expected.push({ lane, value });
  }
  const b = model.lanes.b.lcp, c = model.lanes.c.lcp;
  if (!model.censored.b?.lcp && !model.censored.c?.lcp && b > 0 && c < b) {
    const percent = Math.round((1 - c / b) * 100);
    assert.ok(home.includes(`${percent}% lower LCP vs optimized Astro`), 'Homepage percentage does not match the fresh data');
  }
  const cell = summary.cells['home/mobile'];
  const kb = lane => (cell.censored[lane]?.jsKb ? '> ' : '') + (cell.lanes[lane].jsKb >= 1024 ? `${(cell.lanes[lane].jsKb / 1024).toFixed(1)} MB` : `${Math.round(cell.lanes[lane].jsKb)} KB`);
  const narrative = `In the current home/mobile medians, Next.js transferred ${kb('c')} of JavaScript versus ${kb('b')} for optimized Astro.`;
  assert.ok(detail.includes(narrative), 'Current story JavaScript narrative is stale');
  assert.ok(detail.includes('16.1') && detail.includes('Lighthouse'), 'Historical PageSpeed account unexpectedly missing');
  const readers = ['components/site-race/performance-lab-teaser.tsx','components/site-race/race-motion.tsx','components/site-race/results.tsx','components/site-race/case-study/challenge.tsx','lib/site-race/results.ts','lib/site-race/case-study.ts','app/lab/site-race/page.tsx'];
  const readerHashes = Object.fromEntries(await Promise.all(readers.map(async file => [file, hash(await fs.readFile(path.join(worktree, file)))])));
  return { checkedAt: new Date().toISOString(), compiled, expectedModelLcp: expected, narrative, readerHashes, cells: Object.fromEntries(Object.entries(summary.cells).map(([key,value]) => [key,{races:value.races,measuredOn:value.measuredOn,metrics:Object.keys(value.lanes.a)}])) };
}

async function filesUnder(directory, prefix = '') {
  const result = [];
  for (const entry of await fs.readdir(path.join(directory, prefix), { withFileTypes: true })) {
    const relative = path.join(prefix, entry.name);
    if (entry.isDirectory()) result.push(...await filesUnder(directory, relative));
    else if (entry.isFile()) result.push(relative);
    else throw Error('Unexpected non-file export entry: ' + relative);
  }
  return result;
}

export async function syncVerifiedLocalExport(source, destination) {
  const files = await filesUnder(source);
  // Publish dependencies before entry pages; keep old assets for already-open tabs.
  files.sort((a,b) => Number(a.endsWith('.html')) - Number(b.endsWith('.html')) || a.localeCompare(b));
  const copied = [];
  for (const file of files) {
    const bytes = await fs.readFile(path.join(source, file));
    const target = path.join(destination, file);
    await fs.mkdir(path.dirname(target), { recursive: true });
    const temp = target + '.benchmark-refresh-' + process.pid;
    await fs.writeFile(temp, bytes);
    await fs.rename(temp, target);
    copied.push({ file, sha256: hash(bytes) });
  }
  for (const entry of copied) assert.equal(hash(await fs.readFile(path.join(destination, entry.file))), entry.sha256, 'Local export changed during synchronization: ' + entry.file);
  return { syncedAt: new Date().toISOString(), source, destination, order: 'all non-HTML dependencies first; HTML last; atomic file renames', preservedOldAssets: true, files: copied };
}
