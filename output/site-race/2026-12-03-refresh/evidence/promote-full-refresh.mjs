// Durable, release-gated promotion. Only the two site-race JSON files can be committed.
import fs from 'node:fs/promises';
import { createWriteStream } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { spawn, execFileSync } from 'node:child_process';
import { scope, verifyFreshNumbers, syncVerifiedLocalExport } from './promotion-coverage.mjs';
import { validateCompletedCohorts, preparePartialCohort } from './partial-cohort.mjs';

const evidence=path.dirname(fileURLToPath(import.meta.url));
const raw=path.dirname(evidence);
const root=path.resolve(evidence,'../../../..');
const out=process.env.PROMOTION_OUTPUT??path.join(evidence,'promotion');
const releaseFile=path.join(evidence,'promotion-release.json');
const stateFile=path.join(evidence,'promotion-state.json');
const dataFiles=['lib/site-race/results-data.json','lib/site-race/loading-dynamics-data.json'];
const cells=['home/mobile','catalogue/mobile','model/mobile','home/desktop','catalogue/desktop','model/desktop'];
const selectedCells=process.env.INCREMENTAL_CELLS?JSON.parse(process.env.INCREMENTAL_CELLS):cells;
if(!selectedCells.length||selectedCells.some(c=>!cells.includes(c))||!selectedCells.includes('model/mobile'))throw Error('Invalid promotion cohort selection');
const isFinal=selectedCells.length===6;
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
  const proof=await validateCompletedCohorts(raw,evidence,selectedCells);
  await atomic(path.join(out,'cohort-validation.json'),proof);
  return proof;
}
function assertCohort(summary,dynamics,proof){
  if(summary.capMs!==10000||Object.keys(summary.cells).length!==6||selectedCells.some(c=>summary.cells[c]?.races!==10))throw Error('Summary count/cap mismatch');
  if(dynamics.races!==10||dynamics.capMs!==10000||dynamics.page!=='model'||dynamics.profile!=='mobile')throw Error('Dynamics count/profile/cap mismatch');
  const expected=proof.files.filter(f=>f.endsWith('-model-mobile.json')).sort();
  if(JSON.stringify([...dynamics.sources].sort())!==JSON.stringify(expected))throw Error('Different dynamics cohort');
  for(const lane of ['a','b','c']){
    const value=summary.cells['model/mobile'].censored[lane]?.lcp?null:summary.cells['model/mobile'].lanes[lane].lcp;
    if(dynamics.lanes[lane].lcpMs!==value)throw Error('Dynamics and summary LCP differ for '+lane);
  }
}
async function trackedSnapshot(){
  // Runtime evidence is now tracked by another workflow and changes continuously.
  // The reviewed commit may touch only dataFiles, so Git preserves output/ during
  // the fast-forward; don't compare our own heartbeat/log writes as application WIP.
  const names=git(['diff','--name-only','HEAD','--']).split('\n').filter(Boolean).filter(f=>!dataFiles.includes(f)&&!f.startsWith('output/'));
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
  await atomic(path.join(evidence,'promotion-scope.json'),scope);
  for(;;){
    const benchmark=await json(path.join(evidence,'all-progress.json'));
    const control=await json(releaseFile);
    Object.assign(state,{benchmarkValid:benchmark.valid,benchmarkPhase:benchmark.phase,releaseGranted:validRelease(control),heartbeatAt:new Date().toISOString()});
    await atomic(stateFile,state);
    if(benchmark.phase==='needs-attention')throw Error('Benchmark needs attention: '+benchmark.error);
    if(selectedCells.every(cell=>benchmark.counts?.[cell]===10)&&(!isFinal||benchmark.phase==='complete-awaiting-main-coordination')&&validRelease(control)){release=control;gateKey=releaseKey(control);break;}
    await sleep(15000);
  }
  await save('validating-complete-cohort');
  const proof=await validateRaw();
  const baseSha=git(['rev-parse','refs/heads/main']);
  git(['merge-base','--is-ancestor',release.verifiedSourceSha,baseSha]);
  git(['merge-base','--is-ancestor','4c8ed0e8b973ebcd632232a694e93f1080ad8f42',baseSha]);
  if(git(['symbolic-ref','--short','HEAD'])!=='main')throw Error('Main workspace changed branches; coordinate before promotion');
  await assertRelease();
  rollbackDirectory=path.join(out,'rollback-export-'+Date.now());
  await fs.access(path.join(release.verifiedExportDirectory,'index.html'));
  await fs.cp(release.verifiedExportDirectory,rollbackDirectory,{recursive:true});
  const rollbackProof=await verifyWithRetry(release.verifiedDeploymentUrl.replace(/\/$/,''),rollbackDirectory,false);
  await atomic(path.join(out,'rollback-verification.json'),rollbackProof);
  const branch='codex/benchmark-refresh-'+Date.now();
  worktree=await fs.mkdtemp(path.join(os.tmpdir(),'portfolio-benchmark-release-'));
  await command('create-isolated-worktree','git',['worktree','add','-b',branch,worktree,baseSha]);
  await save('isolated-worktree-ready',{baseSha,worktree,branch,release,counts:proof.counts});
  // Regenerate both deliverables using the latest committed main's builders.
  const prepared=await preparePartialCohort({root,raw,evidence,selectedCells,baseSha,directory:path.join(out,'preparation')});
  const summary=prepared.merged;
  await atomic(path.join(worktree,dataFiles[0]),summary);
  // The model animation always uses its exact completed ten-run model cohort.
  await command('regenerate-dynamics',process.execPath,['scripts/site-race/build-loading-dynamics.mjs',prepared.cohort,dataFiles[1]],worktree);
  const dynamics=await json(path.join(worktree,dataFiles[1]));
  assertCohort(summary,dynamics,proof);
  for(const cell of selectedCells)summary.cells[cell].measuredOn=proof.dates[cell];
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
  await save('checking-all-current-numbers');
  await atomic(path.join(out,'all-current-numbers-verification.json'),await verifyFreshNumbers(worktree,summary));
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
    await command('commit-only-data','git',['commit','-m',isFinal?'chore: complete all 60 fresh performance benchmark races':'chore: publish completed performance benchmark cohorts'],worktree);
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
  const deploymentUrl=await deploy(path.join(worktree,'out'),commitSha,'deploy',isFinal?'Refresh all 60 live benchmark races':'Refresh completed ten-run benchmark cohorts');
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
  await save('syncing-verified-local-export');
  if(git(['rev-parse','refs/heads/main'])!==commitSha)throw Error('Main advanced after deployment; coordinate local export synchronization');
  if(git(['ls-files','out']))throw Error('Local out contains tracked files; coordinate before replacing build output');
  const localSync=await syncVerifiedLocalExport(path.join(worktree,'out'),path.join(root,'out'));
  await atomic(path.join(out,'local-export-sync.json'),localSync);
  const localHttp=await verifyWithRetry('http://localhost:3000',path.join(worktree,'out'),true);
  await atomic(path.join(out,'localhost-verification.json'),localHttp);
  await save(isFinal?'complete':'published-incremental',{completedAt:new Date().toISOString(),valid:selectedCells.length*10,selectedCells,changedCells:prepared.changedCells,counts:proof.counts,commitSha,deploymentUrl,alias:release.alias,comparisonPath:raw+'-all-comparison.json'});
  await fs.writeFile(path.join(out,'handoff.md'),'# Benchmark cohorts published\n\n'+selectedCells.length*10+' valid three-lane races; 10 per completed cell. Remaining published cells preserved.\n\nCommit: '+commitSha+'\n\nDeployment: '+deploymentUrl+'\n\nProduction: '+release.alias+'\n\nAll tests, typecheck, static build and static verification passed. All current metrics, dates, hero LCP/percentage and story JavaScript figures verified against fresh cohorts; historical figures preserved. Live HTML bundle markers and compiled six-cell data bundle hashes match the isolated export. Unrelated WIP was preserved. Local out synchronized from the verified release assets first, HTML last, and localhost:3000 verified.\n\nFull metric comparison: '+raw+'-all-comparison.json\n');
}catch(error){
  await save(state.phase==='rolled-back'?'rolled-back':'needs-attention',{error:error.stack});
  process.exitCode=1;
}finally{
  if(lockOwned)await fs.unlink(path.join(evidence,'promotion.lock')).catch(()=>{});
}
