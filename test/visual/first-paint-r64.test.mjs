// R64 — a cooled-down source's fallback must not hold the category's other sources. Every fetch takes a
// fixed 200 ms (batch) / 300 ms (single GET); 3 of 8 sources are in cooldown. Serial lanes = ~500 ms,
// parallel lanes = ~300 ms. Pure timing on loadFeeds with an injected transport.
import { loadFeeds, startCooldown, __resetResilience } from '../../src/modules/feed-fetch/index.js';
let fail = 0; const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const feeds = Array.from({ length: 8 }, (_, i) => ({ name: `S${i}`, url: `https://s${i}.example.com/rss` }));
const item = u => ({ title: 'T ' + u, link: u + '/1' });
const run = async (cooled) => {
  __resetResilience(); for (const f of feeds.slice(0, cooled)) startCooldown(f.url, 429);
  const at = []; const t0 = Date.now();
  const batch = async urls => { at.push(Date.now() - t0); await sleep(200); return new Map(urls.map(u => [u, { items: [item(u)], status: 200, ms: 200 }])); };
  const doFetch = async u => { await sleep(300); return { items: [item(u)], status: 200 }; };
  const m = await loadFeeds(feeds, { doFetch, batch, gnews: u => 'https://news.google.com/rss/search?q=' + u });
  return { ms: Date.now() - t0, batchStart: at[0], n: [...m.values()].filter(r => r.items.length).length };
};
const none = await run(0), three = await run(3);
console.log(`no cooldown: ${none.ms} ms · 3 cooled: ${three.ms} ms (healthy sources' batch starts at ${three.batchStart} ms)`);
ok(none.n === 8 && three.n === 8, 'every source still returns items (fallback for the cooled ones)');
ok(three.batchStart < 60, `the healthy batch starts at once, not after the cooled fallbacks (${three.batchStart} ms)`);
ok(three.ms < 420, `lanes run in parallel (${three.ms} ms; serial would be ≥500)`);
console.log(`\nFIRST-PAINT-R64 — ${fail} failure(s)`); process.exit(fail ? 1 : 0);
