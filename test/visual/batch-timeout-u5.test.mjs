// U5.4: one slow feed must not hold the whole /api/feed batch. With the 3s per-feed cap, a 12-feed
// batch where one feed stalls 4s returns the other 11 (with items) bounded by the cap (~3s), not the
// slow feed's 4s; the slow feed comes back as a timeout/error. Mocks global fetch (no network).
import handler from '../../api/feed.js';

let fail = 0; const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };

const RSS = `<?xml version="1.0"?><rss version="2.0"><channel><title>t</title>` +
  `<item><title>Item one for a feed</title><link>https://ex.com/a</link><pubDate>Wed, 10 Dec 2026 10:00:00 GMT</pubDate></item>` +
  `</channel></rss>`;

const realFetch = globalThis.fetch;
globalThis.fetch = (url, init = {}) => {
  const slow = /slowfeed/.test(String(url));
  if (!slow) return Promise.resolve(new Response(RSS, { status: 200, headers: { 'content-type': 'application/rss+xml' } }));
  // slow feed: would take 4s; reject as soon as the batch's AbortController fires (at the 3s cap).
  return new Promise((resolve, reject) => {
    const sig = init.signal;
    const t = setTimeout(() => resolve(new Response(RSS, { status: 200, headers: { 'content-type': 'application/rss+xml' } })), 4000);
    if (sig) sig.addEventListener('abort', () => { clearTimeout(t); const e = new Error('aborted'); e.name = 'AbortError'; reject(e); });
  });
};

const urls = [];
for (let i = 0; i < 11; i++) urls.push(`https://feed${i}.example.com/rss`);
urls.push('https://slowfeed.example.com/rss'); // the 4s feed

const req = { method: 'POST', headers: { 'x-forwarded-for': '203.0.113.7' }, body: { urls } };
let captured = null;
const res = { setHeader() {}, status() { return this; }, json(o) { captured = o; return this; } };

const t0 = Date.now();
await handler(req, res);
const elapsed = Date.now() - t0;
globalThis.fetch = realFetch;

const results = (captured && captured.results) || [];
const slow = results.find(r => /slowfeed/.test(r.url));
const fast = results.filter(r => !/slowfeed/.test(r.url));
const fastWithItems = fast.filter(r => (r.items || []).length > 0);

ok(results.length === 12, `batch returned all 12 feeds (${results.length})`);
ok(fastWithItems.length === 11, `the 11 fast feeds returned WITH items (${fastWithItems.length}/11)`);
ok(!!slow && (!slow.items || slow.items.length === 0), `the slow feed returned no items (timed out)`);
ok(elapsed < 3500, `batch bounded by the 3s per-feed cap, NOT the slow feed's 4s (elapsed=${elapsed}ms)`);

console.log(`\nBATCH-TIMEOUT-U5 — ${fail ? fail + ' FAIL' : 'ALL PASS'} (elapsed ${elapsed}ms)`);
process.exit(fail ? 1 : 0);
