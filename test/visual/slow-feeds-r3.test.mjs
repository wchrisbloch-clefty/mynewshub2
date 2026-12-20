// R3 — one slow feed must not hold a category (booth live report Dec 20: Hacker News 3662 ms, AV Club
// 3409, BloodHorse 3215; every other feed ≤560 ms, yet Tech/Pop Culture/Sports first paint waited ~3.5 s).
// MOCKED: a fake batch POST whose latency is its slowest URL (the real server behaviour).
import { loadFeeds, learnSlowHost, isSlowFeed } from '../../src/modules/feed-fetch/index.js';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const LAT = { 'https://hnrss.org/frontpage': 3700, 'https://www.avclub.com/rss': 3400 };
const batch = urls => new Promise(res => { const ms = Math.max(...urls.map(u => LAT[u] || 200)); setTimeout(() => res(new Map(urls.map(u => [u, { items: [{ title: 'item ' + u, link: u + '#1' }], status: 200, ms: LAT[u] || 200 }]))), ms); });
const tech = ['https://hnrss.org/frontpage', 'https://venturebeat.com/feed', 'https://techcrunch.com/feed', 'https://www.theverge.com/rss/index.xml'].map(url => ({ url, name: url }));
// 1) HN at 3.7 s must not delay Tech first paint
let late = null; const t0 = Date.now();
const out = await loadFeeds(tech, { batch, onLate: m => { late = { m, at: Date.now() - t0 }; } });
const first = Date.now() - t0;
ok(first <= 1500, `Tech first paint ${first} ms ≤1500 (HN at 3.7 s in its own lane)`);
ok(tech.slice(1).every(f => out.get(f) && out.get(f).items.length), 'every fast Tech feed is in the first paint');
ok(out.get(tech[0]) && out.get(tech[0]).pending === true, 'HN is marked pending (merges in late)');
await new Promise(r => setTimeout(r, 4200));
ok(late && late.m.get(tech[0]) && late.m.get(tech[0]).items.length === 1, `HN merges in late via onLate (${late && late.at} ms)`);
// 2) a host learned as slow (AV Club 3.4 s last load) gets its own lane next time — no URL list
const pop = ['https://www.avclub.com/rss', 'https://variety.com/feed/', 'https://deadline.com/feed/'].map(url => ({ url, name: url }));
ok(!isSlowFeed(pop[0]), 'AV Club is not slow before it is observed');
learnSlowHost('https://www.avclub.com/rss', 3409);
ok(isSlowFeed(pop[0]), 'AV Club learned as slow after a 3409 ms fetch');
const t1 = Date.now(); const out2 = await loadFeeds(pop, { batch, onLate: () => {} });
ok(Date.now() - t1 <= 1500 && out2.get(pop[1]).items.length, `Pop Culture first paint ${Date.now() - t1} ms ≤1500 with AV Club in the slow lane`);
learnSlowHost('https://variety.com/feed/', 300);
ok(!isSlowFeed(pop[1]), 'a fast fetch is never learned as slow');
console.log(fail ? `\nFAIL (${fail})` : '\nR3 SLOW FEEDS: ALL PASS'); setTimeout(() => process.exit(fail ? 1 : 0), 3600);
