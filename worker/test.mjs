// Tests the Worker against a real SQLite database in memory (no install needed).
// Run: node worker/test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import worker from './src/index.js';

// The small part of Cloudflare's D1 interface the Worker uses.
function fakeD1() {
  const db = new DatabaseSync(':memory:');
  db.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
  const stmt = (sql, args = []) => ({
    bind: (...a) => stmt(sql, a),
    run: async () => { const r = db.prepare(sql).run(...args); return { meta: { changes: Number(r.changes) } }; },
    all: async () => ({ results: db.prepare(sql).all(...args) }),
    first: async () => db.prepare(sql).get(...args) ?? null,
    _run: () => /^\s*(select|with)/i.test(sql) ? { results: db.prepare(sql).all(...args) } : { results: [], meta: { changes: Number(db.prepare(sql).run(...args).changes) } }
  });
  return { prepare: sql => stmt(sql), batch: async list => list.map(s => s._run()), raw: db };
}

const APP = 'https://tahirqadri88.github.io', HOST = 'https://zw.example.workers.dev';
const env = { DB: fakeD1() };
const call = (path, { method = 'GET', body, origin, cookie, ip = '1.1.1.1' } = {}) => worker.fetch(new Request(HOST + path, {
  method, body: body === undefined ? undefined : JSON.stringify(body),
  headers: { ...(body !== undefined && { 'content-type': 'application/json' }), ...(origin && { origin }), ...(cookie && { cookie }), 'cf-connecting-ip': ip }
}), env);
const FARMER = '11111111-1111-4111-8111-111111111111', CALC = '22222222-2222-4222-8222-222222222222';
const farmer = { id: FARMER, farm: 'Test Farm', owner: 'Test Owner', mobile: '0300 0000000', city: 'Karachi', lang: 'ur', contactOk: true };
const calc = { id: CALC, farmerId: FARMER, animal: 'buffalo', breed: 'nili-ravi', girth: 180, length: 160, weight: 1, tag: 'A-1', at: new Date().toISOString() };

test('the app can save a farmer and a calculation; the weight is recalculated here', async () => {
  assert.equal((await call('/v1/farmer', { method: 'POST', body: farmer, origin: APP })).status, 200);
  const r = await call('/v1/calc', { method: 'POST', body: calc, origin: APP });
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('access-control-allow-origin'), APP);
  const row = env.DB.raw.prepare('SELECT * FROM calcs').get();
  assert.equal(row.weight, 498.46); assert.equal(row.density, 10400); assert.equal(row.guest, 0);
  assert.equal(env.DB.raw.prepare('SELECT calcs FROM farmers').get().calcs, 1);
});

test('sending the same calculation twice does not count twice', async () => {
  await call('/v1/calc', { method: 'POST', body: calc, origin: APP });
  assert.equal(env.DB.raw.prepare('SELECT COUNT(*) n FROM calcs').get().n, 1);
  assert.equal(env.DB.raw.prepare('SELECT calcs FROM farmers').get().calcs, 1);
});

test('a farmer can correct a saved record; nobody else can change it', async () => {
  await call('/v1/calc', { method: 'POST', body: { ...calc, girth: 170, tag: 'A-2' }, origin: APP });
  let row = env.DB.raw.prepare('SELECT * FROM calcs WHERE id = ?').get(CALC);
  assert.equal(row.girth, 170); assert.equal(row.tag, 'A-2'); assert.equal(row.weight, 444.62);
  await call('/v1/calc', { method: 'POST', body: { ...calc, girth: 150, farmerId: null }, origin: APP });
  await call('/v1/calc', { method: 'POST', body: { ...calc, girth: 150, farmerId: '44444444-4444-4444-8444-444444444444' }, origin: APP });
  assert.equal(env.DB.raw.prepare('SELECT girth FROM calcs WHERE id = ?').get(CALC).girth, 170);
  await call('/v1/calc', { method: 'POST', body: calc, origin: APP });
  row = env.DB.raw.prepare('SELECT * FROM calcs WHERE id = ?').get(CALC);
  assert.equal(row.weight, 498.46); assert.equal(row.tag, 'A-1');
  assert.equal(env.DB.raw.prepare('SELECT COUNT(*) n FROM calcs').get().n, 1);
  assert.equal(env.DB.raw.prepare('SELECT calcs FROM farmers').get().calcs, 1);
});

test('a guest calculation is stored without a farmer', async () => {
  const r = await call('/v1/calc', { method: 'POST', body: { ...calc, id: '33333333-3333-4333-8333-333333333333', farmerId: null }, origin: APP });
  assert.equal(r.status, 200);
  assert.equal(env.DB.raw.prepare('SELECT COUNT(*) n FROM calcs WHERE guest = 1').get().n, 1);
});

test('bad input and strangers are refused', async () => {
  assert.equal((await call('/v1/calc', { method: 'POST', body: calc, origin: 'https://evil.example' })).status, 403);
  assert.equal((await call('/v1/calc', { method: 'POST', body: calc })).status, 403);
  assert.equal((await call('/v1/calc', { method: 'POST', body: { ...calc, id: 'x' }, origin: APP })).status, 400);
  assert.equal((await call('/v1/calc', { method: 'POST', body: { ...calc, girth: 9999 }, origin: APP })).status, 400);
  assert.equal((await call('/v1/calc', { method: 'POST', body: { ...calc, animal: 'constructor' }, origin: APP })).status, 400);
  assert.equal((await call('/v1/farmer', { method: 'POST', body: { ...farmer, mobile: '<script>' }, origin: APP })).status, 400);
  assert.equal((await call('/v1/farmer', { method: 'POST', body: { ...farmer, city: '' }, origin: APP })).status, 400);
});

test('one address cannot flood the database', async () => {
  let last;
  for (let i = 0; i < 70; i++) last = await call('/v1/farmer', { method: 'POST', body: farmer, origin: APP, ip: '9.9.9.9' });
  assert.equal(last.status, 429);
});

let cookie;
test('the portal is closed until a password is set, and only once', async () => {
  assert.equal((await call('/admin/summary')).status, 401);
  assert.equal((await call('/admin/farmers')).status, 401);
  assert.equal((await call('/admin/export/farmers.csv')).status, 401);
  assert.deepEqual({ ...(await (await call('/admin/state')).json()), version: 0 }, { ok: true, setup: false, signedIn: false, version: 0 });
  assert.equal((await call('/admin/setup', { method: 'POST', body: { password: 'short' }, origin: HOST })).status, 400);
  assert.equal((await call('/admin/setup', { method: 'POST', body: { password: 'a-long-test-password' }, origin: APP })).status, 403);
  const r = await call('/admin/setup', { method: 'POST', body: { password: 'a-long-test-password' }, origin: HOST });
  assert.equal(r.status, 200);
  const set = r.headers.get('set-cookie');
  assert.match(set, /HttpOnly; Secure; SameSite=Strict/);
  cookie = set.split(';')[0];
  assert.equal((await call('/admin/setup', { method: 'POST', body: { password: 'another-long-password' }, origin: HOST })).status, 409);
  assert.doesNotMatch(env.DB.raw.prepare("SELECT v FROM settings WHERE k = 'pw_hash'").get().v, /test-password/);
});

test('signed in, the owner sees the data', async () => {
  const s = await (await call('/admin/summary', { cookie })).json();
  assert.equal(s.totals.farmers, 1); assert.equal(s.totals.calcs, 2); assert.equal(s.totals.guestCalcs, 1);
  const f = await (await call('/admin/farmers?q=karachi', { cookie })).json();
  assert.equal(f.rows.length, 1); assert.equal(f.rows[0].mobile, '0300 0000000');
  assert.equal((await (await call('/admin/farmers?q=%25zzz', { cookie })).json()).rows.length, 0);
  assert.equal(f.rows[0].contact_ok, 1); assert.equal(f.rows[0].animals, 'buffalo');
  assert.equal((await (await call('/admin/farmers?animal=buffalo&ok=1', { cookie })).json()).rows.length, 1);
  assert.equal((await (await call('/admin/farmers?animal=goat', { cookie })).json()).rows.length, 0);
  assert.equal((await call('/admin/farmers?animal=dragon', { cookie })).status, 400);
  const c = await (await call(`/admin/calcs?farmer=${FARMER}`, { cookie })).json();
  assert.equal(c.rows.length, 1); assert.equal(c.rows[0].farm, 'Test Farm');
  assert.equal((await (await call('/admin/calcs?guest=1', { cookie })).json()).rows.length, 1);
  const file = await call('/admin/export/calcs.csv', { cookie });
  assert.match(file.headers.get('content-type'), /text\/csv/);
  assert.match(await file.text(), /498\.46/);
});

test('a wrong or made-up session does not get in; wrong passwords lock the door', async () => {
  assert.equal((await call('/admin/summary', { cookie: 'zw_session=' + 'a'.repeat(64) })).status, 401);
  for (let i = 0; i < 5; i++) assert.equal((await call('/admin/login', { method: 'POST', body: { password: 'wrong-password-x' }, origin: HOST, ip: '7.7.7.7' })).status, 401);
  assert.equal((await call('/admin/login', { method: 'POST', body: { password: 'a-long-test-password' }, origin: HOST, ip: '7.7.7.7' })).status, 429);
  const ok = await call('/admin/login', { method: 'POST', body: { password: 'a-long-test-password' }, origin: HOST, ip: '8.8.8.8' });
  assert.equal(ok.status, 200);
});

test('sign out ends the session', async () => {
  assert.equal((await call('/admin/logout', { method: 'POST', body: {}, origin: HOST, cookie })).status, 200);
  assert.equal((await call('/admin/summary', { cookie })).status, 401);
});
