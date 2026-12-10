// S3 — Hacker News fan-out is bounded and deduped. Opening Trending/Radar fired ~4 topstories.json
// + ~18 item calls. Now: topstories.json is cached 5 min (ONE call per session), each item is cached
// for the session, and item fetches are capped at 10 per open.
import { hackerNewsTop } from '../../src/modules/trending-v2/signals.js';

// node has no sessionStorage — polyfill a simple one so signals.js caching runs.
globalThis.sessionStorage = (() => { const m = new Map(); return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), clear: () => m.clear() }; })();

let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL:', m); } };
let topCalls = 0, itemCalls = 0;
const fetchJson = async (url) => {
  if (/topstories\.json/.test(url)) { topCalls++; return Array.from({ length: 30 }, (_, i) => 1000 + i); }
  if (/\/item\/(\d+)\.json/.test(url)) { itemCalls++; const id = +url.match(/\/item\/(\d+)/)[1]; return { id, title: `AI chip startup raises funding — story ${id}`, score: 80, url: `https://ex.com/${id}` }; }
  return null;
};

const run = async () => {
  // ── open 1 (Trending) ──
  const r1 = await hackerNewsTop({ fetchJson });
  ok(topCalls === 1, `topstories.json fetched once on first open (got ${topCalls})`);
  ok(itemCalls <= 10, `item fetches capped at 10 per open (got ${itemCalls})`);
  ok(r1.length > 0 && r1.length <= 12, `returns a bounded result (${r1.length})`);

  // ── open 2 (Radar) — simulate a fresh result-cache miss (empty-result case) but keep the ids +
  //    item session caches, which is exactly the path that used to re-fetch topstories every time.
  sessionStorage.removeItem('tv2_hn');
  const beforeTop = topCalls, beforeItems = itemCalls;
  const r2 = await hackerNewsTop({ fetchJson });
  ok(topCalls === beforeTop, `second open does NOT re-fetch topstories.json (still ${topCalls})`);
  ok(itemCalls === beforeItems, `second open re-fetches ZERO items (session item cache; still ${itemCalls})`);
  ok(r2.length === r1.length, 'second open returns the same bounded set from cache');

  console.log(`\nHN-FANOUT-S3 — ${fail} failures, ${pass} passed (topstories total=${topCalls}, item total=${itemCalls})`);
  console.log(fail ? 'FAIL' : 'ALL PASS');
  process.exit(fail ? 1 : 0);
};
run().catch(e => { console.log('FATAL', e); process.exit(1); });
