// Zinda Wazan backend: collects farmer sign-ups and weight calculations from the
// app into a Cloudflare D1 database, and serves the owner's portal API.
//
// Public (called by the app):   POST /v1/farmer   POST /v1/calc   POST /v1/restore
// Owner portal (cookie session): /admin/*   (the portal pages are static files in ../portal)
//
// The weight is always recalculated here from the shared estimator, so a row in the
// database can never disagree with the app's formula.
import { PROFILES, LIMITS, findBreed, estimateWeight } from '../../js/estimator.js';
import { FILES } from './portal-files.js';

const WORKER_VERSION = '1.0.0';

const APP_ORIGINS = [
  'https://tahirqadri88.github.io',
  'https://wazan.animalhealth.pk',
  'https://zindawazan.web.app',
  'https://zindawazan.firebaseapp.com'
];
const WRITES_PER_HOUR = 60;       // per network address, farmer + calc together
const LOGIN_TRIES = 5;            // wrong passwords per address per 15 minutes
const RESTORE_PER_HOUR = 5;       // restore attempts per network address per hour
const RESTORE_PER_DAY = 20;       // and per 24 hours
const LOGIN_TRIES_ALL = 40;       // wrong passwords from everyone per hour
const SESSION_DAYS = 14;
const PBKDF2_ROUNDS = 100000;
const PAGE = 50;

const now = () => Math.floor(Date.now() / 1000);
const enc = new TextEncoder();
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
const unhex = s => new Uint8Array(s.match(/../g).map(h => parseInt(h, 16)));
const sha256 = async s => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));
const randomHex = n => hex(crypto.getRandomValues(new Uint8Array(n)));
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// Trims, removes control characters and limits the length of anything a stranger sends.
const clean = (v, max) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers } });
}
const fail = (status, error, headers) => json({ ok: false, error }, status, headers);

function allowedOrigin(req, env) {
  const origin = req.headers.get('origin') || '';
  if (APP_ORIGINS.includes(origin)) return origin;
  if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin) && env.ALLOW_LOCALHOST === '1') return origin;
  return null;
}
const cors = origin => ({ 'access-control-allow-origin': origin, 'vary': 'Origin', 'access-control-allow-methods': 'POST, OPTIONS', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400' });

async function readBody(req, limit = 4096) {
  if (!(req.headers.get('content-type') || '').toLowerCase().startsWith('application/json')) return null;
  const text = await req.text();
  if (text.length > limit) return null;
  try { const v = JSON.parse(text); return v && typeof v === 'object' && !Array.isArray(v) ? v : null; } catch { return null; }
}

// Counts an event against a key for a time window. Returns the count including this one.
async function bump(env, key, windowSeconds) {
  const t = now(), slot = Math.floor(t / windowSeconds), k = `${key}:${slot}`;
  const row = await env.DB.prepare('INSERT INTO rate (k, n, exp) VALUES (?1, 1, ?2) ON CONFLICT(k) DO UPDATE SET n = n + 1 RETURNING n')
    .bind(k, (slot + 2) * windowSeconds).first();
  return row?.n ?? 1;
}
const peek = async (env, key, windowSeconds) =>
  (await env.DB.prepare('SELECT n FROM rate WHERE k = ?1').bind(`${key}:${Math.floor(now() / windowSeconds)}`).first())?.n ?? 0;
const addressKey = async req => (await sha256('zw|' + (req.headers.get('cf-connecting-ip') || 'unknown'))).slice(0, 24);

/* ---------- public: the app ---------- */
// Accepts 03XXXXXXXXX, +923XXXXXXXXX, 923XXXXXXXXX, 00923XXXXXXXXX (spaces and dashes allowed); returns the 11 digits or null.
const normMobile = m => { const d = String(m ?? '').replace(/[\s\-()]/g, '').replace(/^\+/, ''); const x = /^(?:0092|92)(3\d{9})$/.exec(d) || /^0(3\d{9})$/.exec(d); return x ? '0' + x[1] : null; };
const showMobile = n => n.slice(0, 4) + ' ' + n.slice(4);

async function saveFarmer(env, b) {
  if (!UUID.test(b.id || '')) return fail(400, 'bad-id');
  const f = { farm: clean(b.farm, 80), owner: clean(b.owner, 80), city: clean(b.city, 60) }, mn = normMobile(clean(b.mobile, 24));
  if (!f.farm || !f.owner || !String(b.mobile ?? '').trim() || !f.city) return fail(400, 'missing-fields');
  if (!mn) return fail(400, 'bad-mobile');
  const t = now(), lang = b.lang === 'ur' ? 'ur' : 'en', ok = b.contactOk === true ? 1 : 0, id = b.id.toLowerCase();   // contact only with a clear yes
  if (!await env.DB.prepare('SELECT 1 x FROM farmers WHERE id = ?1').bind(id).first()) {
    // A new id with a mobile number that already has a farm: the same farmer on a new phone. Update that farm, keep one row.
    const old = await env.DB.prepare('SELECT id FROM farmers WHERE mobile_n = ?1 ORDER BY created_at LIMIT 1').bind(mn).first();
    if (old) {
      await env.DB.batch([
        env.DB.prepare('UPDATE farmers SET farm = ?2, owner = ?3, mobile = ?4, city = ?5, lang = ?6, updated_at = ?7, contact_ok = ?8 WHERE id = ?1').bind(old.id, f.farm, f.owner, showMobile(mn), f.city, lang, t, ok),
        env.DB.prepare('INSERT OR REPLACE INTO aliases (alias_id, farmer_id) VALUES (?1, ?2)').bind(id, old.id)
      ]);
      return null;
    }
  }
  await env.DB.prepare(`INSERT INTO farmers (id, farm, owner, mobile, city, lang, created_at, updated_at, contact_ok, mobile_n) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?7, ?8, ?9)
    ON CONFLICT(id) DO UPDATE SET farm = ?2, owner = ?3, mobile = ?4, city = ?5, lang = ?6, updated_at = ?7, contact_ok = ?8, mobile_n = ?9`)
    .bind(id, f.farm, f.owner, showMobile(mn), f.city, lang, t, ok, mn).run();
  return null;
}

async function saveCalc(env, b, req) {
  if (!UUID.test(b.id || '')) return fail(400, 'bad-id');
  let farmerId = b.farmerId == null ? null : String(b.farmerId).toLowerCase();
  if (farmerId !== null && !UUID.test(farmerId)) return fail(400, 'bad-farmer');
  if (farmerId) farmerId = (await env.DB.prepare('SELECT farmer_id FROM aliases WHERE alias_id = ?1').bind(farmerId).first())?.farmer_id ?? farmerId;   // a new phone's id points to the real farm
  const breed = Object.hasOwn(PROFILES, b.animal) ? findBreed(b.animal, b.breed) : null;
  if (!breed) return fail(400, 'bad-breed');
  const g = Number(b.girth), l = Number(b.length);
  if (!(g >= LIMITS.girth.min && g <= LIMITS.girth.max && l >= LIMITS.length.min && l <= LIMITS.length.max)) return fail(400, 'bad-measurements');
  const weight = Number(estimateWeight(b.animal, breed.key, g, l).toFixed(2));
  const t = now(), clientAt = Number.isFinite(Date.parse(b.at)) ? Math.floor(Date.parse(b.at) / 1000) : t;
  const id = b.id.toLowerCase(), had = await env.DB.prepare('SELECT farmer_id FROM calcs WHERE id = ?1').bind(id).first();
  if (had) {
    // The same id again: a farmer correcting their own record. Anything else is ignored.
    if (farmerId && had.farmer_id === farmerId) await env.DB.prepare('UPDATE calcs SET animal = ?2, breed = ?3, girth = ?4, length = ?5, density = ?6, weight = ?7, tag = ?8 WHERE id = ?1')
      .bind(id, b.animal, breed.key, g, l, breed.d, weight, clean(b.tag, 40)).run();
    return null;
  }
  const res = await env.DB.prepare(`INSERT OR IGNORE INTO calcs (id, farmer_id, guest, animal, breed, girth, length, density, weight, tag, country, client_at, created_at)
    VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13)`)
    .bind(id, farmerId, farmerId ? 0 : 1, b.animal, breed.key, g, l, breed.d, weight, clean(b.tag, 40), clean(req.cf?.country, 2), Math.min(clientAt, t), t).run();
  if (farmerId && res.meta?.changes) await env.DB.prepare('UPDATE farmers SET calcs = calcs + 1, last_calc_at = ?2 WHERE id = ?1').bind(farmerId, t).run();
  return null;
}

// Gets a farm and its saved weights back on a new phone, with the mobile number.
async function restore(req, env, body, origin) {
  const h = cors(origin), mobile = normMobile(body.mobile), who = 'r:' + await addressKey(req);
  if (await bump(env, who + ':h', 3600) > RESTORE_PER_HOUR || await bump(env, who + ':d', 86400) > RESTORE_PER_DAY) return fail(429, 'locked', h);
  if (!mobile) return fail(400, 'bad-mobile', h);
  const hit = await env.DB.prepare('SELECT id, farm, owner, mobile, city, lang, contact_ok FROM farmers WHERE mobile_n = ?1 ORDER BY created_at LIMIT 1').bind(mobile).first();
  if (!hit) return fail(404, 'not-found', h);
  const calcs = (await env.DB.prepare('SELECT id, animal, breed, girth, length, density, weight, tag, client_at FROM calcs WHERE farmer_id = ?1 ORDER BY client_at DESC LIMIT 200').bind(hit.id).all()).results
    .map(c => ({ id: c.id, animal: c.animal, breed: c.breed, girth: c.girth, length: c.length, density: c.density, weight: c.weight, tag: c.tag, at: new Date(c.client_at * 1000).toISOString() }));
  return json({ ok: true, farmer: { id: hit.id, farm: hit.farm, owner: hit.owner, mobile: hit.mobile, city: hit.city, lang: hit.lang, contactOk: hit.contact_ok === 1 }, calcs }, 200, h);
}

async function publicApi(req, env, path) {
  const origin = allowedOrigin(req, env);
  if (!origin) return fail(403, 'origin');
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(origin) });
  if (req.method !== 'POST') return fail(405, 'method', cors(origin));
  const body = await readBody(req);
  if (!body) return fail(400, 'bad-body', cors(origin));
  if (path === '/v1/restore') return restore(req, env, body, origin);
  if (await bump(env, 'w:' + await addressKey(req), 3600) > WRITES_PER_HOUR) return fail(429, 'slow-down', cors(origin));
  const bad = path === '/v1/farmer' ? await saveFarmer(env, body) : await saveCalc(env, body, req);
  if (bad) { for (const [k, v] of Object.entries(cors(origin))) bad.headers.set(k, v); return bad; }
  return json({ ok: true }, 200, cors(origin));
}

/* ---------- owner portal ---------- */
async function hashPassword(password, saltHex) {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: unhex(saltHex), iterations: PBKDF2_ROUNDS }, key, 256));
}
function sameText(a, b) { // constant-time comparison of two hex strings
  if (a.length !== b.length) return false;
  let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
const getSetting = async (env, k) => (await env.DB.prepare('SELECT v FROM settings WHERE k = ?1').bind(k).first())?.v ?? null;
const cookieOf = req => (req.headers.get('cookie') || '').match(/(?:^|;\s*)zw_session=([0-9a-f]{64})/)?.[1] || null;
const sessionCookie = (token, maxAge) => `zw_session=${token}; Path=/admin; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`;

async function signedIn(req, env) {
  const token = cookieOf(req); if (!token) return false;
  const row = await env.DB.prepare('SELECT exp FROM sessions WHERE token_hash = ?1').bind(await sha256(token)).first();
  return Boolean(row && row.exp > now());
}
async function startSession(env) {
  const token = randomHex(32), t = now();
  await env.DB.batch([
    env.DB.prepare('DELETE FROM sessions WHERE exp < ?1').bind(t),
    env.DB.prepare('DELETE FROM rate WHERE exp < ?1').bind(t),
    env.DB.prepare('INSERT INTO sessions (token_hash, exp) VALUES (?1, ?2)').bind(await sha256(token), t + SESSION_DAYS * 86400)
  ]);
  return json({ ok: true }, 200, { 'set-cookie': sessionCookie(token, SESSION_DAYS * 86400) });
}
const goodPassword = p => typeof p === 'string' && p.length >= 10 && p.length <= 200;

const csvCell = v => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replaceAll('"', '""') + '"'; };
const iso = t => t ? new Date(t * 1000).toISOString() : '';
function csv(name, head, rows) {
  const body = '﻿' + [head, ...rows].map(r => r.map(csvCell).join(',')).join('\r\n');
  return new Response(body, { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="${name}"`, 'cache-control': 'no-store' } });
}
const like = q => '%' + q.replace(/[\\%_]/g, c => '\\' + c) + '%';

async function adminApi(req, env, url) {
  const path = url.pathname, post = req.method === 'POST';
  // The portal lives on this same address, so anything else calling it is refused.
  if (post && req.headers.get('origin') !== url.origin) return fail(403, 'origin');
  if (!post && req.method !== 'GET') return fail(405, 'method');
  const hasPassword = Boolean(await getSetting(env, 'pw_hash'));

  if (path === '/admin/state') return json({ ok: true, setup: hasPassword, signedIn: hasPassword && await signedIn(req, env), version: WORKER_VERSION });

  if (path === '/admin/setup' && post) {
    if (hasPassword) return fail(409, 'already-set');
    const b = await readBody(req);
    if (!b || !goodPassword(b.password)) return fail(400, 'weak-password');
    const salt = randomHex(16), hash = await hashPassword(b.password, salt);
    // "OR IGNORE" on the hash row means two people racing here cannot both win.
    const res = await env.DB.prepare("INSERT OR IGNORE INTO settings (k, v) VALUES ('pw_hash', ?1)").bind(hash).run();
    if (!res.meta?.changes) return fail(409, 'already-set');
    await env.DB.prepare("INSERT OR REPLACE INTO settings (k, v) VALUES ('pw_salt', ?1)").bind(salt).run();
    return startSession(env);
  }

  if (path === '/admin/login' && post) {
    if (!hasPassword) return fail(409, 'not-set');
    const who = 'l:' + await addressKey(req);
    if (await peek(env, who, 900) >= LOGIN_TRIES || await peek(env, 'l:all', 3600) >= LOGIN_TRIES_ALL) return fail(429, 'locked');
    const b = await readBody(req);
    const ok = b && typeof b.password === 'string' && b.password.length <= 200 &&
      sameText(await hashPassword(b.password, await getSetting(env, 'pw_salt')), await getSetting(env, 'pw_hash'));
    if (!ok) { await bump(env, who, 900); await bump(env, 'l:all', 3600); return fail(401, 'wrong-password'); }
    return startSession(env);
  }

  if (!hasPassword || !await signedIn(req, env)) return fail(401, 'sign-in');

  if (path === '/admin/logout' && post) {
    await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?1').bind(await sha256(cookieOf(req))).run();
    return json({ ok: true }, 200, { 'set-cookie': sessionCookie('', 0) });
  }
  if (path === '/admin/password' && post) {
    const b = await readBody(req);
    if (!b || !goodPassword(b.password)) return fail(400, 'weak-password');
    const salt = randomHex(16);
    await env.DB.batch([
      env.DB.prepare("INSERT OR REPLACE INTO settings (k, v) VALUES ('pw_hash', ?1)").bind(await hashPassword(b.password, salt)),
      env.DB.prepare("INSERT OR REPLACE INTO settings (k, v) VALUES ('pw_salt', ?1)").bind(salt),
      env.DB.prepare('DELETE FROM sessions')
    ]);
    return startSession(env);
  }

  if (path === '/admin/summary') {
    const day = now() - 86400, week = now() - 7 * 86400;
    const [totals, animals, cities] = await env.DB.batch([
      env.DB.prepare(`SELECT (SELECT COUNT(*) FROM farmers) farmers, (SELECT COUNT(*) FROM farmers WHERE created_at > ?2) farmersWeek,
        (SELECT COUNT(*) FROM calcs) calcs, (SELECT COUNT(*) FROM calcs WHERE created_at > ?1) calcsDay,
        (SELECT COUNT(*) FROM calcs WHERE created_at > ?2) calcsWeek, (SELECT COUNT(*) FROM calcs WHERE guest = 1) guestCalcs`).bind(day, week),
      env.DB.prepare('SELECT animal, COUNT(*) n FROM calcs GROUP BY animal ORDER BY n DESC'),
      env.DB.prepare('SELECT city, COUNT(*) n FROM farmers GROUP BY city COLLATE NOCASE ORDER BY n DESC LIMIT 8')
    ]);
    return json({ ok: true, totals: totals.results[0], animals: animals.results, cities: cities.results });
  }

  const page = Math.max(0, Math.min(10000, parseInt(url.searchParams.get('page') || '0', 10) || 0));
  const q = clean(url.searchParams.get('q'), 60);

  if (path === '/admin/farmers') {
    // Filters for targeted contact: an animal the farmer has weighed, and whether they agreed to be contacted.
    const animal = url.searchParams.get('animal') || '', okOnly = url.searchParams.get('ok') === '1';
    if (animal && !Object.hasOwn(PROFILES, animal)) return fail(400, 'bad-animal');
    const where = [q ? "(farm LIKE ?1 ESCAPE '\\' OR owner LIKE ?1 ESCAPE '\\' OR mobile LIKE ?1 ESCAPE '\\' OR city LIKE ?1 ESCAPE '\\')" : '?1 IS NOT NULL',
      animal ? 'EXISTS (SELECT 1 FROM calcs c WHERE c.farmer_id = farmers.id AND c.animal = ?4)' : '?4 IS NOT NULL', okOnly ? 'contact_ok = 1' : '1 = 1'].join(' AND ');
    const rows = await env.DB.prepare(`SELECT id, farm, owner, mobile, city, lang, calcs, contact_ok, created_at, last_calc_at,
      (SELECT GROUP_CONCAT(DISTINCT animal) FROM calcs c WHERE c.farmer_id = farmers.id) animals FROM farmers WHERE ${where} ORDER BY created_at DESC LIMIT ?2 OFFSET ?3`)
      .bind(q ? like(q) : '', PAGE + 1, page * PAGE, animal).all();
    return json({ ok: true, rows: rows.results.slice(0, PAGE), more: rows.results.length > PAGE });
  }
  if (path === '/admin/calcs') {
    const farmer = url.searchParams.get('farmer');
    if (farmer && !UUID.test(farmer)) return fail(400, 'bad-farmer');
    const guest = url.searchParams.get('guest') === '1';
    const where = farmer ? 'WHERE c.farmer_id = ?1' : guest ? 'WHERE c.guest = 1 AND ?1 IS NOT NULL' : 'WHERE ?1 IS NOT NULL';
    const rows = await env.DB.prepare(`SELECT c.id, c.farmer_id, c.guest, c.animal, c.breed, c.girth, c.length, c.density, c.weight, c.tag, c.country, c.created_at,
      f.farm, f.owner, f.mobile, f.city FROM calcs c LEFT JOIN farmers f ON f.id = c.farmer_id ${where} ORDER BY c.created_at DESC LIMIT ?2 OFFSET ?3`)
      .bind(farmer ? farmer.toLowerCase() : '', PAGE + 1, page * PAGE).all();
    return json({ ok: true, rows: rows.results.slice(0, PAGE), more: rows.results.length > PAGE });
  }
  if (path === '/admin/export/farmers.csv') {
    const rows = await env.DB.prepare('SELECT f.created_at, f.farm, f.owner, f.mobile, f.city, f.lang, f.contact_ok, f.calcs, f.last_calc_at, (SELECT GROUP_CONCAT(DISTINCT animal) FROM calcs c WHERE c.farmer_id = f.id) animals FROM farmers f ORDER BY created_at DESC LIMIT 20000').all();
    return csv('zinda-wazan-farmers.csv', ['Joined', 'Farm', 'Owner', 'Mobile', 'City', 'Language', 'Agreed to be contacted', 'Animals weighed', 'Calculations', 'Last calculation'],
      rows.results.map(r => [iso(r.created_at), r.farm, r.owner, r.mobile, r.city, r.lang, r.contact_ok ? 'yes' : 'no', r.animals || '', r.calcs, iso(r.last_calc_at)]));
  }
  if (path === '/admin/export/calcs.csv') {
    const rows = await env.DB.prepare(`SELECT c.*, f.farm, f.owner, f.mobile, f.city FROM calcs c LEFT JOIN farmers f ON f.id = c.farmer_id ORDER BY c.created_at DESC LIMIT 20000`).all();
    return csv('zinda-wazan-calculations.csv', ['Date', 'Guest', 'Farm', 'Owner', 'Mobile', 'City', 'Tag ID', 'Animal', 'Breed', 'Divisor (D)', 'Girth (cm)', 'Length (cm)', 'Live weight (kg)', 'Country'],
      rows.results.map(r => [iso(r.created_at), r.guest ? 'yes' : 'no', r.farm, r.owner, r.mobile, r.city, r.tag, r.animal, r.breed, r.density, r.girth, r.length, r.weight, r.country]));
  }
  return fail(404, 'not-found');
}

// The portal pages, packed into src/portal-files.js by build-portal.mjs.
const PORTAL_HEADERS = {
  'content-security-policy': "default-src 'self'; img-src 'self'; style-src 'self'; script-src 'self'; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
  'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY', 'referrer-policy': 'no-referrer', 'x-robots-tag': 'noindex, nofollow', 'cache-control': 'no-cache'
};
function portalFile(req, path) {
  const file = FILES[path === '/' ? '/index.html' : path];
  if (!file || (req.method !== 'GET' && req.method !== 'HEAD')) return fail(404, 'not-found');
  const bytes = Uint8Array.from(atob(file[1]), c => c.charCodeAt(0));
  return new Response(req.method === 'HEAD' ? null : bytes, { headers: { 'content-type': file[0], ...PORTAL_HEADERS } });
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    try {
      if (url.pathname === '/v1/farmer' || url.pathname === '/v1/calc' || url.pathname === '/v1/restore') return await publicApi(req, env, url.pathname);
      if (url.pathname.startsWith('/admin/')) return await adminApi(req, env, url);
      if (url.pathname === '/v1/health') return json({ ok: true, version: WORKER_VERSION });
      return portalFile(req, url.pathname);
    } catch (e) {
      console.error(e?.stack || String(e));
      return fail(500, 'server');
    }
  }
};
