export async function share(event) {
  const button = event.currentTarget;
  const url = location.origin + location.pathname;
  try {
    if (navigator.share) await navigator.share({title:document.title,url});
    else { await navigator.clipboard.writeText(url); button.textContent = 'Link copied'; }
  } catch (error) {
    if (error.name !== 'AbortError') button.textContent = url;
  }
}

document.querySelector('#share')?.addEventListener('click',share);
if ('serviceWorker' in navigator && location.pathname.startsWith('/tools/'))
  navigator.serviceWorker.register('/tools/sw.js').catch(() => {});
