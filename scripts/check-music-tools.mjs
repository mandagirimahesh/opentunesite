// Run from the repo root with Playwright installed and Chrome available.
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname,resolve,sep} from 'node:path';
import assert from 'node:assert/strict';
import metrics from '../netlify/functions/metrics.mjs';
const {chromium} = createRequire(import.meta.url)('playwright');
const site = resolve('site');
const types = {'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const server = createServer(async(req,res) => {
  const path = new URL(req.url,'http://localhost').pathname;
  const file = resolve(site,'.'+path+(path.endsWith('/')?'index.html':''));
  try {
    if (!file.startsWith(site+sep)) throw Error();
    const data = await readFile(file);
    res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream'}).end(data);
  } catch {res.writeHead(404).end();}
});
const request = (data,headers={})=>metrics(new Request('https://playmorefree.netlify.app/.netlify/functions/metrics',
  {method:'POST',headers:{origin:'https://playmorefree.netlify.app',...headers},body:JSON.stringify(data)}));
const payload = {page:'/tools/',event:'view'};
assert.equal((await request(payload)).status,204);
assert.equal((await request({...payload,page:'/private'})).status,400);
assert.equal((await request(payload,{dnt:'1'})).status,403);
assert.equal((await request(payload,{origin:'https://example.org'})).status,403);
const browser = await chromium.launch({channel:'chrome'});
try {
  await new Promise(done=>server.listen(0,'127.0.0.1',done));
  const origin = 'http://127.0.0.1:'+server.address().port;
  const context = await browser.newContext({reducedMotion:'reduce'});
  await context.addInitScript(() => {
    Object.defineProperty(navigator,'share',{value:undefined});
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async url=>{window.shared=url;}}});
  });
  await context.route('**/*',route=>route.request().url().startsWith(origin+'/') ? route.continue() : route.abort());
  const p = await context.newPage();
  p.setDefaultTimeout(6000);
  const errors = [];
  p.on('pageerror',e=>errors.push(e.message));
  const paths = [...(await readFile(site+'/sitemap.xml','utf8')).matchAll(/<loc>https:\/\/playmorefree.netlify.app(.*?)<\/loc>/g)]
    .map(m=>m[1]).filter(path=>/^\/(tools|guides)\//.test(path));
  assert.equal(paths.length,15);
  for (const width of [320,390,768,1024,1440]) {
    await p.setViewportSize({width,height:844});
    for (const path of ['/',...paths]) {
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
  await p.goto(origin+'/reports/');
  await p.setInputFiles('#log',{name:'events.log',mimeType:'text/plain',buffer:Buffer.from([
    'INFO {"metric":"view","page":"/"}',
    '{"metric":"share","page":"/tools/"}',
    'invalid',
    JSON.stringify({message:JSON.stringify({metric:'play',page:'/tools/player/'})})
  ].join('\n'))});
  await p.getByText('3 events across 3 pages').waitFor();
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
  await p.click('#next'); await p.click('#prev');
  assert.equal(await p.inputValue('#end'),'1');
  assert.match(await p.inputValue('#lines'),/Hello/);
  await p.click('#clear');
  assert.equal(await p.locator('#queue button').count(),0);
  await context.setOffline(true);
  await p.reload();
  await p.setInputFiles('#files',fixture);
  await p.waitForFunction(()=>!document.querySelector('#export').disabled);
  await p.goto(origin+'/tools/calculators/');
  assert.match(await p.innerText('#total'),/01:45:00/);
  assert.deepEqual(errors,[]);
  console.log('Playback, trim, WAV tags, LRC, sharing, metrics and offline checks passed');
} finally {await browser.close();server.close();}
