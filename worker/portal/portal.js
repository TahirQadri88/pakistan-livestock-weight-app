// The owner's portal. Everything it shows comes from the /admin API on this same address.
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dateFmt = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true });
const when = t => t ? dateFmt.format(new Date(t * 1000)) : '';
const ANIMAL = { cattle: 'Cattle', buffalo: 'Buffalo', sheep: 'Sheep', goat: 'Goat' };
const MESSAGES = {
  'weak-password': 'Use a password of at least 10 characters.',
  'wrong-password': 'That password is not correct.',
  'locked': 'Too many wrong tries. Please wait 15 minutes and try again.',
  'already-set': 'A password has already been set. Please sign in.',
  'sign-in': 'Please sign in again.'
};

let toastTimer;
function toast(msg) { const el = $('#toast'); el.textContent = msg; el.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 3200); }

async function api(path, body) {
  let res;
  try {
    res = await fetch(path, body === undefined ? { credentials: 'same-origin' } :
      { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  } catch { throw new Error('No internet connection. Please try again.'); }
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && data.error === 'sign-in') { showOnly('login'); throw new Error(MESSAGES['sign-in']); }
  if (!res.ok || !data.ok) throw new Error(MESSAGES[data.error] || 'Something went wrong. Please try again.');
  return data;
}

function showOnly(id) {
  for (const k of ['loading', 'setup', 'login', 'app']) $('#' + k).hidden = k !== id;
  $('#signOut').hidden = id !== 'app';
}
function formError(id, msg) { const el = $(id); el.textContent = msg || ''; el.hidden = !msg; }

/* ---------- data ---------- */
const view = { tab: 'farmers', q: '', animal: '', ok: false, farmer: null, page: 0 };
// 0300 1234567 -> 923001234567, the form wa.me links need.
const waNumber = m => { const d = String(m).replace(/\D/g, ''); return d.startsWith('0') ? '92' + d.slice(1) : d; };

function bars(el, rows, label) {
  const max = Math.max(1, ...rows.map(r => r.n));
  el.innerHTML = rows.length ? rows.map(r => `<li><span>${esc(label(r))}</span><span>${r.n}</span><i></i></li>`).join('') : '<li class="empty">No data yet</li>';
  [...el.querySelectorAll('i')].forEach((bar, i) => bar.style.setProperty('--w', Math.round(rows[i].n / max * 100) + '%'));
}
async function loadSummary() {
  const s = await api('/admin/summary'), t = s.totals;
  $('#tiles').innerHTML = [[t.farmers, 'Farmers signed up'], [t.farmersWeek, 'New farmers, 7 days'], [t.calcs, 'Weights calculated'], [t.calcsDay, 'Weights, last 24 hours'], [t.calcsWeek, 'Weights, 7 days'], [t.guestCalcs, 'Guest weights']]
    .map(([n, label]) => `<div class="tile"><b>${Number(n) || 0}</b><span>${label}</span></div>`).join('');
  bars($('#byAnimal'), s.animals, r => ANIMAL[r.animal] || r.animal);
  bars($('#byCity'), s.cities, r => r.city);
}

const farmerRow = r => `<div class="item">
  <div><strong>${esc(r.farm)}</strong><small>${esc(r.owner)} · ${esc(r.city)} · joined ${esc(when(r.created_at))}</small></div>
  <span class="badge">${Number(r.calcs) || 0} weights</span>
  <small class="full">${r.contact_ok ? 'Agreed to be contacted' : 'Did not agree to offers'}${r.animals ? ' · ' + esc(r.animals.split(',').map(a => ANIMAL[a] || a).join(', ')) : ''}</small>
  <div class="acts"><a class="btn" href="tel:${esc(r.mobile.replace(/[^0-9+]/g, ''))}">Call ${esc(r.mobile)}</a>
  <a class="btn" href="https://wa.me/${esc(waNumber(r.mobile))}" target="_blank" rel="noopener">WhatsApp</a>
  <button type="button" data-farmer="${esc(r.id)}" data-name="${esc(r.farm)}">See weights</button></div></div>`;
const calcRow = r => `<div class="item">
  <div><strong>${esc(ANIMAL[r.animal] || r.animal)} · ${esc(r.breed)}</strong>
  <small>${r.guest ? 'Guest' : esc(`${r.farm || ''} · ${r.owner || ''} · ${r.city || ''}`)}</small>
  <small>${r.tag ? 'Tag ' + esc(r.tag) + ' · ' : ''}G ${r.girth} × L ${r.length} cm · ${esc(when(r.created_at))}${r.country ? ' · ' + esc(r.country) : ''}</small></div>
  <span class="w">${Number(r.weight).toFixed(2)} <i>KG</i></span></div>`;

async function loadList(append = false) {
  if (!append) view.page = 0;
  const farmers = view.tab === 'farmers' && !view.farmer;
  const path = farmers ? `/admin/farmers?q=${encodeURIComponent(view.q)}&page=${view.page}${view.animal ? '&animal=' + view.animal : ''}${view.ok ? '&ok=1' : ''}`
    : `/admin/calcs?page=${view.page}${view.farmer ? '&farmer=' + view.farmer.id : ''}${view.tab === 'guests' ? '&guest=1' : ''}`;
  const data = await api(path);
  const html = data.rows.map(farmers ? farmerRow : calcRow).join('');
  const list = $('#list');
  if (append) list.insertAdjacentHTML('beforeend', html); else list.innerHTML = html || '<p class="empty">Nothing here yet.</p>';
  $('#more').hidden = !data.more;
  $('#searchForm').hidden = !farmers; $('#targets').hidden = !farmers;
  $('#filterNote').hidden = !view.farmer;
  if (view.farmer) $('#filterNote span').textContent = 'Weights of ' + view.farmer.name;
}
async function openApp() {
  showOnly('app');
  try { await Promise.all([loadSummary(), loadList()]); } catch (e) { toast(e.message); }
}

/* ---------- events ---------- */
$('#setupForm').addEventListener('submit', async e => {
  e.preventDefault();
  const a = $('#newPw').value, b = $('#newPw2').value;
  if (a.length < 10) return formError('#setupError', MESSAGES['weak-password']);
  if (a !== b) return formError('#setupError', 'The two passwords are not the same.');
  try { await api('/admin/setup', { password: a }); formError('#setupError'); e.target.reset(); openApp(); }
  catch (err) { formError('#setupError', err.message); }
});
$('#loginForm').addEventListener('submit', async e => {
  e.preventDefault();
  try { await api('/admin/login', { password: $('#pw').value }); formError('#loginError'); e.target.reset(); openApp(); }
  catch (err) { formError('#loginError', err.message); }
});
$('#signOut').addEventListener('click', async () => { try { await api('/admin/logout', {}); } catch { /* signed out either way */ } showOnly('login'); });
$('#pwForm').addEventListener('submit', async e => {
  e.preventDefault();
  try { await api('/admin/password', { password: $('#chPw').value }); formError('#pwError'); e.target.reset(); toast('Password changed.'); }
  catch (err) { formError('#pwError', err.message); }
});
for (const b of document.querySelectorAll('[data-tab]')) b.addEventListener('click', () => {
  view.tab = b.dataset.tab; view.farmer = null;
  for (const x of document.querySelectorAll('[data-tab]')) x.setAttribute('aria-pressed', String(x === b));
  loadList().catch(e => toast(e.message));
});
$('#searchForm').addEventListener('submit', e => { e.preventDefault(); view.q = $('#q').value.trim(); loadList().catch(err => toast(err.message)); });
$('#fAnimal').addEventListener('change', e => { view.animal = e.target.value; loadList().catch(err => toast(err.message)); });
$('#fOk').addEventListener('change', e => { view.ok = e.target.checked; loadList().catch(err => toast(err.message)); });
$('#list').addEventListener('click', e => {
  const b = e.target.closest('[data-farmer]'); if (!b) return;
  view.farmer = { id: b.dataset.farmer, name: b.dataset.name };
  loadList().then(() => $('#filterNote').scrollIntoView({ block: 'center' })).catch(err => toast(err.message));
});
$('#clearFilter').addEventListener('click', () => { view.farmer = null; loadList().catch(e => toast(e.message)); });
$('#more').addEventListener('click', () => { view.page++; loadList(true).catch(e => toast(e.message)); });

/* ---------- start ---------- */
try {
  const s = await api('/admin/state');
  if (!s.setup) showOnly('setup'); else if (!s.signedIn) showOnly('login'); else openApp();
} catch (e) { $('#loading').textContent = e.message; }
