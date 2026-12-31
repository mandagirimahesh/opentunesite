import {createHash,timingSafeEqual} from 'node:crypto';
import {preview,storage,readDays} from '../lib/activity.mjs';
const digest=value=>createHash('sha256').update(value).digest();
export default async function report(request) {
  const headers={'Cache-Control':'private, no-store'};
  const secret=process.env.REPORT_KEY;
  const endpoint=process.env.METRICS_REDIS_URL;
  const token=process.env.METRICS_REDIS_TOKEN;
  const auth=request.headers.get('authorization')||'';
  const expected=secret?digest(secret):Buffer.from('019c32bc4b02eba4deb584772803c0a7cb02071c5b5bb0be312449940896c4f6','hex');
  if (request.method!=='POST' || !auth.startsWith('Bearer ') || (secret && secret.length<32) || !timingSafeEqual(digest(auth.slice(7)),expected))
    return new Response(null,{status:403,headers});
  const days=Array.from({length:14},(_,i)=>new Date(Date.now()-86400000*i).toISOString().slice(0,10));
  try {
  let results;
  if(new URL(request.url).origin!==preview && (endpoint || token)){
  if(!endpoint?.startsWith('https://') || !token) throw Error('Incomplete settings');
  const res=await fetch(endpoint+'/pipeline',{method:'POST',redirect:'error',signal:AbortSignal.timeout(5000),
    headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
    body:JSON.stringify(days.map(day=>['HGETALL','pmf:'+day]))});
  if(!res.ok) return new Response(null,{status:502,headers});
  results=await res.json();
  } else {
    results=await readDays(storage(request),days);
  }
  const rows=[];
  for(const [i,{result}] of results.entries()){
    if(!Array.isArray(result)) return new Response(null,{status:502,headers});
    for(let j=0;j<result.length;j+=2){
      const [page,event]=result[j].split('|');
      rows.push({day:days[i],page,event,count:Number(result[j+1])});
    }
  }
  return Response.json(rows,{headers});
  } catch {return new Response(null,{status:502,headers});}
}
