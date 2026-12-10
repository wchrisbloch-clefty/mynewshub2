// AR2 — an oversized feed (NPR / Megaphone / Libsyn exceed the 2 MB cap) must be READ UP TO the cap
// and parsed PARTIALLY (newest complete items kept, truncated:true) instead of failing with
// `too-large` (which blanked those sources). SSRF guards + byte cap are unchanged.
import { fetchTextGuarded } from '../../lib/guarded-fetch.js';

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL:', m); } };
const H = (obj = {}) => ({ get: k => obj[String(k).toLowerCase()] ?? null });
const ITEM = i => `<item><title>Story ${i}</title><link>https://ex.com/${i}</link><pubDate>Mon, 09 Dec 2026 10:00:00 GMT</pubDate></item>`;

// Build a > 5 MB RSS feed.
let big = `<?xml version="1.0"?><rss version="2.0"><channel><title>Big</title>`;
for (let i = 0; big.length < 5_000_000; i++) big += ITEM(i);
big += `</channel></rss>`;
const countItems = s => (s.match(/<item[\s\S]*?<\/item>/gi) || []).length;

const run = async () => {
  // ── 1) default (truncate:false) STILL fails too-large (unchanged for non-feed callers) ──
  const textResp = () => ({ status: 200, ok: true, headers: H({ 'content-length': String(big.length) }), text: async () => big });
  let r = await fetchTextGuarded('https://ex.com/feed', { fetchImpl: async () => textResp() });
  ok(r.ok === false && r.err === 'too-large', 'default: oversized feed → {ok:false, too-large} (behavior preserved)');

  // ── 2) truncate:true → ok + truncated, text capped at 2 MB, ≥25 complete items survive ──
  r = await fetchTextGuarded('https://ex.com/feed', { fetchImpl: async () => textResp(), truncate: true });
  ok(r.ok === true && r.truncated === true, 'truncate: oversized feed → {ok:true, truncated:true} (not a failure)');
  ok(r.text.length <= 2_000_000, `truncate: text capped at 2 MB (got ${r.text.length})`);
  ok(countItems(r.text) >= 25, `truncate: ≥25 complete <item> blocks survive (got ${countItems(r.text)})`);

  // ── 3) streaming-reader path also truncates cleanly at a small cap ──
  const enc = new TextEncoder();
  const chunks = [];
  for (let i = 0; i < big.length; i += 64 * 1024) chunks.push(enc.encode(big.slice(i, i + 64 * 1024)));
  const streamResp = () => { let idx = 0; return { status: 200, ok: true, headers: H({}), body: { getReader: () => ({ read: async () => idx < chunks.length ? { done: false, value: chunks[idx++] } : { done: true }, cancel: async () => {} }) } }; };
  r = await fetchTextGuarded('https://ex.com/feed', { fetchImpl: async () => streamResp(), truncate: true, maxBytes: 200_000 });
  ok(r.ok === true && r.truncated === true, 'stream path: truncate → ok + truncated');
  ok(r.text.length <= 200_000 + 65_536, `stream path: capped near maxBytes (got ${r.text.length})`);
  ok(countItems(r.text) >= 25, `stream path: ≥25 complete items survive (got ${countItems(r.text)})`);

  // ── 4) SSRF guard still applies with truncate on ──
  r = await fetchTextGuarded('http://169.254.169.254/latest', { fetchImpl: async () => textResp(), truncate: true });
  ok(r.ok === false && r.err === 'blocked', 'truncate: SSRF guard still blocks a link-local target');

  // ── 5) integrated: the real feed handler (GET single-url path — no throttle, so this holds on
  //      main too; the POST path's throttle crash is R1's fix) returns items + truncated:true ──
  const { default: feed } = await import('../../api/feed.js');
  const origFetch = globalThis.fetch;
  globalThis.fetch = async () => ({ status: 200, ok: true, headers: H({ 'content-length': String(big.length) }), text: async () => big, body: null });
  const res = { code: 0, payload: null, setHeader() {}, status(c) { this.code = c; return this; }, json(o) { this.payload = o; return this; }, end() { return this; } };
  await feed({ method: 'GET', headers: {}, query: { url: encodeURIComponent('https://ex.com/big') } }, res);
  globalThis.fetch = origFetch;
  const p = res.payload;
  ok(res.code === 200 && p && p.items.length >= 25 && p.truncated === true, `handler GET: oversized feed → ${p?.items?.length} items + truncated:true (not blanked)`);

  console.log(`\nOVERSIZED-FEED-AR2 — ${fail} failures, ${pass} passed`);
  console.log(fail ? 'FAIL' : 'ALL PASS');
  process.exit(fail ? 1 : 0);
};
run().catch(e => { console.log('FATAL', e); process.exit(1); });
