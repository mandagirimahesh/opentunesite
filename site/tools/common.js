export async function share(event) {
  const button = event.currentTarget;
  const url = location.origin + location.pathname;
  try {
    if (navigator.share) await navigator.share({title:document.title,url});
    else { await navigator.clipboard.writeText(url); button.textContent = 'Link copied'; }
    record('share');
  } catch (error) {
    if (error.name !== 'AbortError') button.textContent = url;
  }
}

function consent() {
  try {
    return !navigator.globalPrivacyControl && navigator.doNotTrack !== '1' &&
      localStorage.getItem('pmf:metrics') === 'yes';
  } catch { return false; }
}

const seen = new Set();
export function record(event) {
  if (location.origin !== 'https://playmorefree.netlify.app' || !consent() || seen.has(event)) return;
  seen.add(event);
  const page = location.pathname;
  fetch('/.netlify/functions/metrics',{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',
    body:JSON.stringify({event,page}),keepalive:true}).catch(() => {});
}

const choice = document.querySelector('#metrics');
if (choice) {
  choice.checked = consent();
  choice.disabled = !!navigator.globalPrivacyControl || navigator.doNotTrack === '1';
  choice.onchange = () => {
    try { localStorage.setItem('pmf:metrics',choice.checked ? 'yes' : 'no'); }
    catch { choice.checked = false; }
  };
}
document.querySelector('#share')?.addEventListener('click',share);
if (!choice) record('view');
document.addEventListener('click', e => {
  const link = e.target.closest('a[href]');
  if (link?.matches('[data-latest-apk]')) record('download');
  if (link?.pathname === '/player/') record('streaming');
  if (link?.pathname === '/tools/player/') record('local');
});
if ('serviceWorker' in navigator && location.pathname.startsWith('/tools/'))
  navigator.serviceWorker.register('/tools/sw.js').catch(() => {});
