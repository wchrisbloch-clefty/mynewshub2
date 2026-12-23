// R87 — (1) a primary that fails with `network` on 3 page loads in a row is skipped for 24 h, its fallback goes first;
// (2) a fallback with nothing newer than 30 days marks the source `dead-feed` and its items are not used. Stubbed feeds.
globalThis.localStorage = { _m: {}, getItem(k) { return this._m[k] ?? null; }, setItem(k, v) { this._m[k] = String(v); }, removeItem(k) { delete this._m[k]; } };
const { loadCategory, noteNetwork, cooldownLeft, __newLoad, __resetResilience } = await import('../../src/modules/feed-fetch/index.js');
const { sourceStatus, unavailableCount } = await import('../../src/modules/source-health/status.js');
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const days = d => new Date(Date.now() - d * 864e5).toISOString();
const W = { name: 'Wire Example', url: 'https://wire.example/rss', fallbackUrl: 'https://fb.example/wire', on: true }, OKF = { name: 'Fine', url: 'https://fine.example/rss', on: true }, NOFB = { name: 'Alone', url: 'https://alone.example/rss', on: true };
let asked = [], err = 'network'; const items = (u, d = 0.1) => [{ title: 't ' + u, link: u, pubDate: days(d) }];
const batch = async us => { asked.push(...us); return new Map(us.map(u => [u, u === W.url || u === NOFB.url ? (err ? { items: [], status: 0, error: err } : { items: items(u), status: 200 }) : { items: items(u), status: 200 }])); };
const doFetch = async u => { asked.push(u); return { items: items(u), status: 200 }; };
const load = async id => { __newLoad(id); asked = []; return loadCategory([W, OKF, NOFB], { doFetch, batch, section: 'general' }); };
__resetResilience();
for (const id of [1, 2, 3]) { const r = await load(id); ok(asked.includes(W.url) && r.get(W).usedFallback && r.get(W).items.length === 1, `load ${id}: primary asked, fallback served`); if (id === 1) { await load(1); ok(cooldownLeft(W.url) === 0, 'a refresh inside one load counts once'); } }
let r = await load(4); ok(!asked.includes(W.url) && asked.includes(W.fallbackUrl) && r.get(W).items.length === 1, 'load 4: primary NOT asked, fallback first');
ok(cooldownLeft(W.url) > 1430 && cooldownLeft(W.url) <= 1440 && r.get(W).primaryError === 'network-3-loads', `skipped for 24 h (${cooldownLeft(W.url)} min left), report says ${r.get(W).primaryError}`);
ok(asked.includes(NOFB.url), 'a source without a fallback is always asked');
ok(cooldownLeft(W.url, Date.now() + 25 * 3600e3) === 0, 'after 24 h it is asked again');
__resetResilience(); await load(1); await load(2); err = ''; await load(3); err = 'network'; await load(4); ok(cooldownLeft(W.url) === 0, 'a good load in between resets the count');
__resetResilience(); err = 'timeout'; for (const i of [1, 2, 3, 4]) await load(i); ok(cooldownLeft(W.url) === 0, 'timeouts are not `network`: R43 still handles those');
// dead feed
const E = { name: 'Energy Example', url: 'https://energy.example/rss', blocked: 'publisher', blockedReason: 'test', fallbackUrl: 'https://fb.example/energy', on: true };
const dead = d => loadCategory([E], { batch, doFetch: async u => ({ items: d.map((x, i) => ({ title: 'old ' + i, link: u + i, ...(x == null ? {} : { pubDate: days(x) }) })), status: 200 }) }).then(m => m.get(E));
r = await dead([31, 4051]); ok(r.reason === 'dead-feed' && r.items.length === 0 && r.newestAgeH >= 743, `only items older than 30 days → dead-feed, 0 items used (newest ${r.newestAgeH} h)`);
ok(sourceStatus({ reason: r.reason, stale: true }) === 'dead-feed' && sourceStatus({ okFresh: false, reason: 'dead-feed' }) === 'dead-feed' && unavailableCount([{ name: 'Energy Example', status: 'dead-feed' }]) === 0, 'its status is dead-feed, and it does not raise the "unavailable" chip');
ok((await dead([12, 400])).items.length === 2, 'one item from this month → alive'); ok((await dead([null, 400])).items.length === 2, 'an item without a date is not proof');
console.log(fail ? `\nFAIL (${fail})` : '\nFEEDS R87: ALL PASS'); process.exit(fail ? 1 : 0);
