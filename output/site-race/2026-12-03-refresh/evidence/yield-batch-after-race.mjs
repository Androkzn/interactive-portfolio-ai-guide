// Yield a batch only in run-races.mjs's documented 31-second post-result sleep.
// A completed raw result plus completed SSE metadata proves no measured request is interrupted.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
const evidence=path.dirname(fileURLToPath(import.meta.url)),raw=path.dirname(evidence);
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const expectedController=53561,expectedChild=85588;
for(;;){
  const state=JSON.parse(await fs.readFile(path.join(evidence,'all-progress.json'),'utf8'));
  if(state.pid!==expectedController||state.childPid!==expectedChild)break;
  const command=execFileSync('ps',['-p',String(expectedChild),'-o','command='],{encoding:'utf8'});
  if(!command.includes('run-races.mjs')||!command.includes('catalogue:mobile:10'))throw Error('Unexpected batch process');
  const match=command.match(/(\S*\/evidence\/all-catalogue-mobile-\d+)\s+catalogue:mobile:10/);
  if(!match)throw Error('Cannot identify owned batch staging path');
  const candidates=[];
  for(const folder of [raw,match[1]]){
    for(const file of (await fs.readdir(folder)).filter(f=>/^\d+-catalogue-mobile\.json$/.test(f))){
      const full=path.join(folder,file),stat=await fs.stat(full);
      if(Date.now()-stat.mtimeMs<10000)candidates.push({full,stat});
    }
  }
  for(const {full,stat} of candidates){
    let run;try{run=JSON.parse(await fs.readFile(full,'utf8'));}catch{continue;}
    if(!(run.elapsedMs>0))continue;
    const metaFiles=(await fs.readdir(evidence)).filter(f=>f.startsWith(path.basename(match[1]))&&f.endsWith('-metadata.json'));
    for(const name of metaFiles){
      const meta=JSON.parse(await fs.readFile(path.join(evidence,name),'utf8'));
      if(!meta.ended||Math.abs(Date.parse(meta.ended)-stat.mtimeMs)>1000||!meta.events.some(e=>e.type==='done'&&e.elapsedMs===run.elapsedMs))continue;
      // Recheck the age immediately before signalling: the next request cannot start until 31 s.
      if(Date.now()-stat.mtimeMs>=10000)continue;
      process.kill(expectedChild,'SIGTERM');
      await fs.writeFile(path.join(evidence,'batch-yield-proof.json'),JSON.stringify({at:new Date().toISOString(),pid:expectedChild,rawFile:full,metadata:name,resultWrittenAt:new Date(stat.mtimeMs).toISOString(),reason:'Completed race; yielded only during the existing 31-second inter-race pause. Parent retains results and fair-queue handoff waits for child exit.'},null,2)+'\n');
      console.log('Yielded completed batch between races; proof saved.');
      process.exit(0);
    }
  }
  await pause(1000);
}
