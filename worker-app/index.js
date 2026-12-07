// Shows the Zinda Wazan app at wazan.animalhealth.pk.
// The app's files live on GitHub Pages; this Worker fetches them from there, so every
// update that goes live on GitHub appears on this address too, with nothing to upload.
const SOURCE = 'https://tahirqadri88.github.io/pakistan-livestock-weight-app';

export default {
  async fetch(req) {
    if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('Method not allowed', { status: 405 });
    const url = new URL(req.url);
    const res = await fetch(SOURCE + url.pathname + url.search, { method: req.method, headers: { accept: req.headers.get('accept') || '*/*' } });
    const headers = new Headers();
    for (const k of ['content-type', 'cache-control', 'etag', 'last-modified']) if (res.headers.get(k)) headers.set(k, res.headers.get(k));
    // App files must always be checked with the server, so a phone never mixes two releases.
    if (!/\.(png|webp|svg|woff2|jpg|ico)$/.test(url.pathname)) headers.set('cache-control', 'no-cache');
    headers.set('x-content-type-options', 'nosniff');
    headers.set('referrer-policy', 'strict-origin-when-cross-origin');
    headers.set('x-frame-options', 'DENY');
    return new Response(res.body, { status: res.status, headers });
  }
};
