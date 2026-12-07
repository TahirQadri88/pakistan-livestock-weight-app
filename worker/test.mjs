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

const RF = '55555555-5555-4555-8555-555555555555', RC = '66666666-6666-4666-8666-666666666666', RF2 = '77777777-7777-4777-8777-777777777777';
const rfarmer = { id: RF, farm: 'Restore Farm', owner: 'Restore Owner', mobile: '0311-1234567', city: 'Lahore', lang: 'en', contactOk: false };
const post = (path, body, o = {}) => call(path, { method: 'POST', body, origin: APP, ip: '2.2.2.2', ...o });
const restore = (mobile, o = {}) => post('/v1/restore', { mobile }, o);
const farmers = () => env.DB.raw.prepare('SELECT COUNT(*) n FROM farmers').get().n;

test('the mobile number must be a valid Pakistani mobile; it is stored as 03XX XXXXXXX', async () => {
  for (const m of ['12345', '0211 1234567', '0311 123456', '0311 12345678', '+92 21 1234567', '+12', '+1234567890123456', 'abc']) assert.equal((await post('/v1/farmer', { ...rfarmer, mobile: m })).status, 400, m);
  assert.equal((await post('/v1/farmer', { ...rfarmer, mobile: '' })).status, 400);
  assert.equal((await post('/v1/farmer', { ...rfarmer, mobile: '+92 311 1234567' })).status, 200);
  const row = env.DB.raw.prepare('SELECT * FROM farmers WHERE id = ?').get(RF);
  assert.equal(row.mobile, '0311 1234567'); assert.equal(row.mobile_n, '03111234567');
  assert.equal((await post('/v1/farmer', { ...rfarmer, mobile: '00923111234567' })).status, 200);
  assert.equal(farmers(), 2);
  await post('/v1/calc', { ...calc, id: RC, farmerId: RF, tag: 'R-1' });
});

test('the same mobile number on a new id keeps one farm and points the new id to it', async () => {
  const r = await post('/v1/farmer', { ...rfarmer, id: RF2, farm: 'Renamed Farm', mobile: '923111234567' });
  assert.equal(r.status, 200); assert.equal(farmers(), 2);
  assert.equal(env.DB.raw.prepare('SELECT farm FROM farmers WHERE id = ?').get(RF).farm, 'Renamed Farm');
  assert.equal(env.DB.raw.prepare('SELECT farmer_id FROM aliases WHERE alias_id = ?').get(RF2).farmer_id, RF);
  const C2 = '88888888-8888-4888-8888-888888888888';
  assert.equal((await post('/v1/calc', { ...calc, id: C2, farmerId: RF2, tag: 'R-2' })).status, 200);
  const row = env.DB.raw.prepare('SELECT farmer_id, guest FROM calcs WHERE id = ?').get(C2);
  assert.equal(row.farmer_id, RF); assert.equal(row.guest, 0);
  await post('/v1/calc', { ...calc, id: C2, farmerId: RF2, tag: 'R-2' });
  assert.equal(env.DB.raw.prepare('SELECT calcs FROM farmers WHERE id = ?').get(RF).calcs, 2);
  await post('/v1/calc', { ...calc, id: C2, farmerId: RF2, girth: 170, tag: 'R-3' });   // the owner (by alias) may correct it
  assert.equal(env.DB.raw.prepare('SELECT tag FROM calcs WHERE id = ?').get(C2).tag, 'R-3');
});

test('restore finds a farm by mobile number only; a stranger origin is refused', async () => {
  const ip = '3.3.3.3';
  assert.equal((await restore('0399 0000000', { ip })).status, 404);
  assert.equal((await restore('12345', { ip })).status, 400);
  assert.equal((await restore('0311 1234567', { origin: 'https://evil.example', ip })).status, 403);
  const r = await restore('+92 311 1234567', { ip });
  assert.equal(r.status, 200);
  const d = await r.json();
  assert.equal(d.farmer.id, RF); assert.equal(d.farmer.farm, 'Renamed Farm'); assert.equal(d.farmer.mobile, '0311 1234567'); assert.equal(d.farmer.contactOk, false);
  assert.equal(d.calcs.length, 2); assert.ok(d.calcs.some(c => c.id === RC && c.tag === 'R-1' && c.weight === 498.46));
  assert.ok(!Number.isNaN(Date.parse(d.calcs[0].at)));
});

test('restore is limited to 5 tries per hour from one address', async () => {
  for (let i = 0; i < 5; i++) assert.equal((await restore('0399 0000000', { ip: '4.4.4.4' })).status, 404);
  assert.equal((await restore('0311 1234567', { ip: '4.4.4.4' })).status, 429);
});

const FF = 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa', FF2 = 'bbbbbbbb-2222-4222-8222-bbbbbbbbbbbb';
const ffarmer = { id: FF, farm: 'Gulf Farm', owner: 'Gulf Owner', mobile: '+971 50 123 4567', city: 'Dubai', lang: 'en', contactOk: true };

test('numbers from other countries are kept as +digits; Pakistani numbers keep the 03 form', async () => {
  assert.equal((await post('/v1/farmer', ffarmer)).status, 200);
  let row = env.DB.raw.prepare('SELECT mobile, mobile_n FROM farmers WHERE id = ?').get(FF);
  assert.equal(row.mobile, '+971501234567'); assert.equal(row.mobile_n, '+971501234567');
  assert.equal((await post('/v1/farmer', { ...ffarmer, mobile: '00971501234567' })).status, 200);
  assert.equal(env.DB.raw.prepare('SELECT mobile FROM farmers WHERE id = ?').get(FF).mobile, '+971501234567');
  assert.equal((await post('/v1/farmer', { ...ffarmer, id: FF2, farm: 'Gulf Farm 2' })).status, 200);   // same number, new id: one farm
  assert.equal(env.DB.raw.prepare("SELECT COUNT(*) n FROM farmers WHERE mobile_n = '+971501234567'").get().n, 1);
  assert.equal(env.DB.raw.prepare('SELECT farmer_id FROM aliases WHERE alias_id = ?').get(FF2).farmer_id, FF);
  assert.equal((await post('/v1/farmer', { ...ffarmer, id: '99999999-3333-4333-8333-999999999999', mobile: '+92 300 0000001' })).status, 200);
  assert.equal(env.DB.raw.prepare('SELECT mobile, mobile_n FROM farmers WHERE id = ?').get('99999999-3333-4333-8333-999999999999').mobile_n, '03000000001');
  env.DB.raw.prepare('DELETE FROM farmers WHERE id = ?').run('99999999-3333-4333-8333-999999999999');
  const r = await restore('+971 50 123 4567', { ip: '5.5.5.5' });
  assert.equal(r.status, 200); assert.equal((await r.json()).farmer.id, FF);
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
  assert.equal(s.totals.farmers, 3); assert.equal(s.totals.calcs, 4); assert.equal(s.totals.guestCalcs, 1);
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
