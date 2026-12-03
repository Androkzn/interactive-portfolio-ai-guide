// Durable, release-gated promotion. Only the two site-race JSON files can be committed.
import fs from 'node:fs/promises';
import { createWriteStream } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { spawn, execFileSync } from 'node:child_process';

const evidence=path.dirname(fileURLToPath(import.meta.url));
const raw=path.dirname(evidence);
const root=path.resolve(evidence,'../../../..');
const out=path.join(evidence,'promotion');
const releaseFile=path.join(evidence,'promotion-release.json');
const stateFile=path.join(evidence,'promotion-state.json');
const dataFiles=['lib/site-race/results-data.json','lib/site-race/loading-dynamics-data.json'];
const cells=['home/mobile','catalogue/mobile','model/mobile','home/desktop','catalogue/desktop','model/desktop'];
const presets=['astro','astro-optimized','next'];
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const json=async file=>JSON.parse(await fs.readFile(file,'utf8'));
const hash=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const atomic=async(file,value)=>{await fs.writeFile(file+'.tmp',JSON.stringify(value,null,2)+'\n');await fs.rename(file+'.tmp',file);};
const git=(args,cwd=root)=>execFileSync('git',args,{cwd,encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
const log=message=>console.log(new Date().toISOString()+' '+message);
const state={pid:process.pid,startedAt:new Date().toISOString(),phase:'waiting-for-measurements-and-release',checks:[]};
let worktree,rollbackDirectory,gateKey,release,lockOwned=false;
await fs.mkdir(out,{recursive:true});
async function save(phase,extra={}){
  Object.assign(state,{phase,updatedAt:new Date().toISOString(),...extra});
  await atomic(stateFile,state);
  log(phase);
}
async function command(name,program,args,cwd=root,timeoutMs=20*60*1000){
  const file=path.join(out,name+'.log');
  await save(name,{activeLog:file});
  const stream=createWriteStream(file,{flags:'a'});
  const started=Date.now();
  const code=await new Promise((resolve,reject)=>{
    const child=spawn(program,args,{cwd,env:process.env,stdio:['ignore','pipe','pipe']});
    child.stdout.pipe(stream,{end:false});child.stderr.pipe(stream,{end:false});
    const timer=setTimeout(()=>child.kill('SIGTERM'),timeoutMs);
    child.on('error',error=>{clearTimeout(timer);reject(error);});
    child.on('exit',code=>{clearTimeout(timer);resolve(code);});
  });
  await new Promise(resolve=>stream.end(resolve));
  state.checks.push({name,exitCode:code,elapsedMs:Date.now()-started,log:file});
  await atomic(stateFile,state);
  if(code!==0)throw Error(name+' failed with exit '+code+'; '+file);
  return fs.readFile(file,'utf8');
}
function releaseKey(value){return JSON.stringify([value.verifiedSourceSha,value.verifiedDeploymentUrl,value.releasedAt]);}
function validRelease(value){
  return value.released===true&&value.initialDeploymentVerified===true
    &&/^[a-f0-9]{40}$/.test(value.verifiedSourceSha??'')
    &&/^https:\/\/[a-z0-9-]+\.interactive-portfolio-ai-guide\.pages\.dev\/?$/.test(value.verifiedDeploymentUrl??'')
    &&value.project==='interactive-portfolio-ai-guide'&&value.branch==='main'
    &&value.alias==='https://interactive-portfolio-ai-guide.pages.dev'&&!!value.releasedAt;
}
async function assertRelease(){
  const current=await json(releaseFile);
  if(!validRelease(current)||releaseKey(current)!==gateKey)throw Error('Main changed or revoked the release gate; no further publication actions taken');
}
async function validateRaw(){
  const files=(await fs.readdir(raw)).filter(f=>/^\d+-(home|catalogue|model)-(mobile|desktop)\.json$/.test(f)).sort();
  if(files.length!==60)throw Error('Expected exactly 60 root-level race files');
  const metadata=await Promise.all((await fs.readdir(evidence)).filter(f=>f.endsWith('-metadata.json')).map(async f=>({file:f,...await json(path.join(evidence,f))})));
  const counts=Object.fromEntries(cells.map(c=>[c,0])), dates={}, reports=[];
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
  await atomic(path.join(out,'cohort-validation.json'),proof);
  return proof;
}
function assertCohort(summary,dynamics,proof){
  if(summary.capMs!==10000||Object.keys(summary.cells).length!==6||cells.some(c=>summary.cells[c]?.races!==10))throw Error('Summary count/cap mismatch');
  if(dynamics.races!==10||dynamics.capMs!==10000||dynamics.page!=='model'||dynamics.profile!=='mobile')throw Error('Dynamics count/profile/cap mismatch');
  const expected=proof.files.filter(f=>f.endsWith('-model-mobile.json')).sort();
  if(JSON.stringify([...dynamics.sources].sort())!==JSON.stringify(expected))throw Error('Different dynamics cohort');
  for(const lane of ['a','b','c']){
    const value=summary.cells['model/mobile'].censored[lane]?.lcp?null:summary.cells['model/mobile'].lanes[lane].lcp;
    if(dynamics.lanes[lane].lcpMs!==value)throw Error('Dynamics and summary LCP differ for '+lane);
  }
}
async function trackedSnapshot(){
  const names=git(['diff','--name-only','HEAD','--']).split('\n').filter(Boolean).filter(f=>!dataFiles.includes(f));
  return Object.fromEntries(await Promise.all(names.map(async file=>[file,hash(await fs.readFile(path.join(root,file)).catch(()=>Buffer.from('deleted')))])));
}
async function verifySite(base,directory,strictData=false){
  const checked=[];
  const pageSpecs=[['/','index.html','id="performance-lab"'],['/lab/site-race/','lab/site-race/index.html','id="race-results"']];
  const assetPaths=new Set();
  for(const [route,file,marker]of pageSpecs){
    const expected=await fs.readFile(path.join(directory,file),'utf8');
    const response=await fetch(base+route+'?benchmark_refresh='+Date.now(),{signal:AbortSignal.timeout(30000)});
    if(!response.ok)throw Error(base+route+' HTTP '+response.status);
    const actual=await response.text();
    if(!actual.includes(marker))throw Error('Missing live marker '+marker);
    const scripts=[...expected.matchAll(/(?:src|href)="(\/_next\/static\/[^"]+\.(?:js|css)(?:\?[^"]*)?)"/g)].map(m=>m[1].replaceAll('&amp;','&'));
    if(!scripts.length)throw Error('No exported bundle markers');
    for(const script of scripts){if(!actual.includes(script.replaceAll('&','&amp;'))&&!actual.includes(script))throw Error('Live HTML references an older build: '+script);assetPaths.add(script.split('?')[0]);}
    checked.push({url:base+route,status:response.status,marker,bundleMarkers:scripts.length});
  }
  // Verify all six data cells through exact deployed bundle bytes, not just rounded hero text.
  const chunks=path.join(directory,'_next/static/chunks');
  let dataBundles=0;
  for(const name of await fs.readdir(chunks)){
    if(!name.endsWith('.js'))continue;
    const body=await fs.readFile(path.join(chunks,name),'utf8');
    if(cells.every(cell=>body.includes(cell))&&body.includes('censored')){
      assetPaths.add('/_next/static/chunks/'+name);dataBundles++;
    }
  }
  if(strictData&&!dataBundles)throw Error('Could not identify compiled six-cell data bundle');
  for(const asset of assetPaths){
    const response=await fetch(base+asset,{signal:AbortSignal.timeout(30000)});
    if(!response.ok)throw Error('Asset HTTP '+response.status+': '+asset);
    const actual=Buffer.from(await response.arrayBuffer()),expected=await fs.readFile(path.join(directory,asset.slice(1)));
    if(hash(actual)!==hash(expected))throw Error('Live asset differs from verified export: '+asset);
    checked.push({url:base+asset,status:response.status,sha256:hash(actual)});
  }
  return{base,checkedAt:new Date().toISOString(),checked,dataBundles};
}
async function verifyWithRetry(base,directory,strictData){
  let last;
  for(let i=0;i<6;i++){
    try{return await verifySite(base,directory,strictData);}catch(error){last=error;log('HTTP verification retry '+(i+1)+': '+error.message);if(i<5)await sleep(15000);}
  }
  throw last;
}
async function deploy(directory,sha,name,message){
  const text=await command(name,'npx',['--no-install','wrangler','pages','deploy',directory,'--project-name',release.project,'--branch','main','--commit-hash',sha,'--commit-message',message],worktree,10*60*1000);
  const urls=[...text.matchAll(/https:\/\/[a-z0-9-]+\.interactive-portfolio-ai-guide\.pages\.dev/g)].map(m=>m[0]);
  if(!urls.length)throw Error('Wrangler returned no deployment URL; inspect '+name+'.log');
  return urls.at(-1);
}

try{
  const previous=await json(stateFile).catch(()=>null);
  if(previous?.phase==='complete'){log('Already completed; refusing duplicate promotion');process.exit(0);}
  const lock=path.join(evidence,'promotion.lock');
  try{
    const fd=await fs.open(lock,'wx');await fd.writeFile(JSON.stringify({pid:process.pid}));await fd.close();lockOwned=true;
  }catch(error){
    if(error.code!=='EEXIST')throw error;
    const existing=await json(lock);
    let active=false;
    try{active=execFileSync('ps',['-p',String(existing.pid),'-o','command='],{encoding:'utf8'}).includes('promote-full-refresh.mjs');}catch{}
    if(active){log('Promotion already running at PID '+existing.pid);process.exit(0);}
    await fs.unlink(lock);
    const fd=await fs.open(lock,'wx');await fd.writeFile(JSON.stringify({pid:process.pid}));await fd.close();lockOwned=true;
  }
  await save('waiting-for-measurements-and-release');
  for(;;){
    const benchmark=await json(path.join(evidence,'all-progress.json'));
    const control=await json(releaseFile);
    Object.assign(state,{benchmarkValid:benchmark.valid,benchmarkPhase:benchmark.phase,releaseGranted:validRelease(control),heartbeatAt:new Date().toISOString()});
    await atomic(stateFile,state);
    if(benchmark.phase==='needs-attention')throw Error('Benchmark needs attention: '+benchmark.error);
    if(benchmark.phase==='complete-awaiting-main-coordination'&&benchmark.valid===60&&validRelease(control)){release=control;gateKey=releaseKey(control);break;}
    await sleep(15000);
  }
  await save('validating-complete-cohort');
  const proof=await validateRaw();
  const baseSha=git(['rev-parse','refs/heads/main']);
  git(['merge-base','--is-ancestor',release.verifiedSourceSha,baseSha]);
  if(git(['symbolic-ref','--short','HEAD'])!=='main')throw Error('Main workspace changed branches; coordinate before promotion');
  await assertRelease();
  rollbackDirectory=path.join(out,'rollback-export');
  await fs.access(path.join(release.verifiedExportDirectory,'index.html'));
  await fs.rm(rollbackDirectory,{recursive:true,force:true});
  await fs.cp(release.verifiedExportDirectory,rollbackDirectory,{recursive:true});
  const rollbackProof=await verifyWithRetry(release.verifiedDeploymentUrl.replace(/\/$/,''),rollbackDirectory,false);
  await atomic(path.join(out,'rollback-verification.json'),rollbackProof);
  const branch='codex/benchmark-refresh-'+Date.now();
  worktree=await fs.mkdtemp(path.join(os.tmpdir(),'portfolio-benchmark-release-'));
  await command('create-isolated-worktree','git',['worktree','add','-b',branch,worktree,baseSha]);
  await save('isolated-worktree-ready',{baseSha,worktree,branch,release,counts:proof.counts});
  // Regenerate both deliverables using the latest committed main's builders.
  await command('aggregate-summary',process.execPath,['scripts/site-race/build-results.mjs',raw,dataFiles[0]],worktree);
  await command('regenerate-dynamics',process.execPath,['scripts/site-race/build-loading-dynamics.mjs',raw,dataFiles[1]],worktree);
  const summary=await json(path.join(worktree,dataFiles[0])),dynamics=await json(path.join(worktree,dataFiles[1]));
  assertCohort(summary,dynamics,proof);
  for(const cell of cells)summary.cells[cell].measuredOn=proof.dates[cell];
  summary.measuredOn=Object.values(proof.dates).sort().at(-1);
  dynamics.measuredOn=proof.dates['model/mobile'];
  await atomic(path.join(worktree,dataFiles[0]),summary);
  await atomic(path.join(worktree,dataFiles[1]),dynamics);
  await atomic(path.join(out,'final-results-data.json'),summary);
  await atomic(path.join(out,'final-loading-dynamics-data.json'),dynamics);
  await command('install-dependencies','npm',['ci','--no-audit','--no-fund'],worktree);
  await command('generate-next-types','npx',['--no-install','next','typegen'],worktree);
  await command('typecheck','npm',['run','typecheck'],worktree);
  await command('tests','npm',['test'],worktree);
  await command('build','npm',['run','build'],worktree);
  await command('static-export','npm',['run','test:static-export'],worktree);
  const changes=git(['diff','--name-only','HEAD'],worktree).split('\n').filter(Boolean);
  if(changes.some(file=>!dataFiles.includes(file)))throw Error('Unexpected tracked build changes: '+changes.join(', '));
  const untracked=git(['ls-files','--others','--exclude-standard'],worktree);
  if(untracked)throw Error('Unexpected untracked files in isolated build: '+untracked);
  await assertRelease();
  if(git(['rev-parse','refs/heads/main'])!==baseSha)throw Error('Main advanced during validation; rebuild on latest main before publishing');
  if(git(['diff','HEAD','--name-only','--',...dataFiles]))throw Error('Data files have concurrent edits in the main workspace');
  let commitSha=baseSha;
  if(changes.length){
    await command('stage-only-data','git',['add','--',...dataFiles],worktree);
    await command('commit-only-data','git',['commit','-m','chore: refresh all performance benchmarks from 60 live races'],worktree);
    commitSha=git(['rev-parse','HEAD'],worktree);
    const committed=git(['diff-tree','--no-commit-id','--name-only','-r',commitSha],worktree).split('\n').filter(Boolean);
    if(committed.some(file=>!dataFiles.includes(file)))throw Error('Commit includes a file outside the two authorized data files');
  }
  await save('validated-data-commit',{commitSha,changedDataFiles:changes});
  const beforeWip=await trackedSnapshot();
  await assertRelease();
  if(git(['symbolic-ref','--short','HEAD'])!=='main'||git(['rev-parse','HEAD'])!==baseSha)throw Error('Main workspace changed branch or HEAD before fast-forward');
  await command('fast-forward-main','git',['merge','--ff-only',commitSha]);
  const afterWip=await trackedSnapshot();
  if(JSON.stringify(beforeWip)!==JSON.stringify(afterWip))throw Error('Unrelated WIP changed during merge; inspect before deployment');
  if(git(['rev-parse','refs/heads/main'])!==commitSha)throw Error('Main advanced before deployment');
  await assertRelease();
  const deploymentUrl=await deploy(path.join(worktree,'out'),commitSha,'deploy','Refresh 60 live benchmark races');
  await save('deployed-awaiting-http-verification',{deploymentUrl,alias:release.alias});
  try{
    const immutable=await verifyWithRetry(deploymentUrl,path.join(worktree,'out'),true);
    const alias=await verifyWithRetry(release.alias,path.join(worktree,'out'),true);
    await atomic(path.join(out,'live-verification.json'),{immutable,alias,counts:proof.counts,commitSha,sourceDataHashes:Object.fromEntries(await Promise.all(dataFiles.map(async file=>[file,hash(await fs.readFile(path.join(worktree,file)))])))});
  }catch(error){
    const rollbackUrl=await deploy(rollbackDirectory,release.verifiedSourceSha,'rollback','Restore last verified UI deployment after benchmark smoke-check failure');
    await verifyWithRetry(release.alias,rollbackDirectory,false);
    await save('rolled-back',{verificationError:error.message,rollbackUrl});
    throw Error('New deployment failed verification and was rolled back: '+error.message);
  }
  await save('complete',{completedAt:new Date().toISOString(),valid:60,counts:proof.counts,commitSha,deploymentUrl,alias:release.alias,comparisonPath:raw+'-all-comparison.json'});
  await fs.writeFile(path.join(out,'handoff.md'),'# Full benchmark published\n\n60 valid three-lane races; 10 per cell.\n\nCommit: '+commitSha+'\n\nDeployment: '+deploymentUrl+'\n\nProduction: '+release.alias+'\n\nAll tests, typecheck, static build and static verification passed. Live HTML bundle markers and compiled six-cell data bundle hashes match the isolated export. Unrelated technical-challenge WIP was preserved.\n\nFull metric comparison: '+raw+'-all-comparison.json\n');
}catch(error){
  await save(state.phase==='rolled-back'?'rolled-back':'needs-attention',{error:error.stack});
  process.exitCode=1;
}finally{
  if(lockOwned)await fs.unlink(path.join(evidence,'promotion.lock')).catch(()=>{});
}
