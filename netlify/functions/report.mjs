import {timingSafeEqual} from 'node:crypto';
export default async function report(request) {
  const headers={'Cache-Control':'private, no-store'};
  const secret=process.env.REPORT_KEY;
  const endpoint=process.env.METRICS_REDIS_URL;
  const token=process.env.METRICS_REDIS_TOKEN;
  if (!secret || secret.length<32 || !endpoint?.startsWith('https://') || !token)
    return new Response(null,{status:503,headers});
  const actual=Buffer.from(request.headers.get('authorization')||'');
  const expected=Buffer.from('Bearer '+secret);
  if (request.method!=='POST' || actual.length!==expected.length || !timingSafeEqual(actual,expected))
    return new Response(null,{status:403,headers});
  const days=Array.from({length:14},(_,i)=>new Date(Date.now()-86400000*i).toISOString().slice(0,10));
  const res=await fetch(endpoint+'/pipeline',{method:'POST',redirect:'error',
    headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
    body:JSON.stringify(days.map(day=>['HGETALL','pmf:'+day]))});
  if(!res.ok) return new Response(null,{status:502,headers});
  const results=await res.json();
  const rows=[];
  for(const [i,{result}] of results.entries()){
    if(!Array.isArray(result)) return new Response(null,{status:502,headers});
    for(let j=0;j<result.length;j+=2){
      const [page,event]=result[j].split('|');
      rows.push({day:days[i],page,event,count:Number(result[j+1])});
    }
  }
  return Response.json(rows,{headers});
}
