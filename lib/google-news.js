// R135 — one door to Google News, for /api/feed and the wide scan in /api/discover. Google refuses (429) when it is asked
// for many addresses at once or for the same one again and again, so:
//   - an answer stands for FRESH_MS and is not asked for again (this instance's memory first, then Vercel's runtime cache,
//     which every instance shares; free on this plan, and without it the memory alone does the job)
//   - the same address asked twice at the same time is one request; at most AT_ONCE requests run together
//   - after a refusal or a timeout nothing is asked for a short while where an older answer is there
//   - refused or failed → the last good answer, up to KEEP_MS old, with the time it was really fetched
export const FRESH_MS = 5 * 60e3, KEEP_MS = 6 * 3600e3, AT_ONCE = 4, REST_MS = 60e3;
const STORE_WAIT_MS = 300, MEM_MAX = 200;
export const isGoogle = u => /^https?:\/\/news\.google\.com\//i.test(String(u || ''));

let store; // { get, set, later } or null
async function runtimeStore() {
  if (store !== undefined) return store;
  try { const { getCache, waitUntil } = await import('@vercel/functions'), c = getCache({ namespace: 'newshub-gnews-1' }); store = { get: k => c.get(k), set: (k, v) => c.set(k, v, { ttl: KEEP_MS / 1000, name: 'google-news' }), later: waitUntil }; } catch { store = null; }
  return store;
}
const mem = new Map(), empty = new Map(), flying = new Map(); let restUntil = 0, running = 0; const waiting = [];
export function __reset(s) { mem.clear(); empty.clear(); flying.clear(); restUntil = 0; running = 0; waiting.length = 0; store = s; }
const capped = (p, ms) => { let t; return Promise.race([p, new Promise(r => { t = setTimeout(() => r(null), ms); })]).finally(() => clearTimeout(t)); };
const slot = () => (running < AT_ONCE ? (running++, Promise.resolve()) : new Promise(r => waiting.push(r)));
const free = () => { const n = waiting.shift(); if (n) n(); else running--; };
const put = (k, v) => { mem.delete(k); mem.set(k, v); if (mem.size > MEM_MAX) mem.delete(mem.keys().next().value); };

async function lastGood(k, now) {
  let r = mem.get(k);
  if (!r || now() - r.at >= FRESH_MS) { const s = await runtimeStore(); if (s) { const o = await capped(Promise.resolve().then(() => s.get(k)).catch(() => null), STORE_WAIT_MS); if (o && Array.isArray(o.items) && o.items.length && (!r || o.at > r.at)) put(k, r = { ...o, shared: true }); } }
  return r && now() - r.at < KEEP_MS ? r : null;
}
// get() → { ok, items } | { ok: false, status, err }. → { items, at, stale?, status, err?, via }; never throws.
// via: where the answer came from (google, memory, shared, old), so the live site can be checked from outside
export function askGoogle(url, get, { kind = 'feed', now = () => Date.now() } = {}) {
  const k = `${kind}:${url}`; if (flying.has(k)) return flying.get(k);
  const p = ask(k, get, now).finally(() => { if (flying.get(k) === p) flying.delete(k); }); flying.set(k, p); return p;
}
async function ask(k, get, now) {
  const had = await lastGood(k, now), old = why => ({ items: had.items, at: had.at, stale: true, status: 200, via: 'old', ...why });
  if (had && now() - had.at < FRESH_MS) return { items: had.items, at: had.at, status: 200, via: had.shared ? 'shared' : 'memory' };
  if (empty.has(k) && now() - empty.get(k) < FRESH_MS) return { items: [], status: 200 };
  if (had && now() < restUntil) return old();
  await slot();
  let r; try { if (had && now() < restUntil) return old(); r = await get(); } catch { r = { ok: false, status: 0, err: 'network' }; } finally { free(); }
  if (r.ok) {
    if (!(r.items || []).length) { empty.set(k, now()); if (empty.size > MEM_MAX) empty.delete(empty.keys().next().value); return { items: [], status: 200 }; }
    const v = { at: now(), items: r.items }; put(k, v); empty.delete(k);
    const s = await runtimeStore(); if (s) { const w = Promise.resolve().then(() => s.set(k, v)).catch(() => {}); if (s.later) { try { s.later(w); } catch { /* memory has it */ } } }
    return { items: v.items, at: v.at, status: 200, via: 'google' };
  }
  if (r.status === 429 || r.status === 503 || r.err === 'timeout') restUntil = now() + REST_MS;
  return had ? old({ err: r.err, status: r.status }) : { items: [], status: r.status || 0, err: r.err || 'network' };
}
