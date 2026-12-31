// Optional counts only. Never log a raw request, referrer or identifier.
const pages = new Set(['/', '/tools/', '/tools/player/', '/tools/calculators/',
  '/music-data-calculator/', '/player-guide/', '/addons/', '/guides/',
  '/guides/local-audio/', '/guides/audio-quality/', '/guides/android/',
  '/guides/playlist-transfer/', '/guides/equalizer/', '/guides/audio-formats/', '/guides/loop-practice/',
  ...['hi','es','pt-br','id'].map(lang => '/tools/' + lang + '/')]);
const events = new Set(['view','download','streaming','local','play','convert','calculate','share']);
export default async function metrics(request) {
  if (request.method !== 'POST' || request.headers.get('origin') !== 'https://playmorefree.netlify.app' ||
      request.headers.get('sec-gpc') === '1' || request.headers.get('dnt') === '1')
    return new Response(null, {status:403});
  const body = await request.text();
  if (body.length > 128) return new Response(null,{status:413});
  let data;
  try { data = JSON.parse(body); } catch {}
  if (!pages.has(data?.page) || !events.has(data?.event)) return new Response(null,{status:400});
  console.log(JSON.stringify({metric:data.event, page:data.page}));
  return new Response(null,{status:204});
}
