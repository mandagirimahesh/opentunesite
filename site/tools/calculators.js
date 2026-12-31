import {record} from './common.js';
const form = document.querySelector('form');
const $ = id => document.getElementById(id);
const format = new Intl.NumberFormat(document.documentElement.lang,{maximumFractionDigits:3});
function calculate() {
  if (!form.checkValidity()) { $('total').textContent = '—'; return; }
  const seconds = $('count').valueAsNumber * ($('minutes').valueAsNumber*60 + $('seconds').valueAsNumber);
  const mb = seconds * $('bitrate').valueAsNumber / 8000;
  const duration = [Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(n => String(n).padStart(2,'0')).join(':');
  $('total').textContent = duration + '  ·  ' + format.format(mb) + ' MB  ·  ' + format.format(mb/1000) + ' GB';
}
form.oninput = calculate;
form.onchange = () => record('calculate');
form.onsubmit = e => e.preventDefault();
calculate();
let taps = [];
$('tap').onclick = () => {
  const now = performance.now();
  if (now-taps.at(-1)>3000) taps = [];
  taps = [...taps.slice(-8),now];
  $('tempo').textContent = taps.length < 2 ? '…' : Math.round(60000*(taps.length-1)/(now-taps[0]))+' BPM';
  if (taps.length === 2) record('calculate');
};
