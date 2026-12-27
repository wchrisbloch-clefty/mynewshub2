// R135 — easier on Google News. The booth, Dec 25: 55 refusals (429) and 91 timeouts in 78 minutes. The real /api/feed and
// /api/discover handlers against a pretend Google; the real client reader on top. Node only. Fails on ed457f8.
import { readdirSync } from 'node:fs';
import * as G from '../../lib/google-news.js';
import feed from '../../api/feed.js';
import discover from '../../api/discover.js';
import { makeBatchFetch, makeProxyFetch, loadCategory, gnewsFallback, __forgetAsked, __resetResilience } from '../../src/modules/feed-fetch/index.js';
import { createLastGood } from '../../src/modules/source-health/lastGood.js';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const realNow = Date.now; let skew = 0; Date.now = () => realNow() + skew; const quiet = console.error; console.error = () => {};
globalThis.localStorage = { _m: {}, getItem(k) { return this._m[k] ?? null; }, setItem(k, v) { this._m[k] = String(v); }, removeItem(k) { delete this._m[k]; } };
// a pretend Google
let mode = 'ok', asked = [], now = 0, most = 0;
const rss = u => `<rss><channel>${[1, 2, 3].map(i => `<item><title>Harbor council story ${i} about ${encodeURIComponent(u).slice(-24)} - Daily Ledger</title><link>https://news.google.com/rss/articles/x${i}${u.length}</link><source url="https://d.example">Daily Ledger</source><pubDate>${new Date(Date.now() - i * 36e5).toUTCString()}</pubDate></item>`).join('')}</channel></rss>`;
globalThis.fetch = async u => { u = String(u); asked.push(u); now++; most = Math.max(most, now); await new Promise(r => setTimeout(r, 15)); now--; return mode === 'ok' ? new Response(rss(u), { status: 200 }) : new Response('no', { status: 429 }); };
const res = () => { const r = { h: {}, setHeader(k, v) { r.h[k] = v; }, status(c) { r.code = c; return r; }, json(j) { r.body = JSON.parse(JSON.stringify(j)); return r; }, end() { return r; } }; return r; };
const post = async urls => { const r = res(); await feed({ method: 'POST', body: { urls }, headers: { 'x-forwarded-for': `10.0.0.${Math.floor(Math.random() * 250)}` }, query: {} }, r); return r.body.results; };
const U = n => `https://news.google.com/rss/search?q=site:s${n}.example&hl=en-US&gl=US&ceid=US:en`, TEN = Array.from({ length: 10 }, (_, i) => U(i));

G.__reset(null);
const a = await post(TEN); ok(asked.length === 10 && most <= G.AT_ONCE && a.every(x => x.items.length === 3), `ten addresses: ten requests, at most ${most} at the same time`);
asked = []; await post(TEN); ok(!asked.length, 'a reload a moment later asks Google nothing');
asked = []; G.__reset(null); await Promise.all([post([U(1)]), post([U(1)]), post([U(1), U(2)])]); ok(asked.length === 2, 'the same address asked three times at once is one request');
// refused
G.__reset(null); mode = 'ok'; await post(TEN); const was = Date.now(); skew = 3600e3; mode = '429'; asked = [];
const b = await post(TEN); ok(b.every(x => x.items.length === 3 && x.status === 200 && x.stale), 'an hour later Google refuses every call: no source is empty');
ok(b.every(x => Math.abs(x.at - was) < 2000), 'each answer carries the time it was really fetched'); ok(asked.length <= G.AT_ONCE, `after the first refusals the rest is not asked (${asked.length} of 10)`);
{ const r = res(); await feed({ method: 'GET', query: { url: encodeURIComponent(U(3)) }, headers: {} }, r); ok(r.body.items.length === 3 && r.body.stale, 'the single read serves the old answer too'); }
skew = 6.1 * 3600e3; ok((await post([U(1)]))[0].items.length === 0, 'an answer older than six hours is never shown'); skew = 0;
{ G.__reset(null); mode = '429'; asked = []; const r = res(); await feed({ method: 'GET', query: { url: encodeURIComponent(U(77)) }, headers: {} }, r); ok(asked.length === 1 && r.h['Cache-Control'] === 'no-store' && r.body.status === 429, 'a refusal with nothing kept: asked once, said plainly, and not kept by the CDN'); }
// another server instance: the shared cache
{ const shelf = new Map(), s = { get: async k => shelf.get(k) || null, set: async (k, v) => void shelf.set(k, v), later: p => p }; mode = 'ok'; G.__reset(s); await post([U(5)]); await new Promise(r => setTimeout(r, 10)); G.__reset(s); asked = []; ok((await post([U(5)]))[0].items.length === 3 && !asked.length, 'a new server instance finds the answer in the shared cache');
  G.__reset({ get: () => new Promise(() => {}), set: async () => { throw new Error('paused'); } }); ok((await post([U(6)]))[0].items.length === 3, 'a shared cache that hangs or is paused changes nothing'); }
// the wide scan
{ G.__reset(null); mode = 'ok'; const scan = async () => { const r = res(); await discover({ method: 'POST', body: { category: 'business', keywords: ['harbor', 'bridge', 'ferry', 'museum'], mode: 'feed' }, headers: {} }, r); return r.body.items; }; asked = []; const x = await scan(), n = asked.length; await scan(); ok(x.length > 0 && n === 4 && asked.length === 4, 'the wide scan: four requests, none on a reload'); mode = '429'; skew = 3600e3; ok((await scan()).length === x.length, 'and it keeps its stories when Google refuses'); skew = 0; }
// the client: one load asks for an address once, also across sections
{ G.__reset(null); mode = 'ok'; __forgetAsked(); __resetResilience(); let sent = [];
  const fwt = async (u, ms, o) => { const r = res(); if (o) { sent.push(...JSON.parse(o.body).urls); await feed({ method: 'POST', body: JSON.parse(o.body), headers: { 'x-forwarded-for': '10.9.9.9' }, query: {} }, r); } else { const q = new URL(u, 'http://x').searchParams.get('url'); sent.push(q); await feed({ method: 'GET', query: { url: q }, headers: {} }, r); } return { ok: true, status: 200, json: async () => r.body }; };
  const o = { doFetch: makeProxyFetch(fwt), batch: makeBatchFetch(fwt), gnews: gnewsFallback }, F = (name, n) => ({ name, url: U(n), on: true });
  const [g1, g2] = await Promise.all([loadCategory([F('A', 1), F('B', 2)], { ...o, section: 'general' }), loadCategory([F('A2', 1), F('C', 3), { name: 'M', url: U(9), mergeFallbackUrl: U(2) }], { ...o, section: 'business' })]);
  const gn = sent.filter(G.isGoogle); ok(gn.length === new Set(gn).size && [...g1.values(), ...g2.values()].every(r => r.items.length), `two sections, ${gn.length} different addresses, each sent once, every source filled`);
  // refused an hour later: the real age reaches the story and the device's own copy
  skew = 3600e3; mode = '429'; __forgetAsked(); const f = F('A', 1), late = (await loadCategory([f], { ...o, section: 'general' })).get(f); const at = late.items[0] && late.items[0]._at; ok(late.items.length === 3 && Date.now() - at > 3500e3, 'the stories say when they were really fetched');
  const box = new Map(), lg = createLastGood({ storage: { getItem: k => box.get(k) ?? null, setItem: (k, v) => void box.set(k, v) } }); lg.set('A', late.items); ok(lg.get('A').at === at && !lg.paced('A', U(1)), 'and the copy on the device keeps that age'); skew = 0; }
ok(readdirSync(new URL('../../api', import.meta.url)).length === 12, 'ls api = 12');
console.error = quiet; console.log(`\nGOOGLE-NEWS-R135 — ${fail} failure(s)`); process.exit(fail ? 1 : 0);
