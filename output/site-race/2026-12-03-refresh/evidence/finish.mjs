// Wait for the original batch, replace failed races, then aggregate outside app data.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn, execFileSync } from 'node:child_process';
const evidence=path.dirname(fileURLToPath(import.meta.url)), dir=path.dirname(evidence);
const initialPid=Number(process.argv[2]);
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const log=message=>console.log(`${new Date().toISOString()} ${message}`);
const alive=pid=>{try{process.kill(pid,0);return true;}catch{return false;}};
const analyze=()=>JSON.parse(execFileSync(process.execPath,[path.join(evidence,'analyze.mjs'),'--partial'],{encoding:'utf8'}));
log(`Waiting for initial batch PID ${initialPid}`);
while(alive(initialPid)) await sleep(5000);
const failed=[];
await fs.mkdir(path.join(evidence,'failed'),{recursive:true});
const archiveInvalid=async()=>{
  const status=analyze();
  for(const failure of status.invalid){
    const archived=`${String(failed.length+1).padStart(2,'0')}-${failure.file}`;
    await fs.rename(path.join(dir,failure.file),path.join(evidence,'failed',archived));
    failed.push({...failure,archived});
    log(`Excluded ${failure.file}: ${failure.reasons.join('; ')}`);
  }
  await fs.writeFile(path.join(evidence,'failed-attempts.json'),JSON.stringify(failed,null,2)+'\n');
  return status;
};
await archiveInvalid();
const presets=['astro','astro-optimized','next'];
let retries=0;
for(let ordinal=1;ordinal<=10;ordinal++){
  const target=`${String(ordinal).padStart(2,'0')}-model-mobile.json`;
  while(!(await fs.readdir(dir)).includes(target)){
    if(++retries>20) throw Error('20 replacement attempts exhausted; inspect endpoint availability before continuing');
    // Conservative cooldown, in addition to the unchanged runner's 31-second pause.
    await sleep(31000);
    const prefix=`retry-${String(retries).padStart(2,'0')}`;
    const retryDir=path.join(evidence,prefix);
    await fs.mkdir(retryDir,{recursive:true});
    const rotation=presets.map((_,index)=>presets[(index+ordinal-1)%3]);
    log(`${prefix}: replace ${target}, order ${rotation.join(', ')}`);
    const began=Date.now();
    const exitCode=await new Promise(resolve=>{
      const child=spawn(process.execPath,['--import',path.join(evidence,'capture-metadata.mjs'),'scripts/site-race/run-races.mjs',retryDir,'model:mobile:1'],{
        stdio:'inherit',env:{...process.env,RACE_API:'https://site-race-api.a-tekhtelev.workers.dev/race',RACE_A:rotation[0],RACE_B:rotation[1],RACE_C:rotation[2],CAPTURE_DIR:evidence,CAPTURE_PREFIX:prefix}
      });
      child.on('exit',resolve);child.on('error',error=>{log(String(error));resolve(1);});
    });
    // A transport exception can bypass the runner's own pause.
    await sleep(Math.max(0,61000-(Date.now()-began)));
    const candidate=path.join(retryDir,'01-model-mobile.json');
    try{await fs.rename(candidate,path.join(dir,target));}catch(error){if(error.code!=='ENOENT')throw error;log(`${prefix}: exited ${exitCode} without a report`);continue;}
    await archiveInvalid();
    log(`Valid completed: ${analyze().valid}/10`);
  }
}
execFileSync(process.execPath,[path.join(evidence,'analyze.mjs')],{stdio:'inherit'});
log('Complete: ten valid races aggregated; app data untouched');
