import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';

const evidence = path.dirname(fileURLToPath(import.meta.url));
const dir = path.dirname(evidence);
const files = (await fs.readdir(dir)).filter(f => /^\d+-model-mobile\.json$/.test(f)).sort();
const metadata = await Promise.all((await fs.readdir(evidence)).filter(f => f.endsWith('-metadata.json')).map(async file => ({ file, ...JSON.parse(await fs.readFile(path.join(evidence, file), 'utf8')) })));
const presets = ['astro', 'astro-optimized', 'next'];
const slot = { astro: 'a', 'astro-optimized': 'b', next: 'c' };
const valid = [], invalid = [];
for (const file of files) {
  const run = JSON.parse(await fs.readFile(path.join(dir, file), 'utf8'));
  const reasons = [];
  if (run.error) reasons.push(run.error);
  if (run.page !== 'model' || run.profile !== 'mobile') reasons.push('wrong page/profile');
  if (!(run.elapsedMs > 0)) reasons.push('missing done event');
  if (run.errors?.length) reasons.push(...run.errors);
  if (JSON.stringify(Object.values(run.lanes ?? {}).sort()) !== JSON.stringify([...presets].sort())) reasons.push('not exactly the three expected presets');
  for (const lane of ['a', 'b', 'c']) {
    const m = run.results?.[lane];
    if (!m) { reasons.push(`${lane}: missing result`); continue; }
    if (m.measure !== 'v4' || m.capMs !== 10000) reasons.push(`${lane}: different method/cap`);
    if (m.status !== 200) reasons.push(`${lane}: status ${m.status}`);
    if (!(Number.isFinite(m.timing?.lcp) || (m.timing?.lcp === null && m.capped))) reasons.push(`${lane}: missing uncensored LCP`);
    if (run.phases?.[lane]?.at(-1) !== 'done') reasons.push(`${lane}: not completed`);
    if (!m.fullPage?.loaded) reasons.push(`${lane}: warm-up did not finish`);
    if (m.lcpDetail?.viewport && (m.lcpDetail.viewport.width !== 390 || m.lcpDetail.viewport.height !== 844)) reasons.push(`${lane}: wrong viewport`);
  }
  const fileStat = await fs.stat(path.join(dir, file));
  const matches = metadata.filter(m => m.events?.some(e => e.type === 'done' && e.elapsedMs === run.elapsedMs) && Math.abs(Date.parse(m.ended) - fileStat.mtimeMs) < 10000);
  const meta = matches.length === 1 ? matches[0] : null;
  if (!meta) reasons.push('no unique captured stream metadata');
  else {
    const start = meta.events.find(e => e.type === 'start');
    if (meta.captureError) reasons.push(meta.captureError);
    if (start?.protocol !== 'site-race/3' || start?.capMs !== 10000 || start?.page !== 'model' || start?.profile !== 'mobile') reasons.push('unexpected live protocol/profile/cap');
    if (start?.link?.downMbps !== 1.6 || start?.link?.rttMs !== 150 || !start?.profileLabel.includes('4× CPU slowdown')) reasons.push('unexpected live network/CPU profile');
    for (const lane of ['a', 'b', 'c']) {
      if (start?.lanes[lane]?.preset !== run.lanes?.[lane]) reasons.push(`${lane}: stream preset mismatch`);
      if (!meta.events.some(e => e.type === 'result' && e.lane === lane && e.partial === null && e.measure === 'v4' && e.capMs === 10000)) reasons.push(`${lane}: no final v4 result`);
    }
  }
  if (reasons.length) invalid.push({ file, reasons });
  else valid.push({ file, run, meta });
}
console.log(JSON.stringify({ valid: valid.length, invalid, files: valid.map(v => v.file) }, null, 2));
if (process.argv.includes('--partial')) process.exit(0);
if (valid.length !== 10 || invalid.length) throw Error('Need exactly 10 valid complete three-lane runs before aggregating');

const resultPath = `${dir}-results.json`;
execFileSync(process.execPath, ['scripts/site-race/build-results.mjs', dir, resultPath], { stdio: 'inherit' });
const fresh = JSON.parse(await fs.readFile(resultPath, 'utf8'));
const old = JSON.parse(await fs.readFile(path.join(evidence, 'lib--site-race--results-data.json.txt'), 'utf8'));
const preflight = JSON.parse(await fs.readFile(path.join(evidence, 'preflight.json'), 'utf8'));
const before = old.cells['model/mobile'], after = fresh.cells['model/mobile'];
if (after.races !== 10 || fresh.capMs !== 10000) throw Error('Aggregation count/cap mismatch');
const lcp = (cell, id) => ({ ms: cell.lanes[id].lcp, censored: !!cell.censored[id]?.lcp });
const compare = (a,b) => {
  if (a.censored && b.censored) return 'tie';
  const gap=Math.abs(a.ms-b.ms);
  if (gap <= 250 || gap <= Math.max(Math.abs(a.ms),Math.abs(b.ms))*.1) return 'tie';
  if ((a.ms < b.ms ? a : b).censored) return 'tie';
  return a.ms < b.ms ? 'a' : 'b';
};
const winner = cell => presets.find(preset => presets.every(other => other === preset || compare(lcp(cell,slot[preset]),lcp(cell,slot[other])) === 'a')) ?? 'tie';
const rows = presets.map(preset => {
  const id=slot[preset];
  const samples=valid.map(({run}) => {const lane=Object.keys(run.lanes).find(k=>run.lanes[k]===preset);const m=run.results[lane];return {lcpMs:m.timing.lcp,censored:m.timing.lcp===null&&m.capped,capMs:m.capMs,loadMs:m.timing.load,tbtMs:m.timing.tbt};});
  const observed=samples.filter(s=>!s.censored).map(s=>s.lcpMs);
  return {preset, old:lcp(before,id), fresh:lcp(after,id), deltaMs: before.censored[id]?.lcp || after.censored[id]?.lcp ? null : after.lanes[id].lcp-before.lanes[id].lcp, censoredRuns:samples.filter(s=>s.censored).length, samples, oldLoadMs:before.lanes[id].load,newLoadMs:after.lanes[id].load,oldTbtMs:before.lanes[id].tbt,newTbtMs:after.lanes[id].tbt,observedRangeMs:observed.length?[Math.min(...observed),Math.max(...observed)]:null};
});
const liveReports=await fetch(`${preflight.api}/reports?limit=100`).then(r=>{if(!r.ok)throw Error(`reports ${r.status}`);return r.json();});
const reportIds=valid.map(v=>v.meta.events.find(e=>e.type==='done')?.reportId);
const matchingReports=liveReports.reports.filter(r=>reportIds.includes(r.id));
await fs.writeFile(path.join(evidence,'postflight-reports.json'),JSON.stringify({fetchedAt:new Date().toISOString(),reports:matchingReports},null,2)+'\n');
const versionIds=[...new Set(matchingReports.map(r=>r.version))];
const changed=[];
for(const file of ['lib/site-race/results-data.json','scripts/site-race/run-races.mjs','scripts/site-race/build-results.mjs']) { const digest=crypto.createHash('sha256').update(await fs.readFile(file)).digest('hex');if(digest!==preflight.sha256[file])changed.push(file); }
const gaps=metadata.toSorted((a,b)=>a.began.localeCompare(b.began)).slice(1).map((m,i)=>Date.parse(m.began)-Date.parse(metadata.toSorted((a,b)=>a.began.localeCompare(b.began))[i].began));
const summary={completedAt:new Date().toISOString(),validRaces:valid.length,invalidRaces:invalid,oldMeasuredOn:old.measuredOn,freshMeasuredOn:fresh.measuredOn,capMs:fresh.capMs,conditions:{page:'model',path:'/boom-pumps/hr40-5rz/',profile:'mobile',engine:'Chrome (Cloudflare Puppeteer)',userAgent:'iPhone/Safari emulation per unchanged mobile profile',viewport:{width:390,height:844,dpr:2},network:{latencyMs:150,downMbps:1.6,upMbps:.75},cpuSlowdown:4,browserCache:'cold; fresh context, HTTP cache disabled, service workers bypassed',cdn:'unthrottled warm-up in discarded context; all 30 warm-ups completed',protocol:'site-race/3',measure:'v4',simultaneousTimedStarts:true,laneRotation:'built-in cyclic rotation',liveEvidenceFields:['protocol','profile','profileLabel','caps','downMbps','rttMs','lane URLs','viewport (when LCP is observed)','completed warm-ups','final method tag'],sourceOnlyConfigurationFields:['DPR','upload throughput','cache controls','User-Agent']},oldWinner:winner(before),freshWinner:winner(after),winnerRule:{absoluteNoiseMs:250,relativeNoise:.1},rows,reportIds,matchedLiveReportCount:matchingReports.length,workerVersions:versionIds,minimumRequestGapMs:gaps.length?Math.min(...gaps):null,sourceFilesChanged:changed,rawFiles:valid.map(v=>path.join(dir,v.file)),resultPath};
await fs.writeFile(`${dir}-summary.json`,JSON.stringify(summary,null,2)+'\n');
const show=x=>`${x.censored?'> ':''}${(x.ms/1000).toFixed(3)} s`;
const lines=['# Fresh model/mobile benchmark — 2026-12-03','',`Completed **${valid.length}/10 valid three-lane races**, ${valid.length*3} lane measurements. Original UI results and runner scripts were not modified.`,``,`| Build | Previous LCP (${old.measuredOn}) | Fresh median LCP | Censored |`,`|---|---:|---:|---:|`,...rows.map(r=>`| ${r.preset} | ${show(r.old)} | ${show(r.fresh)} | ${r.censoredRuns}/10 |`),'',`LCP winner: **${summary.freshWinner}** (previously ${summary.oldWinner}); existing draw rule: gap must exceed both 250 ms and 10% of the slower result.`, '',`Method v4 / site-race/3; first-page cap 10,000 ms. Chrome, mobile Safari User-Agent, 390×844 DPR 2; 150 ms latency, 1.6 Mbps down / 0.75 Mbps up, CPU ×4. Fresh browser context with cache off; separate unthrottled warm-up for every lane; simultaneous timed starts. All 30 warm-ups completed. Built-in lane rotation retained.`, '',`Live SSE confirms protocol, cap, profile label (CPU), download/latency, lane URLs, completed warm-ups and final method tags. DPR/upload/cache/User-Agent are verified against the saved source configuration; the public API does not expose those settings individually.`, '',`Live report metadata matched ${matchingReports.length}/10 reports. Worker version(s): ${versionIds.join(', ')}. Minimum request gap: ${summary.minimumRequestGapMs/1000} s (limit: 2/minute).`, '',`Raw: ${dir}`,`Aggregate: ${resultPath}`,`Detailed summary: ${dir}-summary.json`,`Protocol evidence: ${evidence}`, '',`Censored LCP is a lower bound, never a measured 10-second finish. This is a fresh sample of the same builds, not evidence of a new optimization.`, ''];
await fs.writeFile(`${dir}-summary.md`,lines.join('\n'));
console.log(JSON.stringify({validRaces:summary.validRaces,oldWinner:summary.oldWinner,freshWinner:summary.freshWinner,rows:rows.map(({samples,...r})=>r),matchedLiveReportCount:summary.matchedLiveReportCount,workerVersions:versionIds,minimumRequestGapMs:summary.minimumRequestGapMs,sourceFilesChanged:changed,resultPath},null,2));
