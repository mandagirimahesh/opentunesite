import {getStore} from '@netlify/blobs';

export const production = 'https://playmorefree.netlify.app';
export const preview = 'https://deploy-preview-1--playmorefree.netlify.app';

export function storage(request) {
  const origin = new URL(request.url).origin;
  const live = origin === production;
  if (!live && origin !== preview) return null;
  return getStore({name:live?'activity-live':'activity-preview-1',consistency:'strong'});
}

// Reuse 15 slots per environment. Never include stale days in reports.
const slot = day => 'day-'+(Date.parse(day)/86400000 % 15);
export async function increment(store,day,field) {
  const key=slot(day);
  for(let attempt=0;attempt<8;attempt++) {
    const old=await store.getWithMetadata(key,{type:'json'});
    if(old?.data.day>day) throw Error('Stale write');
    const counts=old?.data.day===day?old.data.counts:{};
    counts[field]=(counts[field]||0)+1;
    const result=await store.setJSON(key,{day,counts},old?{onlyIfMatch:old.etag}:{onlyIfNew:true});
    if(result.modified) return;
    await new Promise(done=>setTimeout(done,Math.random()*10*(attempt+1)));
  }
  throw Error('Concurrent updates');
}

export async function readDays(store,days) {
  return Promise.all(days.map(async day=>{
    const record=await store.get(slot(day),{type:'json'});
    return {result:record?.day===day?Object.entries(record.counts).flat():[]};
  }));
}
