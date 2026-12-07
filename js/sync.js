// Sends farmer sign-ups and weight calculations to the Khyber Traders backend
// (worker/ in this repository). Everything is queued on the phone first, so a
// weak or missing connection never blocks the farmer: the queue is sent later.
export const API = 'https://zinda-wazan.animalhealthpk.workers.dev';   // the Cloudflare Worker in worker/; empty = sending is off

const KEY = 'plw-outbox', MAX = 40;
const read = () => { try { const a = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(a) ? a : []; } catch { return []; } };
const write = list => { try { localStorage.setItem(KEY, JSON.stringify(list.slice(-MAX))); } catch { /* storage unavailable */ } };

export function uuid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map(x => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

let busy = false;
export async function flush() {
  if (!API || busy || !navigator.onLine) return;
  busy = true;
  try {
    for (let list = read(); list.length; list = read()) {
      const item = list[0];
      let res;
      try { res = await fetch(API + item.p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(item.b), keepalive: true }); }
      catch { break; }                                       // offline: try again later
      if (res.status === 429 || res.status >= 500) break;     // busy server: try again later
      write(read().filter(x => x.b.id !== item.b.id || x.p !== item.p));   // sent, or refused for good
    }
  } finally { busy = false; }
}
export function send(path, body) {
  if (!API) return;
  write([...read().filter(x => !(x.p === path && x.b.id === body.id)), { p: path, b: body }]);
  flush();
}
if (API) {
  window.addEventListener('online', flush);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') flush(); });
}

// One direct request (not queued): returns {status, data}; throws when there is no connection or it takes longer than `ms`.
export async function ask(path, body, ms = 15000) {
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), ms);
  try {
    const res = await fetch(API + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: ctl.signal });
    return { status: res.status, data: await res.json().catch(() => ({})) };
  } finally { clearTimeout(timer); }
}
