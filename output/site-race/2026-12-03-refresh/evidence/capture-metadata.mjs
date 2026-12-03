// Observe the existing runner's SSE without modifying its requests or results.
import { readFile, writeFile } from 'node:fs/promises';
import { createWriteStream } from 'node:fs';
import { once } from 'node:events';
import path from 'node:path';
const nativeFetch = globalThis.fetch;
let attempt = 0;
globalThis.fetch = async (...args) => {
  const url = new URL(String(args[0]));
  let cooldownMs = 0;
  if(url.pathname === '/race' && process.env.CAPTURE_DIR) {
    try {
      const policy = JSON.parse(await readFile(path.join(process.env.CAPTURE_DIR, 'request-cooldown.json'), 'utf8'));
      if(policy.page === url.searchParams.get('page') && policy.profile === url.searchParams.get('profile')
        && Date.now() < Date.parse(policy.expiresAt)) cooldownMs = Math.min(60_000, Math.max(0, Number(policy.extraDelayMs) || 0));
    } catch(error) { if(error.code !== 'ENOENT') throw error; }
    if(cooldownMs) {
      console.log('External retry cooldown: ' + cooldownMs/1000 + ' s before request; measurement protocol unchanged');
      await new Promise(resolve => setTimeout(resolve, cooldownMs));
    }
  }
  const began = new Date().toISOString();
  const response = await nativeFetch(args[0], { ...args[1], signal: args[1]?.signal ?? AbortSignal.timeout(180_000) });
  if (url.pathname === '/race') {
    const id = `${process.env.CAPTURE_PREFIX ?? 'initial'}-${String(++attempt).padStart(2, '0')}`;
    const record = { began, url: url.href, status: response.status, cooldownMs, events: [] };
    const observe = async () => {
      let stream;
      try {
        const copy = response.clone();
        if (!response.ok) record.response = await copy.text();
        else {
          if(process.env.CAPTURE_FULL_SSE === '1') {
            record.streamPath = path.join(process.env.CAPTURE_DIR, `${id}-events.ndjson`);
            stream = createWriteStream(record.streamPath);
            stream.write(JSON.stringify({at:0,event:{type:'recording',recordedAt:began,timing:'client receive time from request start; use origin/timeOrigin and event.t for browser timing'}})+'\n');
          }
          const reader = copy.body.getReader();
          const decoder = new TextDecoder();
          let buffer = '';
          for (;;) {
            const { value, done } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            let separator;
            while ((separator = buffer.indexOf('\n\n')) !== -1) {
              const chunk = buffer.slice(0, separator);
              buffer = buffer.slice(separator + 2);
              const data = chunk.split('\n').find(line => line.startsWith('data: '));
              if (!data) continue;
              const event = JSON.parse(data.slice(6));
              if (stream && !stream.write(JSON.stringify({at:Date.now()-Date.parse(began),event})+'\n')) await once(stream,'drain');
              if (event.type === 'result') {
                record.events.push({ type: event.type, lane: event.lane, partial: event.partial ?? null, measure: event.metrics.measure, capMs: event.metrics.capMs });
              } else if (['start', 'warmup', 'phase', 'done', 'error'].includes(event.type)) record.events.push(event);
            }
          }
        }
        if(stream) { stream.end(); await once(stream,'finish'); }
      } catch (error) { record.captureError = String(error); stream?.destroy(); }
      record.ended = new Date().toISOString();
      await writeFile(path.join(process.env.CAPTURE_DIR, `${id}-metadata.json`), JSON.stringify(record, null, 2) + '\n');
    };
    awaitableCaptures.add(observe().finally(() => awaitableCaptures.delete(job)));
    const job = [...awaitableCaptures].at(-1);
  }
  return response;
};
const awaitableCaptures = new Set();
process.on('beforeExit', async () => { if (awaitableCaptures.size) await Promise.allSettled([...awaitableCaptures]); });
