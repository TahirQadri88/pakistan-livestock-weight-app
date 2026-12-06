// Runs before first paint so the saved theme and language never flash.
(function () {
  var get = function (k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  var root = document.documentElement;
  if (get('plw-dark')) root.dataset.theme = 'dark';
  var lang = get('plw-lang') || ((navigator.language || '').toLowerCase().indexOf('ur') === 0 ? 'ur' : 'en');
  if (lang === 'ur') { root.lang = 'ur'; root.dir = 'rtl'; }
})();
