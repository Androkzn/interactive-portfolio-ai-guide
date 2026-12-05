// Switch only between batches; never terminate an active race.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn, execFileSync } from 'node:child_process';
const evidence=path.dirname(fileURLToPath(import.meta.url));
const root=path.resolve(evidence,'../../../..');
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
for(;;){
  const s=JSON.parse(await fs.readFile(path.join(evidence,'all-progress.json'),'utf8'));
  if(s.pid!==53561||s.phase==='complete-awaiting-main-coordination'||s.phase==='needs-attention')break;
  if(s.childPid){await sleep(2000);continue;}
  const command=execFileSync('ps',['-p',String(s.pid),'-o','command='],{encoding:'utf8'});
  if(!command.includes('refresh-all.mjs'))throw Error('Collector PID no longer identifies its process');
  const listing=execFileSync('ps',['-Ao','pid,ppid,command'],{encoding:'utf8'});
  const activeChild=listing.split('\n').some(line=>new RegExp('^\\s*\\d+\\s+'+s.pid+'\\s').test(line)&&line.includes('run-races.mjs'));
  if(activeChild){await sleep(2000);continue;}
  process.kill(s.pid,'SIGTERM');
  await sleep(300);
  const logfile=await fs.open(path.join(evidence,'all-runner.log'),'a');
  const child=spawn(process.execPath,[path.join(evidence,'refresh-all.mjs')],{cwd:root,detached:true,stdio:['ignore',logfile.fd,logfile.fd]});
  child.unref();await logfile.close();
  await fs.writeFile(path.join(evidence,'fair-queue-handoff.json'),JSON.stringify({switchedAt:new Date().toISOString(),previousPid:s.pid,pid:child.pid,validPreserved:s.valid,note:'Previous batch finished; no active race was interrupted. Protocol, caps, profiles, rotation and acceptance checks unchanged.'},null,2)+'\n');
  console.log('Fair queue collector PID '+child.pid+'; '+s.valid+'/60 retained');
  break;
}
