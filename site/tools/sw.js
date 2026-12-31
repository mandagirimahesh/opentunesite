// Scope deliberately excludes /player/, sign-in, and streaming services.
const version = 'pmf-tools-4';
const assets = ['/tools/','/tools/player/','/tools/calculators/','/tools/hi/','/tools/es/','/tools/id/','/tools/pt-br/',
  '/tools/tools.css','/tools/common.js','/tools/language.js','/tools/calculators.js','/tools/player/player.js','/tools/player/wave.js',
  '/tools/player/advanced.js','/tools/player/library.js','/tools/app.webmanifest','/assets/site.css','/assets/outfit.woff2','/img/opentune-logo.svg',
  '/favicon.svg','/icon-192.png','/icon-512.png'];
self.addEventListener('install', event => event.waitUntil(caches.open(version).then(cache => cache.addAll(assets))));
self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const key of await caches.keys()) if (key.startsWith('pmf-tools-') && key !== version) await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== location.origin || !assets.includes(url.pathname)) return;
  event.respondWith((async () => {
    const cache = await caches.open(version);
    try {
      const response = await fetch(event.request);
      if (response.ok && !response.redirected && !url.search) await cache.put(url.pathname,response.clone());
      return response;
    } catch { return await cache.match(url.pathname) || Response.error(); }
  })());
});
