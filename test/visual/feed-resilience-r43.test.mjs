// R43 — feed resilience (no new api file). Unit tests: (a) cooldown start + expiry after a 403/429/503
// (30 min; 15 for Google News) and the cooled primary is not requested; (b) a host with ≥2 timeouts in 24 h
// gets ONE second-chance fetch AFTER loadFeeds returns (never blocking first paint); (c) fallback-served
// sources carry primaryError. MOCKED.
import { loadFeeds, startCooldown, cooldownLeft, cooldownMinutes, noteTimeout, timeoutsIn24h, __resetResilience, gnewsFallback, primaryErrorOf } from '../../src/modules/feed-fetch/index.js';
import { readdirSync } from 'node:fs';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
globalThis.localStorage = { _m: {}, getItem(k) { return this._m[k] ?? null; }, setItem(k, v) { this._m[k] = String(v); }, removeItem(k) { delete this._m[k]; } };
__resetResilience();
const VB = { name: 'VentureBeat', url: 'https://venturebeat.com/feed/', on: true };
const GN = { name: 'Google News — Top stories', url: 'https://news.google.com/rss?hl=en-US&gl=US&ceid=US:en', on: true };
const now = Date.now();
ok(cooldownMinutes(VB.url) === 30 && cooldownMinutes(GN.url) === 15, 'cooldown: 30 min (15 for Google News)');
startCooldown(VB.url, 429, now); startCooldown(GN.url, 429, now);
ok(cooldownLeft(VB.url, now + 10 * 60e3) === 20 && cooldownLeft(GN.url, now + 10 * 60e3) === 5, 'cooldown counts down');
ok(cooldownLeft(VB.url, now + 31 * 60e3) === 0 && cooldownLeft(GN.url, now + 16 * 60e3) === 0, 'cooldown expires');
ok(!startCooldown('https://x.example/feed', 404, now), 'a 404 does not start a cooldown (only 403/429/503)');
// a cooled primary is not requested; its fallback serves; the report says cooldown(Nm)
__resetResilience(); startCooldown(VB.url, 429);
const asked = [];
const doFetch = async u => { asked.push(u); return { items: [{ title: 'via fallback', link: u }], status: 200 }; };
const batch = async urls => { asked.push(...urls); return new Map(urls.map(u => [u, { items: [{ title: 'p', link: u }], status: 200, ms: 100 }])); };
const res = await loadFeeds([VB, { name: 'CNBC', url: 'https://www.cnbc.com/rss' }], { doFetch, batch, gnews: gnewsFallback, section: 'tech' });
ok(!asked.includes(VB.url) && asked.includes(gnewsFallback(VB.url)), 'cooled primary NOT requested; its fallback is');
ok(/^cooldown\(\d+m\)$/.test(res.get(VB).primarySkipped) && res.get(VB).usedFallback, `report: primarySkipped "${res.get(VB).primarySkipped}", fallbackUsed`);
// a 429 response starts the cooldown automatically
__resetResilience();
const batch429 = async urls => new Map(urls.map(u => [u, u.includes('venturebeat') ? { items: [], status: 429, error: 'http-429', ms: 50 } : { items: [{ title: 'ok', link: u }], status: 200 }]));
const r2 = await loadFeeds([VB], { doFetch: async u => ({ items: [{ title: 'gn', link: u }] }), batch: batch429, gnews: gnewsFallback, section: 'tech' });
ok(cooldownLeft(VB.url) > 0 && r2.get(VB).usedFallback && r2.get(VB).primaryError === '429' /* R54 (2): real class */, `429 → cooldown started; fallback carries primaryError (${r2.get(VB).primaryError})`);
// second chance: 2 timeouts in 24 h → one late fetch after loadFeeds resolves, delivered through onLate
__resetResilience();
const AV = { name: 'AV Club', url: 'https://www.avclub.com/rss' };
noteTimeout(AV.url, Date.now() - 3600e3);
let late = null; let resolvedAt = 0, lateAt = 0;
const batchTO = async urls => new Map(urls.map(u => [u, { items: [], status: 0, error: 'timeout', ms: 3000 }]));
const slowDoFetch = async u => { await new Promise(r => setTimeout(r, 80)); return { items: [{ title: 'second chance', link: u }], status: 200 }; };
const r3 = await loadFeeds([AV], { doFetch: slowDoFetch, batch: batchTO, gnews: () => '', section: 'popculture', onLate: m => { late = m; lateAt = Date.now(); } });
resolvedAt = Date.now();
ok(timeoutsIn24h(AV.url) === 2 && !late, 'second timeout recorded; loadFeeds returned WITHOUT waiting for the second chance');
await new Promise(r => setTimeout(r, 300));
ok(late && late.get(AV) && late.get(AV).secondChance && lateAt >= resolvedAt, 'the second-chance fetch arrived AFTER first paint via onLate');
ok(r3.get(AV).items.length === 0, 'first paint was not blocked by it');
ok(primaryErrorOf(503, '') === 'http-503' && primaryErrorOf(0, 'timeout') === 'timeout', 'primaryError classes');
ok(readdirSync(new URL('../../api', import.meta.url)).length === 12, 'ls api = 12');
console.log(fail ? `\n${fail} FAILED` : '\nALL PASS'); process.exit(fail ? 1 : 0);
