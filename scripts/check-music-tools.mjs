// Run from the repo root with Playwright installed and Chrome available.
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname,resolve,sep} from 'node:path';
import assert from 'node:assert/strict';
import metrics from '../netlify/functions/metrics.mjs';
import report from '../netlify/functions/report.mjs';
delete process.env.METRICS_REDIS_URL;
delete process.env.METRICS_REDIS_TOKEN;
delete process.env.REPORT_KEY;
const {chromium} = createRequire(import.meta.url)('playwright');
const site = resolve('site');
const types = {'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const server = createServer(async(req,res) => {
  const path = new URL(req.url,'http://localhost').pathname;
  const file = resolve(site,'.'+path+(path.endsWith('/')?'index.html':''));
  try {
    if (!file.startsWith(site+sep)) throw Error();
    const data = await readFile(file);
    res.writeHead(200,{'Content-Type':extname(file)==='.wasm'?'application/wasm':types[extname(file)]||'application/octet-stream'}).end(data);
  } catch {res.writeHead(404).end();}
});
const request = (data,headers={})=>metrics(new Request('https://playmorefree.netlify.app/.netlify/functions/metrics',
  {method:'POST',headers:{origin:'https://playmorefree.netlify.app',...headers},body:JSON.stringify(data)}));
const payload = {page:'/tools/',event:'view'};
assert.equal((await request(payload)).status,502); // No storage bound outside Netlify.
assert.equal((await report(new Request('http://localhost/'))).status,403);
const originalFetch=globalThis.fetch;
process.env.METRICS_REDIS_URL='https://fixture.invalid';
process.env.METRICS_REDIS_TOKEN='fixture';
process.env.REPORT_KEY='x'.repeat(32);
const reportRequest=key=>report(new Request('http://localhost/',{method:'POST',headers:{authorization:'Bearer '+key}}));
assert.equal((await reportRequest('bad')).status,403);
globalThis.fetch=async(_,opts)=>{
  const [cmd]=JSON.parse(opts.body);
  if(cmd[0]==='HGETALL') return Response.json([{result:['/tools/|view','3']}]);
  assert.match(cmd[2],/^\/tools\/.*\|(seen-0-rectangle-mobile|local)$/);
  return Response.json([{result:1}]);
};
assert.equal((await request({...payload,event:'seen-0-rectangle-mobile'})).status,204);
assert.equal((await (await reportRequest(process.env.REPORT_KEY)).json())[0].count,3);
assert.equal((await request({...payload,page:'/private'})).status,400);
assert.equal((await request(payload,{dnt:'1'})).status,403);
assert.equal((await request(payload,{origin:'https://example.org'})).status,403);
const browser = await chromium.launch({channel:'chrome'});
try {
  await new Promise(done=>server.listen(0,'127.0.0.1',done));
  const preview = process.argv.includes('--preview');
  const origin = preview ? 'https://deploy-preview-1--playmorefree.netlify.app' : 'http://127.0.0.1:'+server.address().port;
  const context = await browser.newContext({reducedMotion:'reduce'});
  await context.addInitScript(() => {
    Object.defineProperty(navigator,'share',{value:undefined});
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async url=>{window.shared=url;}}});
  });
  await context.route('**/*',route=>route.request().url().startsWith(origin+'/') && route.request().method()==='GET' ? route.continue() : route.abort());
  const p = await context.newPage();
  // The third-party review drawer cannot initialize with external requests blocked.
  if (preview) await p.addInitScript(()=>{
    const observer = new MutationObserver(()=>{
      const host=document.querySelector('[data-netlify-deploy-id][data-netlify-site-id]');
      if (host) {
        host.remove();
        observer.disconnect();
      }
    });
    observer.observe(document,{childList:true,subtree:true,attributes:true,attributeFilter:['data-netlify-deploy-id','data-netlify-site-id']});
  });
  p.setDefaultTimeout(preview?30000:6000);
  const errors = [];
  p.on('pageerror',e=>errors.push(e.message));
  const paths = [...(await readFile(site+'/sitemap.xml','utf8')).matchAll(/<loc>https:\/\/playmorefree.netlify.app(.*?)<\/loc>/g)]
    .map(m=>m[1]).filter(path=>/^\/(tools|guides)\//.test(path));
  assert.equal(paths.length,45);
  for (const path of paths.filter(path=>/^\/tools\/(?:[a-z-]+\/)?(?:gain|merge|pitch|tempo|ringtone|silence)\/$/.test(path))) {
    assert.match(await readFile(site+path+'index.html','utf8'),/src="\/tools\/common.js"/);
    assert.equal((await request({page:path,event:'local'})).status,204);
  }
  globalThis.fetch=originalFetch;
  delete process.env.METRICS_REDIS_URL;
  if (preview) {
    const sitemap=await context.request.get(origin+'/sitemap.xml');
    assert.match(sitemap.headers()['x-robots-tag']||'',/noindex/);
    assert.equal((await sitemap.text()).trim(),(await readFile(site+'/sitemap.xml','utf8')).replaceAll('\r','').trim());
    for(const path of ['/player/','/reports/','/ads.txt','/robots.txt']) {
      const response=await context.request.get(origin+path);
      assert.equal(response.status(),200,path);
    }
  }
  for (const width of preview?[390,1440]:[320,390,768,1024,1440]) {
    await p.setViewportSize({width,height:844});
    for (const path of ['/',...(preview?['/tools/','/tools/es/merge/','/tools/player/','/tools/calculators/']:paths)]) {
      assert.equal((await p.goto(origin+path)).status(),200);
      assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth+1),path+' overflow '+width);
      if (path==='/') {
        assert(await p.evaluate(()=>[...document.querySelectorAll('.nav a')].every(a=>a.getBoundingClientRect().right<=innerWidth)), 'nav '+width);
      }
      if (await p.locator('#count').count()) {
        await p.fill('#count','2');
        assert.match(await p.innerText('#total'),/00:07:00.*10[.,]08/);
        await p.fill('#seconds','60');
        assert.equal(await p.innerText('#total'),'—');
        await p.click('#tap'); await p.click('#tap');
        assert.match(await p.innerText('#tempo'),/\d+ BPM/);
      }
    }
    console.log('layout',width);
  }
  await p.goto(origin+'/tools/es/merge/');
  await p.locator('a[href*="tool=merge"]').click();
  await p.waitForSelector('#merge.selected-tool');
  assert(await p.isChecked('#merge'));
  await p.goto(origin+'/reports/');
  await p.setInputFiles('#revenue',{name:'ads.csv',mimeType:'text/csv',buffer:Buffer.from('2026-01-01,Rectangle,500,2.50')});
  await p.getByText(/RPM 5.00/).waitFor();
  await p.setInputFiles('#log',{name:'events.log',mimeType:'text/plain',buffer:Buffer.from([
    'INFO {"metric":"view","page":"/"}',
    '{"metric":"share","page":"/tools/"}',
    '{"metric":"seen-0-rectangle-mobile","page":"/tools/"}',
    '{"metric":"shift-desktop","page":"/tools/"}',
    'invalid',
    JSON.stringify({message:JSON.stringify({metric:'play',page:'/tools/player/'})})
  ].join('\n'))});
  await p.getByText('5 events across 3 pages').waitFor();
  assert.match(await p.innerText('#pages'),/mobile rectangle slot 1 visible 1.*desktop layout shifts 1/);
  await p.selectOption('#page','/tools/');
  assert.match(await p.innerText('#pages'),/Shares 1/);
  await p.goto(origin+'/privacy/');
  assert(!await p.isChecked('#metrics'));
  await p.check('#metrics');
  await p.reload();
  assert(await p.isChecked('#metrics'));
  await p.uncheck('#metrics');
  await p.goto(origin+'/tools/player/');
  await p.evaluate(()=>Object.defineProperty(window,'Translator',{value:{
    availability:async()=> 'available',
    create:async()=>({translate:async text=>'ES '+text,destroy(){}})
  }}));
  await p.selectOption('[aria-label="Translate this page"]','es');
  await p.waitForFunction(()=>!document.querySelector('[aria-label="Translate this page"]').disabled);
  assert.match(await p.innerText('h1'),/^ES /);
  assert.equal(await p.innerText('#add'),'Añadir audio');
  await p.selectOption('[aria-label="Translate this page"]','en');
  assert.equal(await p.innerText('#add'),'Add audio');
  await p.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
  await p.click('#share');
  assert.equal(await p.evaluate(()=>window.shared),origin+'/tools/player/');
  const input = Buffer.alloc(44100*2*5+44);
  input.write('RIFF');input.writeUInt32LE(input.length-8,4);input.write('WAVEfmt ',8);
  input.writeUInt32LE(16,16);input.writeUInt16LE(1,20);input.writeUInt16LE(1,22);
  input.writeUInt32LE(44100,24);input.writeUInt32LE(88200,28);input.writeUInt16LE(2,32);
  input.writeUInt16LE(16,34);input.write('data',36);input.writeUInt32LE(input.length-44,40);
  // Synthetic pulses at 120 BPM, with silence at both ends.
  for(let i=4410;i<44100*5;i+=22050)
    for(let j=0;j<2205;j++) input.writeInt16LE(j%40<20?15000:-15000,44+(i+j)*2);
  const fixture = {name:'silent.wav',mimeType:'audio/wav',buffer:input};
  await p.setInputFiles('#files',[fixture,{...fixture,name:'second.wav'}]);
  await p.waitForFunction(()=>!document.querySelector('#export').disabled);
  const [playlist] = await Promise.all([p.waitForEvent('download'),p.click('#playlist')]);
  assert.equal(await readFile(await playlist.path(),'utf8'),'#EXTM3U\n./silent.wav\n./second.wav\n');
  await p.click('#next');
  await p.waitForFunction(()=>!document.querySelector('audio').paused);
  assert.equal(await p.innerText('#title'),'second.wav');
  await p.selectOption('#rate','1.5');
  assert.equal(await p.evaluate(()=>document.querySelector('audio').playbackRate),1.5);
  await p.click('#reset'); await p.click('#prev');
  await p.evaluate(()=>document.querySelector('audio').pause());
  await p.click('#lyrics summary');
  await p.fill('#lines','Hello');
  await p.click('#stamp');
  assert.match(await p.inputValue('#lines'),/^\[00:0/);
  const [lyrics] = await Promise.all([p.waitForEvent('download'),p.click('#save')]);
  assert.match(await readFile(await lyrics.path(),'utf8'),/Hello/);
  await p.click('#trim summary');
  await p.click('#tempo');
  await p.getByText('≈ 120 BPM').waitFor();
  await p.fill('#start','3'); await p.fill('#end','1'); await p.click('#export');
  await p.getByText('Choose a valid range',{exact:false}).waitFor();
  await p.fill('#start','0'); await p.selectOption('#channels','1');
  const [download] = await Promise.all([p.waitForEvent('download'),p.click('#export')]);
  const output = await readFile(await download.path());
  assert.equal(output.readUInt32LE(4),output.length-8);
  assert.equal(output.readUInt32LE(output.indexOf('data')+4),88200);
  assert(output.includes('silent'));
  await p.click('#preview');
  await p.waitForFunction(()=>document.querySelector('audio').paused && document.querySelector('audio').currentTime>=1);
  await p.selectOption('#hz','48000');
  for (const [format,header,length] of [['aiff','FORM',54],['au','.snd',24]]) {
    await p.selectOption('#format',format);
    const [file] = await Promise.all([p.waitForEvent('download'),p.click('#export')]);
    const bytes = await readFile(await file.path());
    assert.equal(bytes.toString('ascii',0,4),header);
    assert.equal(bytes.length,96000+length);
    assert.equal(bytes.readUInt32BE(format==='au'?16:22),48000);
  }
  let mp3;
  for (const [format,magic] of [['mp3','ID3'],['flac','fLaC'],['ogg','OggS'],['aac','']]) {
    await p.selectOption('#format',format);
    const [file] = await Promise.all([p.waitForEvent('download',{timeout:preview?90000:18000}),p.click('#export')]);
    const bytes = await readFile(await file.path());
    if(format==='mp3') mp3=bytes;
    assert(bytes.length>100);
    if (magic) assert.equal(bytes.toString('ascii',0,magic.length),magic);
    else assert.equal(bytes[0],255);
  }
  await p.click('#next'); await p.click('#prev');
  assert.equal(await p.inputValue('#end'),'1');
  assert.match(await p.inputValue('#lines'),/Hello/);
  await p.click('#effects summary');
  await p.check('#merge');
  await p.fill('#boost','3');
  await p.fill('#shift','2');
  await p.selectOption('#format','wav');
  const [mix] = await Promise.all([p.waitForEvent('download',{timeout:18000}),p.click('#export')]);
  assert((await readFile(await mix.path())).length>800000);
  await p.uncheck('#merge'); await p.check('#silence');
  await p.fill('#shift','0'); await p.fill('#boost','0');
  const [cut]=await Promise.all([p.waitForEvent('download',{timeout:18000}),p.click('#export')]);
  const cutSize=(await readFile(await cut.path())).length;
  assert(cutSize>40000 && cutSize<96000, String(cutSize));
  await p.click('#star');
  await p.click('#down');
  await p.check('#remember');
  await p.getByText('Saved locally',{exact:true}).waitFor();
  await p.reload();
  await p.waitForFunction(()=>document.querySelectorAll('#queue button').length===2);
  assert.match(await p.innerText('#queue li:last-child'),/★/);
  await p.uncheck('#remember');
  await p.getByText('Saved queue erased').waitFor();
  await p.click('#clear');
  assert.equal(await p.locator('#queue button').count(),0);
  await p.setInputFiles('#files',{name:'clip.mp3',mimeType:'audio/mpeg',buffer:mp3});
  await p.click('#trim summary');
  await p.click('#effects summary');
  await p.selectOption('#format','mp3');
  await p.check('#retag');
  await p.setInputFiles('#cover',resolve(site,'icon-192.png'));
  await p.fill('#name','Test tag');
  const [tagged]=await Promise.all([p.waitForEvent('download',{timeout:18000}),p.click('#export')]);
  const tags=await readFile(await tagged.path());
  assert(tags.includes('APIC') && tags.includes('TIT2'));
  await p.click('#clear');
  await context.setOffline(true);
  await p.reload();
  await p.setInputFiles('#files',fixture);
  await p.waitForFunction(()=>!document.querySelector('#export').disabled);
  await p.goto(origin+'/tools/calculators/');
  assert.match(await p.innerText('#total'),/01:45:00/);
  assert.deepEqual(errors,[]);
  console.log('Playback, trim, WAV tags, LRC, sharing, metrics and offline checks passed');
} finally {await browser.close();server.close();}
