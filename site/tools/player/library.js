const $ = id=>document.getElementById(id);
export function library(queue,audio,current,select,render) {
  const remember = $('remember');
  const notice = $('storage');
  let db, pending, restored, last = 0;
  function history() {
    $('history').replaceChildren();
    const recent = queue.filter(t=>t.played).sort((a,b)=>b.played-a.played).slice(0,4);
    if (recent.length) $('history').append('Recent ');
    for (const item of recent) {
      const button = document.createElement('button');
      button.textContent = item.file.name;
      button.onclick = ()=>select(queue.indexOf(item),true);
      $('history').append(button);
    }
    $('mark').textContent = queue[current()]?.mark!=null ? 'Go to bookmark' : 'Bookmark';
  }
  function save() {
    clearTimeout(pending);
    if (!db || !remember.checked) return;
    const i = current();
    if (i>=0) Object.assign(queue[i],{lyrics:$('lines').value,title:$('name').value,
      artist:$('artist').value,start:$('start').value,end:$('end').value});
    try {
      const tx = db.transaction('session','readwrite');
      tx.objectStore('session').put({queue,index:i,time:audio.currentTime,theme:$('theme').value},'saved');
      tx.onabort = ()=>{ notice.textContent='Could not save. Check device storage.'; };
      tx.oncomplete = ()=>{ notice.textContent='Saved locally'; };
    } catch { notice.textContent='Local storage unavailable'; }
  }
  function schedule() {
    clearTimeout(pending);
    pending = setTimeout(save,350);
  }
  $('mark').onclick = ()=>{
    const item = queue[current()];
    if (item.mark==null) item.mark=audio.currentTime;
    else { audio.currentTime=item.mark; delete item.mark; }
    history();
  };
  $('theme').onchange = ()=>{ document.body.dataset.theme=$('theme').value; };
  audio.addEventListener('play',()=>{
    if (queue[current()]) queue[current()].played=Date.now();
    history(); schedule();
  });
  audio.addEventListener('loadedmetadata',()=>{
    if (restored!=null) { audio.currentTime=Math.min(restored,audio.duration); restored=null; }
  });
  audio.addEventListener('pause',schedule);
  audio.addEventListener('timeupdate',()=>{
    if (Date.now()-last>15000 && !audio.paused) { last=Date.now(); schedule(); }
  });
  new MutationObserver(()=>{history();schedule();}).observe($('queue'),{childList:true});
  document.addEventListener('change',schedule);
  document.addEventListener('click',schedule);
  window.addEventListener('pagehide',save);
  remember.disabled=true;
  const fail = ()=>{notice.textContent='Device storage unavailable.';};
  try {
    const open = indexedDB.open('pmf-local',1);
    open.onerror=fail;
    open.onupgradeneeded=()=>open.result.createObjectStore('session');
    open.onsuccess=()=>{
      db=open.result;
      const read=db.transaction('session').objectStore('session').get('saved');
      read.onerror=fail;
      read.onsuccess=()=>{
        remember.disabled=false;
        const state=read.result;
        if (!state || queue.length) return;
        remember.checked=true;
        $('theme').value=state.theme;
        $('theme').onchange();
        queue.push(...state.queue);
        if (queue[state.index]) { restored=state.time; select(state.index); }
        else render();
      };
    };
  } catch { fail(); }
  remember.onchange=()=>{
    if (remember.checked) save();
    else {
      clearTimeout(pending);
      const tx=db.transaction('session','readwrite');
      tx.objectStore('session').delete('saved');
      tx.oncomplete=()=>{notice.textContent='Saved queue erased';};
      tx.onabort=()=>{notice.textContent='Erase failed. Clear site data to remove the copy.';};
    }
  };
}
