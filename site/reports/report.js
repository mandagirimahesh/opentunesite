const $ = id => document.getElementById(id);
const labels = {view:'Page views',play:'Playback starts',convert:'Audio exports',calculate:'Calculator uses',
  share:'Shares',local:'Local player links',streaming:'Streaming links',download:'Download links'};
const groups = new Map();
function render() {
  $('counts').replaceChildren();
  $('pages').replaceChildren();
  const rows = [...groups].filter(([path]) => !$('page').value || path === $('page').value);
  for (const [event,label] of Object.entries(labels)) {
    const card = document.createElement('div');
    card.className = 'tile';
    const value = document.createElement('strong');
    value.textContent = rows.reduce((n,[,counts])=>n+(counts[event] || 0),0).toLocaleString();
    card.append(label,document.createElement('br'),value);
    $('counts').append(card);
  }
  for (const [path,counts] of rows.sort((a,b)=>(b[1].view||0)-(a[1].view||0))) {
    const p = document.createElement('p');
    p.textContent = path+' — '+Object.entries(counts).map(([k,v])=>labels[k]+' '+v).join(' · ');
    $('pages').append(p);
  }
}
$('page').onchange = render;
$('log').onchange = async e => {
  const file = e.target.files[0];
  if (!file) return;
  groups.clear();
  $('page').length = 1;
  render();
  if (file.size > 10000000) { $('status').textContent = 'Choose a file under 10 MB.'; return; }
  let total = 0;
  e.target.disabled = true;
  try {
    for (let line of (await file.text()).split('\n')) {
      if (line.includes('\\"metric')) {
        try { line = JSON.parse(line).message || ''; } catch { continue; }
      }
      if (typeof line !== 'string') continue;
      const match = line.match(/\{"metric"\s*:\s*"([a-z0-9-]+)"\s*,\s*"page"\s*:\s*"(\/[a-z0-9/-]{0,80})"\}/);
      if (!match) continue;
      const event = match[1], path = match[2];
      if (!Object.hasOwn(labels,event)) {
        const slot=event.match(/^seen-([0-9])-(rectangle|first|second|sidebar|multiplex)-(mobile|desktop)$/);
        if (slot) labels[event]=slot[3]+' '+slot[2]+' slot '+(Number(slot[1])+1)+' visible';
        else if (/^shift-(mobile|desktop)$/.test(event)) labels[event]=event.slice(6)+' layout shifts';
        else continue;
      }
      if (!groups.has(path)) {
        groups.set(path,{});
        $('page').add(new Option(path,path));
      }
      const counts = groups.get(path);
      counts[event] = (counts[event]||0)+1;
      total++;
    }
    $('status').textContent = total+' events across '+groups.size+' pages';
    render();
  } catch { $('status').textContent = 'Could not read this file.'; }
  finally { e.target.disabled = false; }
};
