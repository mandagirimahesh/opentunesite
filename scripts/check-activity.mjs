import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setEnvironmentContext} from '@netlify/blobs';
import {BlobsServer} from '@netlify/blobs/server';
import metrics from '../netlify/functions/metrics.mjs';
import report from '../netlify/functions/report.mjs';
import {preview,production} from '../netlify/lib/activity.mjs';

delete process.env.METRICS_REDIS_URL;
delete process.env.METRICS_REDIS_TOKEN;
process.env.REPORT_KEY='k'.repeat(40);
const directory=await mkdtemp(join(tmpdir(),'activity-'));
const server=new BlobsServer({directory});
try {
  const {port}=await server.start();
  setEnvironmentContext({apiURL:'http://127.0.0.1:'+port,siteID:'test',token:'local'});
  const write=(origin,headers={})=>metrics(new Request(origin,{method:'POST',headers:{origin,...headers},body:JSON.stringify({page:'/tools/',event:'view'})}));
  const read=(origin,key=process.env.REPORT_KEY)=>report(new Request(origin,{method:'POST',headers:{authorization:'Bearer '+key}}));
  assert.equal((await read(preview,'bad')).status,403);
  assert.equal((await write(preview,{origin:production})).status,403);
  assert.equal((await write(preview,{'sec-gpc':'1'})).status,403);
  for(let i=0;i<2;i++) assert.equal((await write(preview)).status,204);
  assert.equal((await (await read(preview)).json())[0].count,2);
  assert.deepEqual(await (await read(production)).json(),[]);
  console.log('Storage, repeated writes, privacy, authentication and isolation passed');
} finally {
  await server.stop();
  await rm(directory,{recursive:true,force:true});
}
