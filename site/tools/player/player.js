import { wave } from './wave.js';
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
  for (const [n,button] of Array.from($('queue').querySelectorAll('button')).entries())
    button.setAttribute('aria-current', String(n === i));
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
  for (const file of valid) {
    const i = queue.push({file,lyrics:queue.length ? '' : $('lines').value})-1;
    const li = document.createElement('li'), button = document.createElement('button');
    button.textContent = (i+1)+'  ·  '+file.name;
    button.onclick = () => select(i,true);
    li.append(button);
    $('queue').append(li);
  }
  if (index < 0) select(0);
}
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
  select(-1); queue.length = 0; $('queue').replaceChildren();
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
