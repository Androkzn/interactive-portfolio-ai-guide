// Output-only reusable validation and preparation; never edits application source.
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
const presets=['astro','astro-optimized','next'];
const json=async file=>JSON.parse(await fs.readFile(file,'utf8'));
export async function validateCompletedCohorts(raw,evidence,selectedCells){
  const files=(await fs.readdir(raw)).filter(f=>/^\d+-(home|catalogue|model)-(mobile|desktop)\.json$/.test(f)).filter(f=>selectedCells.some(cell=>f.endsWith('-'+cell.replace('/','-')+'.json'))).sort();
  if(files.length!==selectedCells.length*10)throw Error('Every selected cell must contain exactly ten raw race files');
  const metadata=await Promise.all((await fs.readdir(evidence)).filter(f=>f.endsWith('-metadata.json')).map(async f=>({file:f,...await json(path.join(evidence,f))})));
  const counts=Object.fromEntries(selectedCells.map(c=>[c,0])), dates={}, reports=[];
  for(const file of files){
    const r=await json(path.join(raw,file)),cell=r.page+'/'+r.profile;
    if(!(cell in counts)||r.error||r.errors?.length||!(r.elapsedMs>0))throw Error('Invalid race '+file);
    if(JSON.stringify(Object.values(r.lanes??{}).sort())!==JSON.stringify([...presets].sort())||Object.keys(r.results??{}).length!==3)throw Error('Incomplete lanes '+file);
    const stat=await fs.stat(path.join(raw,file));
    const matches=metadata.filter(m=>m.events?.some(e=>e.type==='done'&&e.elapsedMs===r.elapsedMs)&&Math.abs(Date.parse(m.ended)-stat.mtimeMs)<10000);
    if(matches.length!==1)throw Error('Missing unique protocol evidence '+file);
    const meta=matches[0],start=meta.events.find(e=>e.type==='start'),done=meta.events.find(e=>e.type==='done');
    if(meta.captureError||start?.protocol!=='site-race/3'||start.capMs!==10000||start.page!==r.page||start.profile!==r.profile)throw Error('Protocol mismatch '+file);
    if(!done?.reportId)throw Error('Missing report ID '+file);
    if(['firstPageMs','repeatMs','tapMs'].some(key=>start.caps?.[key]!==10000))throw Error('Mixed caps '+file);
    if(r.profile==='mobile'){
      if(start.link?.downMbps!==1.6||start.link?.rttMs!==150||!start.profileLabel.includes('4× CPU slowdown'))throw Error('Mobile profile mismatch '+file);
    }else if(start.link!==null||!start.profileLabel.includes('no throttling'))throw Error('Desktop profile mismatch '+file);
    for(const lane of ['a','b','c']){
      const m=r.results[lane],expected=r.profile==='mobile'?[390,844]:[1440,900];
      if(m.measure!=='v4'||m.capMs!==10000||m.status!==200||!m.fullPage?.loaded||r.phases[lane]?.at(-1)!=='done')throw Error('Invalid lane '+file+'/'+lane);
      if(!(Number.isFinite(m.timing.lcp)||(m.timing.lcp===null&&m.capped)))throw Error('Missing LCP '+file+'/'+lane);
      if(m.timing.lcp!==null&&(m.timing.lcp<0||m.timing.lcp>10000))throw Error('LCP outside declared observation cap '+file+'/'+lane);
      if(m.lcpDetail?.viewport&&(m.lcpDetail.viewport.width!==expected[0]||m.lcpDetail.viewport.height!==expected[1]))throw Error('Viewport mismatch '+file+'/'+lane);
      if(start.lanes[lane]?.preset!==r.lanes[lane]||!meta.events.some(e=>e.type==='result'&&e.lane===lane&&e.partial===null&&e.measure==='v4'))throw Error('Final result mismatch '+file+'/'+lane);
    }
    counts[cell]++;
    const date=meta.ended.slice(0,10);dates[cell]=dates[cell]&&dates[cell]>date?dates[cell]:date;
    reports.push({file,cell,reportId:done.reportId,metadata:meta.file});
  }
  if(Object.values(counts).some(n=>n!==10))throw Error('Every cell must have exactly ten valid races');
  const proof={counts,dates,files,reports,capMs:10000,protocol:'site-race/3',measure:'v4'};
  return proof;
}

export async function preparePartialCohort({root,raw,evidence,selectedCells,baseSha,directory}) {
  const proof=await validateCompletedCohorts(raw,evidence,selectedCells);
  await fs.mkdir(directory,{recursive:true});
  const cohort=path.join(directory,'cohort');await fs.mkdir(cohort,{recursive:true});
  for(const file of proof.files){
    const source=path.join(raw,file),target=path.join(cohort,file);
    const stat=await fs.stat(source);await fs.copyFile(source,target);await fs.utimes(target,stat.atime,stat.mtime);
  }
  const git=args=>execFileSync('git',args,{cwd:root,encoding:'utf8'});
  const previous=JSON.parse(git(['show',baseSha+':lib/site-race/results-data.json']));
  const builder=path.join(directory,'build-results-source.mjs');
  await fs.writeFile(builder,git(['show',baseSha+':scripts/site-race/build-results.mjs']));
  const candidateFile=path.join(directory,'selected-summary.json');
  execFileSync(process.execPath,[builder,cohort,candidateFile],{cwd:root,stdio:'pipe'});
  const fresh=await json(candidateFile);
  assert.equal(fresh.capMs,10000);assert.equal(previous.capMs,10000);
  assert.deepEqual(Object.keys(fresh.cells).sort(),[...selectedCells].sort());
  const merged=structuredClone(previous),changedCells=[];
  for(const cell of selectedCells){
    assert.equal(fresh.cells[cell].races,10);
    const next={...previous.cells[cell],...fresh.cells[cell],measuredOn:proof.dates[cell]};
    try{assert.deepEqual(next,previous.cells[cell]);}catch{changedCells.push(cell);}
    merged.cells[cell]=next;
  }
  for(const cell of Object.keys(previous.cells).filter(c=>!selectedCells.includes(c))) assert.deepEqual(merged.cells[cell],previous.cells[cell]);
  merged.measuredOn=Object.values(merged.cells).map(c=>c.measuredOn??previous.measuredOn).filter(Boolean).sort().at(-1);
  const prepared={proof,selectedCells,changedCells,baseSha,cohort,previous,merged};
  await fs.writeFile(path.join(directory,'partial-cohort.json'),JSON.stringify(prepared,null,2)+'\n');
  return prepared;
}
