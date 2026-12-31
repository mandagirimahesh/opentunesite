import {production,preview,storage,increment} from '../lib/activity.mjs';
// Optional counts only. Never log a raw request, referrer or identifier.
const pages = new Set(['/', '/tools/', '/tools/player/', '/tools/calculators/',
  '/music-data-calculator/', '/player-guide/', '/addons/', '/guides/',
  '/guides/local-audio/', '/guides/audio-quality/', '/guides/android/',
  '/guides/playlist-transfer/', '/guides/equalizer/', '/guides/audio-formats/', '/guides/loop-practice/',
  ...['hi','es','pt-br','id'].map(lang => '/tools/' + lang + '/')]);
for (const prefix of ['', 'hi/', 'es/', 'pt-br/', 'id/']) {
  for (const slug of ['merge','gain','pitch','tempo','ringtone','silence'])
    pages.add('/tools/'+prefix+slug+'/');
}
const events = new Set(['view','download','streaming','local','play','convert','calculate','share']);
export default async function metrics(request) {
  const origin=new URL(request.url).origin;
  if (request.method !== 'POST' || ![production,preview].includes(origin) || request.headers.get('origin') !== origin ||
      request.headers.get('sec-gpc') === '1' || request.headers.get('dnt') === '1')
    return new Response(null, {status:403});
  const body = await request.text();
  if (body.length > 128) return new Response(null,{status:413});
  let data;
  try { data = JSON.parse(body); } catch {}
  if (!pages.has(data?.page) || !(events.has(data?.event) || (typeof data?.event==='string' &&
      /^(shift|seen-[0-9]-(rectangle|first|second|sidebar|multiplex))-(mobile|desktop)$/.test(data.event)))) return new Response(null,{status:400});
  console.log(JSON.stringify({metric:data.event, page:data.page}));
  const endpoint=process.env.METRICS_REDIS_URL, token=process.env.METRICS_REDIS_TOKEN;
  try {
  if (origin===production && (endpoint || token)) {
    if(!endpoint?.startsWith('https://') || !token) throw Error('Incomplete settings');
    const key='pmf:'+new Date().toISOString().slice(0,10);
    const response=await fetch(endpoint+'/pipeline',{method:'POST',redirect:'error',signal:AbortSignal.timeout(3000),
      headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
      body:JSON.stringify([['HINCRBY',key,data.page+'|'+data.event,1],['EXPIRE',key,1296000]])});
    if(!response.ok || (await response.json()).some(row=>row.error)) throw Error('Write failed');
  } else {
    await increment(storage(request),new Date().toISOString().slice(0,10),data.page+'|'+data.event);
  }
  } catch { return new Response(null,{status:502}); }
  return new Response(null,{status:204});
}
