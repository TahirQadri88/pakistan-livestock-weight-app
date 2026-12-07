// Offline support. BUILD is stamped with the commit id at deploy time, so every
// release gets a fresh cache and old ones are removed.
const BUILD = 'dev';
const CACHE = `plw-${BUILD}`;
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

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('plw-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Same-origin GETs: answer from cache at once, refresh the cache in the background.
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(req, { ignoreSearch: req.mode === 'navigate' });
    const fresh = fetch(req).then(res => { if (res.ok) cache.put(req, res.clone()); return res; }).catch(() => null);
    if (cached) { event.waitUntil(fresh); return cached; }
    return (await fresh) || (req.mode === 'navigate' ? cache.match('./index.html') : Response.error());
  })());
});
