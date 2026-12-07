// Runs before first paint so the saved theme and language never flash.
(function () {
  var get = function (k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  var root = document.documentElement;
  if (get('plw-dark')) root.dataset.theme = 'dark';
  var lang = get('plw-lang') || ((navigator.language || '').toLowerCase().indexOf('ur') === 0 ? 'ur' : 'en');
  if (lang === 'ur') { root.lang = 'ur'; root.dir = 'rtl'; }
})();

// Safety net: if the app did not start (for example a phone holding mismatched old
// files), clear the stored copy and load everything fresh, once.
window.addEventListener('load', function () {
  setTimeout(function () {
    var done = null;
    try { done = sessionStorage.getItem('zw-healed'); } catch (e) { return; }
    if (window.zwReady) { if (done) sessionStorage.removeItem('zw-healed'); return; }
    if (done || !navigator.onLine) return;
    sessionStorage.setItem('zw-healed', '1');
    var jobs = [];
    if (window.caches) jobs.push(caches.keys().then(function (k) { return Promise.all(k.map(function (n) { return caches.delete(n); })); }));
    if (navigator.serviceWorker) jobs.push(navigator.serviceWorker.getRegistrations().then(function (r) { return Promise.all(r.map(function (x) { return x.unregister(); })); }));
    Promise.all(jobs).catch(function () {}).then(function () { location.reload(); });
  }, 2000);
});
