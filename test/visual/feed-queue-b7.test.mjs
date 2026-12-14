// AV.2 B7 (D12) — the category feed queue: a slow host (hnrss) no longer holds the batch. Pure, with a
// mocked batch endpoint: hnrss takes 3.1s (its device timeout), every other feed 200ms. The fast feeds
// must complete in ~200ms (not ~3.1s), hnrss is capped at 1.5s and Hacker News arrives through the
// Firebase fallback. Without the fallback the slow source reports `slow-cap`, never blocking the rest.
import { loadFeeds, isSlowFeed, hnFirebaseItems } from '../../src/modules/feed-fetch/index.js';

let fail = 0; const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const feeds = [
  { name: 'Hacker News', url: 'https://hnrss.org/frontpage' },
  ...['TechCrunch', 'The Verge', 'Wired', 'Ars Technica', 'MIT Tech Review'].map((n, i) => ({ name: n, url: `https://example.com/feed/${i}` })),
];
const doneAt = {};
const t0 = Date.now();
const batch = async (urls) => {
  const slow = urls.some(u => /hnrss/.test(u));
  await sleep(slow ? 3100 : 200);
  const m = new Map();
  for (const u of urls) { m.set(u, { items: [{ title: 'Story from ' + u, link: u + '/1', pubDate: new Date().toISOString() }], status: 200, ms: slow ? 3100 : 200 }); doneAt[u] = Date.now() - t0; }
  return m;
};
ok(isSlowFeed(feeds[0]) && !isSlowFeed(feeds[1]), 'hnrss is classified slow; other feeds are not');

const fetchJson = async (u) => { await sleep(50); if (/topstories/.test(u)) return [101, 102]; const id = Number(u.match(/item\/(\d+)/)[1]); return { id, title: `HN story ${id}`, url: `https://ex.com/hn/${id}`, time: Math.floor(Date.now() / 1000) }; };
const start = Date.now();
const out = await loadFeeds(feeds, { batch, hnFallback: () => hnFirebaseItems(fetchJson) });
const total = Date.now() - start;
const fastMs = Math.max(...feeds.slice(1).map(f => doneAt[f.url] || 99999));
ok(fastMs < 1000, `fast sources complete in ~200ms, not held by hnrss (${fastMs}ms)`);
ok(total < 2300, `the whole category resolves within the 1.5s slow cap + fallback (${total}ms; was ≥3.1s)`);
const hn = out.get(feeds[0]);
ok(hn && hn.items.length === 2 && hn.usedFallback && hn.via === 'Hacker News API', `Hacker News arrives via the Firebase fallback (${hn && hn.items.length} items, via ${hn && hn.via})`);
ok(feeds.slice(1).every(f => (out.get(f) || {}).items.length === 1), 'every fast source still has its items');
// No fallback configured → hnrss reports slow-cap, the rest are unaffected.
const out2 = await loadFeeds(feeds, { batch });
const hn2 = out2.get(feeds[0]);
ok(hn2 && hn2.items.length === 0 && hn2.reason === 'slow-cap', `without a fallback hnrss reports "slow-cap" (${hn2 && hn2.reason})`);
console.log(fail ? `\nFEED-QUEUE-B7: ${fail} FAIL` : '\nFEED-QUEUE-B7: ALL PASS');
process.exit(fail ? 1 : 0);
