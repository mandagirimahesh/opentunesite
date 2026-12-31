import { wave } from './wave.js';
import { encode, estimateTempo } from './advanced.js';
import { library } from './library.js';
import { record } from '../common.js';

const $ = id => document.getElementById(id);
const audio = document.querySelector('audio');
const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d');
const queue = [];
let index = -1, url, timer, graph, frame, generation = 0;
const bands = ['bass','mid','treble'];
function mix() {
  audio.playbackRate = Number($('rate').value);
  audio.preservesPitch = $('pitch').checked;
  if (!graph) return;
  graph.filters.forEach((filter,i) => filter.gain.value = Number($(bands[i]).value));
  graph.pan.pan.value = Number($('channel').value);
}
function connect() {
  if (!graph) {
    const context = new AudioContext();
    const pan = context.createStereoPanner();
    const analyser = context.createAnalyser();
    analyser.fftSize = 256;
    const filters = ['lowshelf','peaking','highshelf'].map((kind,i) => {
      const filter = context.createBiquadFilter();
      filter.type = kind;
      filter.frequency.value = [100,1000,8000][i];
      return filter;
    });
    let node = context.createMediaElementSource(audio);
    for (const next of [...filters,pan,analyser,context.destination]) node = node.connect(next);
    graph = {context,pan,filters,analyser};
  }
  mix();
  return graph.context.resume();
}
const spectrum = new Uint8Array(128);
const gradient = ctx.createLinearGradient(0,0,900,0);
gradient.addColorStop(0,'#ffad74'); gradient.addColorStop(.5,'#ff547a'); gradient.addColorStop(1,'#9872ff');
function draw() {
  cancelAnimationFrame(frame);
  const live = graph && !audio.paused;
  if (live) graph.analyser.getByteFrequencyData(spectrum);
  ctx.clearRect(0,0,900,144);
  ctx.fillStyle = gradient;
  for (let i=0;i<90;i++) {
    const h = live ? 4+spectrum[i]*.53 : 9+100*Math.pow(Math.sin(i*.11)*Math.cos(i*.34),2);
    ctx.fillRect(i*10,72-h/2,6,h);
  }
  if (live && !document.hidden && !matchMedia('(prefers-reduced-motion: reduce)').matches)
    frame = requestAnimationFrame(draw);
}
draw();
document.addEventListener('visibilitychange',draw);
const unavailable = () => { $('status').textContent = 'Audio effects unavailable in this browser.'; };
audio.onpointerdown = () => { try { connect().catch(unavailable); } catch { unavailable(); } };
audio.onplay = () => {
  try { connect().catch(unavailable); } catch { unavailable(); }
  draw();
  record('play');
};
audio.onpause = () => { if (!audio.ended) range = null; draw(); };
audio.onerror = () => { if (index >= 0) $('status').textContent = 'Cannot decode this track. Try MP3 or WAV.'; };
$('eq').oninput = mix;
$('reset').onclick = () => {
  for (const id of [...bands,'channel']) $(id).value = 0;
  $('rate').value = '1'; $('pitch').checked = true;
  mix();
};

function select(i, play = false) {
  range = null;
  $('preview').disabled = true;
  generation++;
  if (index >= 0) Object.assign(queue[index], {
    lyrics:$('lines').value, title:$('name').value, artist:$('artist').value,
    start:$('start').value, end:$('end').value
  });
  audio.pause();
  if (url) URL.revokeObjectURL(url);
  url = null;
  index = i;
  const item = queue[i];
  $('prev').disabled = i <= 0;
  $('next').disabled = i >= queue.length - 1;
  $('clear').disabled = !item;
  $('playlist').disabled = !item;
  $('export').disabled = true;
  $('exportStatus').textContent = $('status').textContent = '';
  $('title').textContent = item?.file.name || 'Drop audio here';
  $('name').value = item?.title ?? item?.file.name.replace(/\.[^.]+$/, '') ?? '';
  $('artist').value = item?.artist || '';
  $('end').value = item?.end || '';
  $('start').value = item?.start ?? '0';
  $('lines').value = item?.lyrics ?? '';
  parseLyrics();
  $('bpm').textContent = '';
  $('cover').value = '';
  renderQueue();
  if (!item) { audio.removeAttribute('src'); audio.load(); return; }
  audio.src = url = URL.createObjectURL(item.file);
  mix();
  if (play) audio.play().catch(() => { if (index === i) $('status').textContent = 'Press play or try a different file.'; });
}
audio.onloadedmetadata = () => {
  if (!url || !Number.isFinite(audio.duration)) return;
  if (!$('end').value) $('end').value = audio.duration.toFixed(3);
  $('preview').disabled = false;
  $('export').disabled = false;
  mix();
};
function add(files) {
  const valid = Array.from(files).filter(f => f.type.startsWith('audio/') || /\.(wav|mp3|ogg|m4a|aac|flac|opus)$/i.test(f.name));
  if (!valid.length) { $('status').textContent = 'Choose a supported audio file.'; return; }
  for (const file of valid) queue.push({file,lyrics:queue.length ? '' : $('lines').value});
  if (index < 0) select(0);
  else renderQueue();
}
function renderQueue() {
  $('queue').replaceChildren();
  for (const [i,{file,favorite}] of queue.entries()) {
    const li = document.createElement('li'), button = document.createElement('button');
    button.textContent = (favorite?'★ ':'')+(i+1)+'  ·  '+file.name;
    button.setAttribute('aria-current',String(i===index));
    li.draggable = true;
    li.ondragstart = e => e.dataTransfer.setData('application/x-queue-index',String(i));
    li.ondrop = e => {
      const from = e.dataTransfer.getData('application/x-queue-index');
      if (!from) return;
      e.preventDefault(); e.stopPropagation(); move(Number(from),i);
    };
    button.onclick = () => select(i,true);
    li.append(button);
    $('queue').append(li);
  }
  $('prev').disabled = $('up').disabled = index<=0;
  $('next').disabled = $('down').disabled = index>=queue.length-1;
  $('star').disabled = $('mark').disabled = index<0;
  $('star').textContent = queue[index]?.favorite ? 'Unfavorite' : 'Favorite';
}
function move(from,to) {
  if (!queue[from] || !queue[to]) return;
  const current = queue[index];
  queue.splice(to,0,queue.splice(from,1)[0]);
  index = queue.indexOf(current);
  renderQueue();
}
$('up').onclick = ()=>move(index,index-1);
$('down').onclick = ()=>move(index,index+1);
$('star').onclick = ()=>{ queue[index].favorite = !queue[index].favorite; renderQueue(); };
$('add').onclick = () => $('files').click();
$('files').onchange = e => { add(e.target.files); e.target.value = ''; };
$('drop').ondragover = e => e.preventDefault();
$('drop').ondrop = e => { e.preventDefault(); add(e.dataTransfer.files); };
$('prev').onclick = () => select(index-1,true);
$('next').onclick = () => select(index+1,true);
let range = null;
function finishRange() {
  if ($('loop').checked) {
    audio.currentTime = range.start;
    if (audio.ended || audio.paused) audio.play().catch(unavailable);
  } else {
    range = null;
    audio.pause();
  }
}
audio.onended = () => {
  if (range) finishRange();
  else if (index+1 < queue.length) select(index+1,true);
};
$('preview').onclick = () => {
  const start = $('start').valueAsNumber, end = $('end').valueAsNumber;
  if (!(start >= 0 && end > start && end <= audio.duration + .001)) {
    $('exportStatus').textContent = 'Choose a valid range within the track.';
    return;
  }
  $('exportStatus').textContent = '';
  range = {start,end};
  audio.currentTime = start;
  audio.play().catch(unavailable);
};
$('format').onchange = () => { $('export').textContent = 'Save ' + $('format').value.toUpperCase(); };
$('sleep').onchange = () => {
  clearTimeout(timer);
  const minutes = Number($('sleep').value);
  if (minutes) timer = setTimeout(() => { audio.pause(); $('sleep').value = '0'; }, minutes*60000);
};
$('clear').onclick = () => {
  clearTimeout(timer); $('sleep').value = '0';
  select(-1); queue.length = 0; renderQueue();
};
function save(blob,filename) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href),30000);
}
$('playlist').onclick = () => {
  const paths = queue.map(({file}) => './' + file.name.replace(/[\r\n/\\]/g,'_'));
  save(new Blob(['#EXTM3U\n'+paths.join('\n')+'\n'],{type:'audio/x-mpegurl'}),'playlist.m3u8');
};
$('export').onclick = async () => {
  const file = queue[index].file, token = generation;
  const output = $('exportStatus');
  if (file.size > 50000000 || audio.duration > 900) { output.textContent = 'Choose a smaller source file.'; return; }
  output.textContent = 'Converting…';
  $('export').disabled = true;
  try {
    const rate = Number($('hz').value), format = $('format').value;
    const speed = Number($('speed').value), pitch = Number($('shift').value), boost = Number($('boost').value);
    const trim = $('silence').checked, copy = $('retag').checked, merge = $('merge').checked;
    const cover = $('cover').files[0];
    if (['speed','shift','boost'].some(id=>!$(id).value || !$(id).checkValidity())) throw Error('Check effect values.');
    if (copy || merge || trim || speed!==1 || pitch || boost || !['wav','aiff','au'].includes(format)) {
      if (['aiff','au'].includes(format)) throw Error('Choose WAV or a compressed format for effects.');
      if (copy && (format!=='mp3' || !/\.mp3$/i.test(file.name))) throw Error('Choose an MP3 input and MP3 output to retag.');
      if (cover && (cover.size>2000000 || !['image/jpeg','image/png'].includes(cover.type))) throw Error('Use a JPEG or PNG below 2 MB.');
      const files = merge && !copy ? queue.map(item=>item.file) : [file];
      if (files.length>12 || files.reduce((n,f)=>n+f.size,0)>50000000) throw Error('Choose up to 12 tracks under 50 MB total.');
      const start = $('start').valueAsNumber, end = $('end').valueAsNumber;
      if (!merge && !copy && !(start>=0 && end>start && end<=audio.duration+.01)) throw Error('Check the range.');
      let duration = 0;
      for (const f of files) {
        const probe = new Audio();
        const src = URL.createObjectURL(f);
        try {
          duration += await new Promise((resolve,reject)=>{
            probe.onloadedmetadata = ()=>resolve(probe.duration);
            probe.onerror = ()=>reject(Error('Unsupported file.'));
            probe.src = src;
          });
        } finally { URL.revokeObjectURL(src); }
      }
      if (!(duration<=180)) throw Error('Use up to three minutes of source audio.');
      if (token!==generation) return;
      const result = await encode({files,format,cover,hz:rate,channels:Number($('channels').value),
        speed,pitch,boost,trim,copy,merge,start,end,title:$('name').value,artist:$('artist').value});
      if (token!==generation) return;
      save(result,'clip.'+format);
      output.textContent = 'Export ready';
      record('convert');
      return;
    }
    const buffer = await new OfflineAudioContext(2,1,rate).decodeAudioData(await file.arrayBuffer());
    if (token !== generation) return;
    if (buffer.numberOfChannels > 2) throw Error('Choose mono or stereo audio.');
    const blob = wave(buffer,$('start').valueAsNumber,$('end').valueAsNumber,
      Number($('channels').value),$('name').value,$('artist').value,format);
    save(blob,'clip.' + format);
    output.textContent = format.toUpperCase() + ' ready · ' + rate + ' Hz';
    record('convert');
  } catch(e) {
    if (token === generation) output.textContent = e.message || 'Unable to convert this file.';
  } finally { if (token === generation) $('export').disabled = false; }
};
const lines = $('lines');
let cues = [];
function parseLyrics() {
  cues = [];
  for (const line of lines.value.split('\n')) {
    const text = line.replace(/\[\d+:\d+(?:\.\d+)?\]/g,'').trim();
    for (const m of line.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g))
      cues.push({at:Number(m[1])*60+Number(m[2]),text});
  }
  cues.sort((a,b) => a.at-b.at);
  showLyrics();
}
function showLyrics() {
  $('lyric').textContent = cues.findLast(c => c.at <= audio.currentTime)?.text ?? (index < 0 ? 'MP3, WAV and other supported audio' : 'Local playback');
}
audio.ontimeupdate = () => {
  if (range && !audio.paused && audio.currentTime >= range.end) finishRange();
  showLyrics();
};
lines.oninput = parseLyrics;
$('lrc').onchange = async e => {
  const file = e.target.files[0], token = generation;
  if (!file) return;
  e.target.value = '';
  if (file.size > 500000) { $('status').textContent = 'Choose a lyrics file under 500 KB.'; return; }
  const text = await file.text();
  if (token === generation) { lines.value = text; parseLyrics(); }
};
$('stamp').onclick = () => {
  const at = Math.floor(audio.currentTime*100);
  const two = n => String(n).padStart(2,'0');
  const tag = '['+two(Math.floor(at/6000))+':'+two(Math.floor(at/100)%60)+'.'+two(at%100)+'] ';
  const start = lines.value.slice(0,lines.selectionStart).lastIndexOf('\n')+1;
  const old = lines.value.slice(start).match(/^\[\d+:\d+(?:\.\d+)?\] */)?.[0] || '';
  lines.setRangeText(tag,start,start+old.length);
  const next = lines.value.indexOf('\n',start);
  lines.selectionStart = lines.selectionEnd = next < 0 ? lines.value.length : next+1;
  parseLyrics();
};
$('save').onclick = () => save(new Blob([lines.value],{type:'text/plain'}),'lyrics.lrc');
$('ring').onclick = ()=>{
  $('start').value = audio.currentTime;
  $('end').value = Math.min(audio.duration,audio.currentTime+30);
  $('format').value = 'mp3'; $('format').onchange();
  $('retag').checked = $('merge').checked = false;
};
$('tempo').onclick = async ()=>{
  const file = queue[index]?.file, token = generation;
  if (!file || file.size>50000000 || audio.duration>900) { $('bpm').textContent='Select a short track first.'; return; }
  try {
    const buffer = await new OfflineAudioContext(1,1,16000).decodeAudioData(await file.arrayBuffer());
    const bpm = estimateTempo(buffer);
    if (token===generation) $('bpm').textContent = bpm ? '≈ '+bpm+' BPM' : 'No steady pulse detected';
  } catch { $('bpm').textContent='Cannot analyze audio.'; }
};
library(queue,audio,()=>index,select,renderQueue);
const tool = new URLSearchParams(location.search).get('tool');
if (['ring','tempo','merge','silence','boost','shift'].includes(tool)) {
  $('trim').open=true;
  $('effects').open=!['ring','tempo'].includes(tool);
  if (tool==='merge' || tool==='silence') $(tool).checked=true;
  if (tool==='boost') $('boost').value='3';
  if (tool==='shift') $('shift').value='2';
  $(tool).classList.add('selected-tool');
}
