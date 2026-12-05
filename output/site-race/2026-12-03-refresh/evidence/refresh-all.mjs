// Detached, restartable collection of 60 valid three-lane races. Never edits app source.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn, execFileSync } from 'node:child_process';
const evidence=path.dirname(fileURLToPath(import.meta.url));
const dir=path.dirname(evidence);
const api='https://site-race-api.a-tekhtelev.workers.dev';
const presets=['astro','astro-optimized','next'];
const slots={astro:'a','astro-optimized':'b',next:'c'};
const cells=['model/mobile','home/mobile','catalogue/mobile','model/desktop','home/desktop','catalogue/desktop'];
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const log=message=>console.log(new Date().toISOString()+' '+message);
const read=async file=>JSON.parse(await fs.readFile(file,'utf8'));
const atomic=async(file,data)=>{await fs.writeFile(file+'.tmp',JSON.stringify(data,null,2)+'\n');await fs.rename(file+'.tmp',file);};
const alive=pid=>{try{process.kill(pid,0);return true;}catch{return false;}};
const state={pid:process.pid,startedAt:new Date().toISOString(),phase:'waiting-for-initial-batch',target:60,deployHeld:true,globalDataReplacementHeld:true};
let childPid=null;
await fs.mkdir(path.join(evidence,'failed'),{recursive:true});
await fs.mkdir(path.join(evidence,'reports'),{recursive:true});
let failures=[];
try{failures=await read(path.join(evidence,'all-failures.json'));}catch(error){if(error.code!=='ENOENT')throw error;}

async function audit(){
  // A batch cut off mid-write leaves an empty or partial metadata file: skip it, never stop the run.
  const metadata=(await Promise.all((await fs.readdir(evidence)).filter(f=>f.endsWith('-metadata.json')).map(async f=>{try{return{file:f,...await read(path.join(evidence,f))};}catch{return null;}}))).filter(Boolean);
  const files=(await fs.readdir(dir)).filter(f=>/^\d+-(home|catalogue|model)-(mobile|desktop)\.json$/.test(f)).sort();
  const valid=[],invalid=[];
  for(const file of files){
    const run=await read(path.join(dir,file)), reasons=[];
    const cell=run.page+'/'+run.profile, desktop=run.profile==='desktop';
    if(!cells.includes(cell)) reasons.push('unexpected page/profile');
    if(run.error) reasons.push(run.error);
    if(!(run.elapsedMs>0)) reasons.push('no done event');
    if(run.errors?.length) reasons.push(...run.errors);
    if(JSON.stringify(Object.values(run.lanes??{}).sort())!==JSON.stringify([...presets].sort()))reasons.push('not all three presets');
    const stat=await fs.stat(path.join(dir,file));
    const matches=metadata.filter(m=>m.events?.some(e=>e.type==='done'&&e.elapsedMs===run.elapsedMs)&&Math.abs(Date.parse(m.ended)-stat.mtimeMs)<10000);
    const meta=matches.length===1?matches[0]:null;
    const start=meta?.events.find(e=>e.type==='start');
    if(!meta)reasons.push('no unique SSE metadata');
    if(meta?.captureError)reasons.push(meta.captureError);
    if(start?.protocol!=='site-race/3'||start?.capMs!==10000||start?.page!==run.page||start?.profile!==run.profile)reasons.push('live protocol/profile/cap mismatch');
    if(start?.caps?.firstPageMs!==10000||start?.caps?.repeatMs!==10000||start?.caps?.tapMs!==10000)reasons.push('different step caps');
    if(desktop){if(start?.link!==null||!start?.profileLabel?.includes('no throttling'))reasons.push('desktop throttle mismatch');}
    else if(start?.link?.downMbps!==1.6||start?.link?.rttMs!==150||!start?.profileLabel?.includes('4× CPU slowdown'))reasons.push('mobile throttle mismatch');
    for(const lane of ['a','b','c']){
      const m=run.results?.[lane];
      if(!m){reasons.push(lane+': missing result');continue;}
      if(m.measure!=='v4'||m.capMs!==10000)reasons.push(lane+': method/cap mismatch');
      if(m.status!==200)reasons.push(lane+': HTTP '+m.status);
      if(!(Number.isFinite(m.timing?.lcp)||(m.timing?.lcp===null&&m.capped)))reasons.push(lane+': missing uncensored LCP');
      if(run.phases?.[lane]?.at(-1)!=='done')reasons.push(lane+': no completed phase');
      if(!m.fullPage?.loaded)reasons.push(lane+': warm-up incomplete');
      const viewport=m.lcpDetail?.viewport;
      if(viewport&&(viewport.width!==(desktop?1440:390)||viewport.height!==(desktop?900:844)))reasons.push(lane+': viewport mismatch');
      if(start?.lanes[lane]?.preset!==run.lanes?.[lane])reasons.push(lane+': preset mismatch');
      if(!meta?.events.some(e=>e.type==='result'&&e.lane===lane&&e.partial===null&&e.measure==='v4'&&e.capMs===10000))reasons.push(lane+': final v4 result absent');
    }
    if(reasons.length)invalid.push({file,reasons});
    else valid.push({file,cell,run,metadata:meta.file,reportId:meta.events.find(e=>e.type==='done')?.reportId,start});
  }
  return{valid,invalid,counts:Object.fromEntries(cells.map(cell=>[cell,valid.filter(r=>r.cell===cell).length]))};
}
async function progress(extra={}){
  const a=await audit();
  let initialFailures=[];
  try{initialFailures=await read(path.join(evidence,'failed-attempts.json'));}catch(error){if(error.code!=='ENOENT')throw error;}
  Object.assign(state,{updatedAt:new Date().toISOString(),valid:a.valid.length,counts:a.counts,invalid:a.invalid.length,failedAttempts:failures.length+initialFailures.length,childPid,...extra});
  await atomic(path.join(evidence,'all-progress.json'),state);
  return a;
}
async function archiveInvalid(){
  const a=await audit();
  for(const failure of a.invalid){
    const destination=Date.now()+'-'+failure.file;
    await fs.rename(path.join(dir,failure.file),path.join(evidence,'failed',destination));
    failures.push({...failure,archived:destination});
    log('Excluded '+failure.file+': '+failure.reasons.join('; '));
  }
  await atomic(path.join(evidence,'all-failures.json'),failures);
  return progress();
}
async function downloadReport(id){
  if(!id)return null;
  const target=path.join(evidence,'reports',id+'.ndjson');
  try{await fs.access(target);return target;}catch{}
  for(let attempt=0;attempt<4;attempt++){
    const response=await fetch(api+'/reports/'+encodeURIComponent(id),{signal:AbortSignal.timeout(30000)});
    if(response.ok){await fs.writeFile(target,await response.text());return target;}
    if(response.status!==404&&response.status<500)throw Error('Report '+id+' HTTP '+response.status);
    await sleep(5000);
  }
  throw Error('Saved report unavailable: '+id);
}
async function handoffModel(){
  const a=await audit(), runs=a.valid.filter(r=>r.cell==='model/mobile');
  if(runs.length!==10)return;
  const reports=[];
  for(const r of runs)reports.push({file:r.file,metadata:r.metadata,reportId:r.reportId,apiUrl:api+'/reports/'+r.reportId,path:await downloadReport(r.reportId)});
  const medians={};
  for(const preset of presets){
    const values=runs.map(r=>{const lane=Object.keys(r.run.lanes).find(k=>r.run.lanes[k]===preset);return r.run.results[lane].timing.lcp??10000;}).sort((a,b)=>a-b);
    const censored=runs.filter(r=>{const lane=Object.keys(r.run.lanes).find(k=>r.run.lanes[k]===preset);return r.run.results[lane].timing.lcp===null&&r.run.results[lane].capped;}).length;
    medians[preset]={lcpMs:(values[4]+values[5])/2,censoredRuns:censored,censoredMedian:censored>5};
  }
  await atomic(path.join(evidence,'model-mobile-handoff.json'),{preparedAt:new Date().toISOString(),valid:10,protocol:'site-race/3',measure:'v4',capMs:10000,medians,reports,oldDataset:path.join(evidence,'lib--site-race--results-data.json.txt'),note:'Server NDJSON has origin, marks, timing and full result waterfalls. Its replay at fields are not raw resource arrival samples; use per-navigation waterfall times and censored bounds.'});
  log('MODEL/MOBILE HANDOFF READY: '+path.join(evidence,'model-mobile-handoff.json'));
}
async function executeBatch(page,profile,ordinals){
  const prefix='all-'+page+'-'+profile+'-'+Date.now();
  const staging=path.join(evidence,prefix);
  await fs.mkdir(staging,{recursive:true});
  const rotation=presets.map((_,i)=>presets[(i+ordinals[0]-1)%3]);
  // The original runner itself spaces requests by at least 31 seconds after each result.
  await sleep(31000);
  log('Start '+page+'/'+profile+' ordinals '+ordinals.join(','));
  await progress({phase:'measuring',activeCell:page+'/'+profile,activeOrdinals:ordinals});
  const began=Date.now();
  const promote=async(final=false)=>{
    for(let i=0;i<ordinals.length;i++){
      const from=path.join(staging,String(i+1).padStart(2,'0')+'-'+page+'-'+profile+'.json');
      const to=path.join(dir,String(ordinals[i]).padStart(2,'0')+'-'+page+'-'+profile+'.json');
      try{
        const stat=await fs.stat(from);
        if(!final&&Date.now()-stat.mtimeMs<2000)continue;
        await fs.rename(from,to);
      }catch(error){if(error.code!=='ENOENT')throw error;}
    }
  };
  const code=await new Promise(resolve=>{
    const child=spawn(process.execPath,['--import',path.join(evidence,'capture-metadata.mjs'),'scripts/site-race/run-races.mjs',staging,page+':'+profile+':'+ordinals.length],{stdio:'inherit',env:{...process.env,RACE_API:api+'/race',RACE_A:rotation[0],RACE_B:rotation[1],RACE_C:rotation[2],CAPTURE_DIR:evidence,CAPTURE_PREFIX:prefix}});
    childPid=child.pid;
    const timeout=setTimeout(()=>{log('Transport watchdog: stopping stuck owned runner');child.kill('SIGTERM');},ordinals.length*180000+60000);
    const heartbeat=setInterval(()=>void promote().then(()=>progress()).catch(error=>log('Progress: '+error.message)),15000);
    child.on('exit',code=>{clearInterval(timeout);clearInterval(heartbeat);childPid=null;resolve(code);});
    child.on('error',error=>{clearInterval(timeout);clearInterval(heartbeat);childPid=null;log(error.message);resolve(1);});
  });
  await sleep(Math.max(0,61000-(Date.now()-began)));
  await promote(true);
  await archiveInvalid();
  log('Batch exit '+code+'; valid '+state.valid+'/60');
}
async function aggregate(){
  const a=await audit();
  if(a.invalid.length||a.valid.length!==60||cells.some(cell=>a.counts[cell]!==10))throw Error('Expected exactly 10 valid runs in all 6 cells');
  const resultPath=dir+'-all-results.json';
  execFileSync(process.execPath,['scripts/site-race/build-results.mjs',dir,resultPath],{stdio:'inherit'});
  const fresh=await read(resultPath), old=await read(path.join(evidence,'lib--site-race--results-data.json.txt'));
  if(fresh.capMs!==10000||Object.keys(fresh.cells).length!==6||Object.values(fresh.cells).some(c=>c.races!==10))throw Error('Aggregate count/cap mismatch');
  const dynamicsPath=dir+'-all-loading-dynamics.json';
  execFileSync(process.execPath,['scripts/site-race/build-loading-dynamics.mjs',dir,dynamicsPath],{stdio:'inherit'});
  const dynamics=await read(dynamicsPath), model=fresh.cells['model/mobile'];
  const modelFiles=a.valid.filter(r=>r.cell==='model/mobile').map(r=>r.file).sort();
  if(dynamics.races!==10||dynamics.capMs!==10000||JSON.stringify([...dynamics.sources].sort())!==JSON.stringify(modelFiles))throw Error('Dynamics cohort differs from model/mobile summary');
  for(const lane of ['a','b','c']){
    const expected=model.censored[lane]?.lcp?null:model.lanes[lane].lcp;
    if(dynamics.lanes[lane].lcpMs!==expected)throw Error('Dynamics/summary LCP mismatch in lane '+lane);
  }
  const comparisons=[];
  for(const cell of cells)for(const lane of ['a','b','c']){
    const b=old.cells[cell], n=fresh.cells[cell];
    for(const metric of new Set([...Object.keys(b?.lanes[lane]??{}),...Object.keys(n.lanes[lane]??{})])){
      const before=b?.lanes[lane]?.[metric]??null,after=n.lanes[lane]?.[metric]??null;
      const oldCensored=!!b?.censored[lane]?.[metric],newCensored=!!n.censored[lane]?.[metric];
      comparisons.push({cell,lane,preset:Object.keys(slots).find(p=>slots[p]===lane),metric,before,after,oldCensored,newCensored,changed:before!==after||oldCensored!==newCensored,delta:!oldCensored&&!newCensored&&before!==null&&after!==null?after-before:null});
    }
  }
  const reportIndex=[];
  for(const run of a.valid)reportIndex.push({cell:run.cell,file:run.file,metadata:run.metadata,reportId:run.reportId,path:await downloadReport(run.reportId)});
  let initialFailures=[];
  try{initialFailures=await read(path.join(evidence,'failed-attempts.json'));}catch(error){if(error.code!=='ENOENT')throw error;}
  await atomic(dir+'-all-comparison.json',{createdAt:new Date().toISOString(),valid:60,counts:a.counts,oldMeasuredOn:old.measuredOn,newMeasuredOn:fresh.measuredOn,capMs:10000,protocol:'site-race/3',measure:'v4',resultPath,oldDataset:path.join(evidence,'lib--site-race--results-data.json.txt'),comparisons,reportIndex,failures:[...initialFailures,...failures]});
  const rows=['# Fresh full benchmark','', '60 valid three-lane races; 10 per page/profile cell. Protocol site-race/3, method v4, every cap 10 seconds.','', '| Cell | Original LCP | Optimized Astro LCP | Next.js LCP |','|---|---:|---:|---:|'];
  for(const cell of cells)rows.push('| '+cell+' | '+['a','b','c'].map(lane=>(fresh.cells[cell].censored[lane]?.lcp?'> ':'')+(fresh.cells[cell].lanes[lane].lcp/1000).toFixed(3)+' s').join(' | ')+' |');
  rows.push('', 'All metric comparisons (including load, TBT, transfer/full-page bytes, images, scripts, repeat visits and navigation) and per-run report IDs: '+dir+'-all-comparison.json', '', 'Candidate dataset: '+resultPath, '', 'Application data replacement and deployment remain held for coordination with the main UI work. No Worker or UI files were changed.', '');
  await fs.writeFile(dir+'-all-summary.md',rows.join('\n'));
  await progress({phase:'complete-awaiting-main-coordination',resultPath,dynamicsPath,comparisonPath:dir+'-all-comparison.json',finishedAt:new Date().toISOString()});
  log('ALL 60 COMPLETE. Candidate data and all-metric comparison ready. App data and deployment untouched.');
}
try{
  await atomic(path.join(evidence,'all-runner.pid.json'),{pid:process.pid,startedAt:state.startedAt,waitFor:process.argv.slice(2).map(Number)});
  while(process.argv.slice(2).map(Number).some(alive)){await progress();await sleep(15000);}
  await archiveInvalid();
  // Fill untouched cells first, then rotate incomplete cells between retry rounds.
  // A transient warm-up failure must not monopolize the remaining benchmark queue.
  const schedulingOrder=['model/mobile','home/mobile','model/desktop','home/desktop','catalogue/desktop','catalogue/mobile'];
  const attemptsByCell=Object.fromEntries(cells.map(cell=>[cell,0]));
  let modelHandedOff=false;
  while((await audit()).valid.length<60){
    for(const cell of schedulingOrder){
      const [page,profile]=cell.split('/');
      const a=await audit(), present=new Set(a.valid.filter(r=>r.cell===cell).map(r=>Number(r.file.split('-')[0])));
      const missing=Array.from({length:10},(_,i)=>i+1).filter(i=>!present.has(i));
      if(missing.length){
        if(++attemptsByCell[cell]>30)throw Error('Too many failed attempts in '+cell+'; preserved progress for restart');
        state.attemptsByCell=attemptsByCell;
        await executeBatch(page,profile,missing.length===10?missing:[missing[0]]);
      }
      const current=await progress();
      if(cell==='model/mobile'&&current.counts[cell]===10&&!modelHandedOff){await handoffModel();modelHandedOff=true;}
      if(current.counts[cell]===10)log('Completed '+cell+'; '+current.valid.length+'/60');
    }
  }
  await aggregate();
}catch(error){log('STOPPED: '+error.stack);await progress({phase:'needs-attention',error:error.message});process.exitCode=1;}
