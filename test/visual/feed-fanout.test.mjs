// AP2 — first-load fan-out. The OLD loadFeeds fetched each empty feed's fallback with one GET,
// so a category of mostly-empty live feeds produced ~1 request per feed (the 144 regression).
// loadFeeds now BATCHES the fallbacks. This test injects batch/doFetch/gnews and counts the real
// request fan-out, proving: (a) fallbacks are batched ≤12/POST, (b) zero coverage loss.
import { loadFeeds } from '../../src/modules/feed-fetch/index.js';

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL:', m); } };

// 20 simple feeds whose PRIMARY is empty but whose Google-News fallback has items,
// plus 1 thin-merge (complex) feed that keeps the per-feed path.
const feeds = [];
for (let i = 0; i < 20; i++) feeds.push({ name: `F${i}`, url: `https://pub${i}.com/rss`, on: true });
feeds.push({ name: 'DCF', url: 'https://dcf.com/rss', mergeFallbackUrl: 'https://news.google.com/rss/search?q=dcf', on: true });

const gnews = (url) => `GN:${url}`; // fallback url derived from the primary

// batch(urls) → Map(url → {items,status}). Primaries empty; GN: fallbacks have items.
let batchCalls = 0; const urlsPerBatch = [];
const batch = async (urls) => {
  batchCalls++; urlsPerBatch.push(urls.length);
  const m = new Map();
  for (const u of urls) m.set(u, u.startsWith('GN:') ? { items: [{ title: `item for ${u}`, link: u }], status: 200 } : { items: [], status: 200 });
  return m;
};
// doFetch(u) → single GET. Used only by the complex (merge) feed's per-feed path here.
let getCalls = 0;
const doFetch = async (u) => { getCalls++; return { items: [{ title: `get ${u}`, link: u }], status: 200 }; };

const out = await loadFeeds(feeds, { doFetch, batch, gnews, section: 'test' });

// (a) fan-out: 2 primary batches (20/12) + 2 fallback batches (20/12) = 4 POSTs; GETs only for the
// single complex feed (1). OLD path would have been 2 primary POSTs + 20 fallback GETs = 22.
ok(batchCalls === 4, `batched fan-out = 4 POSTs (got ${batchCalls})`);
ok(urlsPerBatch.every(n => n <= 12), `every batch ≤12 urls (${urlsPerBatch.join(',')})`);
// the lone thin-merge feed keeps the per-feed path: primary + merge = up to 2 GETs (by design).
ok(getCalls <= 2, `single GETs only for the 1 complex merge feed, ≤2 (got ${getCalls})`);
const totalFeedRequests = batchCalls + getCalls; // what /api/feed would log
ok(totalFeedRequests <= 6, `total /api/feed requests ≤6 for 21 feeds (got ${totalFeedRequests}); old per-feed path ≈ 22`);

// (b) ZERO coverage loss: every feed resolved to items (via fallback for the 20, direct for complex).
let covered = 0;
for (const f of feeds) { const r = out.get(f); if (r && r.items && r.items.length) covered++; }
ok(covered === 21, `all 21 feeds covered via batched fallbacks (got ${covered})`);
const f0 = out.get(feeds[0]);
ok(f0.usedFallback === true && /GN:/.test(f0.items[0].link), 'empty primary resolved through its batched Google-News fallback');

// scaling: 7 categories × ~20 feeds, half empty, would be ~7×(2+1)=21 POSTs ≤ 30 target.
console.log(`\nFEED-FANOUT — ${fail} failures, ${pass} passed  [batchCalls=${batchCalls}, getCalls=${getCalls}, urlsPerBatch=${urlsPerBatch.join(',')}]`);
console.log(fail ? 'FAIL' : 'ALL PASS');
process.exit(fail ? 1 : 0);
