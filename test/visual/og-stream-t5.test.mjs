// T5 — og:image enrichment must stream only the <head> and never fail a large page as "too-large".
// Live report: the reasonHistogram was dominated by `too-large` (General 23/24, Sports 19/24, …)
// because readCapped returned {tooLarge} whenever Content-Length > 100 KB — i.e. almost every real
// article page. Fix: fetchTextGuarded({stopAt:'</head>'}) streams until </head> or 100 KB, so a
// 3 MB page whose og:image is in the head succeeds, and a page with no og tag returns clean text
// (the endpoint then reports image:'' → the client classifies it as `no-og`, not `too-large`).
import { fetchTextGuarded } from '../../lib/guarded-fetch.js';

const enc = new TextEncoder();
function mockResp({ clen, chunks }) {
  let i = 0;
  return {
    status: 200, ok: true,
    headers: { get: k => (k.toLowerCase() === 'content-length' ? String(clen) : null) },
    body: { getReader: () => ({ read: async () => (i < chunks.length ? { done: false, value: enc.encode(chunks[i++]) } : { done: true, value: undefined }), cancel: async () => {} }) },
    text: async () => chunks.join(''),
  };
}
const fetchFor = resp => async () => resp;

let fail = 0;
const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };

// 1. A 3 MB page whose og:image is in the first ~10 KB of <head> — must SUCCEED, head only.
const big = 'x'.repeat(3_000_000);
const r1 = await fetchTextGuarded('https://news.example.com/article', {
  fetchImpl: fetchFor(mockResp({ clen: 3_000_000, chunks: ['<html><head><meta property="og:image" content="https://img.cdn/hero.jpg">', '<title>t</title></head>', '<body>' + big + '</body></html>'] })),
  maxBytes: 100 * 1024, stopAt: '</head>',
});
ok(r1.ok === true, 'ACCEPTANCE: 3 MB page with og in head succeeds (not too-large)');
ok(/og:image/.test(r1.text || ''), 'the og:image tag is in the streamed head');
ok(/img\.cdn\/hero\.jpg/.test(r1.text || ''), 'the og:image URL survived');
ok((r1.text || '').length < 100 * 1024, `only the head was read (${(r1.text || '').length} B < 100 KB, not 3 MB)`);
ok(r1.text.indexOf(big.slice(0, 50000)) === -1, 'the 3 MB body was never pulled');

// 2. A page with NO og tag — succeeds with clean head text (endpoint → image:'' → client "no-og").
const r2 = await fetchTextGuarded('https://news.example.com/noog', {
  fetchImpl: fetchFor(mockResp({ clen: 2_000_000, chunks: ['<html><head><title>No OG here</title>', '</head><body>text</body></html>'] })),
  maxBytes: 100 * 1024, stopAt: '</head>',
});
ok(r2.ok === true, 'ACCEPTANCE: no-og page still fetches ok (reported as no-og, not too-large)');
ok(!/og:image/.test(r2.text || ''), 'no og:image tag present → client classifies no-og');

// 3. Regression: without stopAt (and without truncate), a page over the cap still fails too-large.
const r3 = await fetchTextGuarded('https://x', { fetchImpl: fetchFor(mockResp({ clen: 500000, chunks: ['a'.repeat(500000)] })), maxBytes: 100 * 1024 });
ok(r3.ok === false && r3.err === 'too-large', 'without stopAt/truncate a huge body still reports too-large (unchanged)');

console.log(`\nOG-STREAM-T5 — ${fail} failures, ${8 - fail} passed`);
console.log(fail ? 'SOME FAILED' : 'ALL PASS');
process.exit(fail ? 1 : 0);
