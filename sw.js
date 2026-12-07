// Offline support. BUILD is stamped with the commit id at deploy time, so every
// release gets a fresh cache and old ones are removed.
const BUILD = 'dev';
const CACHE = `zw-${BUILD}`;
const SHELL = [
  './', './index.html', './manifest.webmanifest',
  './css/app.css', './js/theme.js', './js/app.js', './js/sync.js', './js/mobile.js', './js/estimator.js',
  './assets/brand/kt-monogram-yellow.png', './assets/icon-192.png',
  './assets/animals/cattle.svg', './assets/animals/buffalo.svg',
  './assets/animals/sheep.svg', './assets/animals/goat.svg',
  './assets/animals/photos/cattle.webp', './assets/animals/photos/buffalo.webp',
  './assets/animals/photos/sheep.webp', './assets/animals/photos/goat.webp',
  './assets/fonts/archivo-800.woff2', './assets/fonts/manrope-500.woff2', './assets/fonts/manrope-700.woff2',
  './assets/fonts/mehr-nastaliq-web.woff2', './assets/fonts/aslam.woff2'
];

// Every file is fetched fresh from the server (never from the browser's own cache),
// so one release is always stored as one matching set.
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      // The build id in the address makes the content network hand out this release's
      // files, never a copy it still holds from the release before.
      .then(c => Promise.all(SHELL.map(async u => {
        const res = await fetch(`${u}?v=${BUILD}`, { cache: 'reload' });
        if (!res.ok) throw new Error(`${u} ${res.status}`);
        await c.put(u, res);
      })))
      .then(() => self.skipWaiting())
  );
});

// Old copies are removed. Pages opened by a release from before this scheme may be
// running mismatched files, so they are reloaded once.
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    const legacy = keys.some(k => k.startsWith('plw-'));
    await Promise.all(keys.filter(k => (k.startsWith('plw-') || k.startsWith('zw-')) && k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
    if (legacy) {
      const pages = await self.clients.matchAll({ type: 'window' });
      await Promise.all(pages.map(p => p.navigate(p.url).catch(() => null)));
    }
  })());
});

// Same-origin GETs: answer from this release's stored set. The stored app files are
// never replaced one by one; a new release installs a whole new set.
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(req, { ignoreSearch: req.mode === 'navigate' });
    if (cached) return cached;
    if (req.mode === 'navigate') return (await cache.match('./index.html')) || fetch(req);
    try {
      const res = await fetch(req);
      if (res.ok && /\.(png|webp|svg|woff2|jpg)$/.test(new URL(req.url).pathname)) cache.put(req, res.clone());
      return res;
    } catch (e) { return Response.error(); }
  })());
});
