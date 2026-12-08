// AO1 — api/feed hardening: manual redirect loop (isSafeHttpUrl each hop) + 2 MB streaming body cap.
import { fetchTextGuarded, MAX_FEED_BYTES } from '../../lib/guarded-fetch.js';

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL:', m); } };
const hdr = (o = {}) => ({ get: (k) => o[k.toLowerCase()] ?? null });
const redirect = (loc) => ({ status: 302, ok: false, headers: hdr({ location: loc }) });
const okResp = (text, clen) => ({ status: 200, ok: true, headers: hdr(clen != null ? { 'content-length': String(clen) } : {}), text: async () => text });
// a streaming body that yields `n` chunks of `size` bytes (server may lie about content-length)
const streamResp = (chunkSize, chunks, clen) => ({
  status: 200, ok: true, headers: hdr(clen != null ? { 'content-length': String(clen) } : {}),
  body: { getReader() { let i = 0; return { read: async () => i++ < chunks ? { done: false, value: new Uint8Array(chunkSize) } : { done: true }, cancel: async () => {} }; } },
});

const run = async () => {
  // 1) public → metadata redirect is refused on the 2nd hop
  let hops = 0;
  let r = await fetchTextGuarded('https://feeds.example.com/rss', { fetchImpl: async (u) => { hops++; return u.includes('169.254') ? okResp('SECRET') : redirect('http://169.254.169.254/latest/meta-data/'); } });
  ok(r.ok === false && r.err === 'blocked', 'public→metadata redirect blocked');
  ok(hops === 1, 'blocked BEFORE fetching the metadata address (guard ran on the hop)');

  // 2) 6-hop redirect chain refused (max 5)
  r = await fetchTextGuarded('https://a.example.com/0', { fetchImpl: async (u) => { const n = Number(u.slice(-1)) || 0; return redirect(`https://a.example.com/${n + 1}`); } });
  ok(r.ok === false && r.err === 'too-many-redirects', '6-hop chain refused');

  // 3a) body over 2 MB via honest Content-Length → too-large (pre-check, no read)
  r = await fetchTextGuarded('https://feeds.example.com/big', { fetchImpl: async () => okResp('x', MAX_FEED_BYTES + 1) });
  ok(r.ok === false && r.err === 'too-large', 'Content-Length over cap → too-large');
  // 3b) server LIES (small content-length, huge streamed body) → streaming counter still stops it
  r = await fetchTextGuarded('https://feeds.example.com/liar', { fetchImpl: async () => streamResp(500_000, 6, 10) }); // 3 MB streamed, claims 10 bytes
  ok(r.ok === false && r.err === 'too-large', 'streamed body over cap → too-large even when Content-Length lies');

  // 4) normal feed unchanged
  r = await fetchTextGuarded('https://feeds.example.com/rss', { fetchImpl: async () => okResp('<rss>ok</rss>') });
  ok(r.ok === true && r.text === '<rss>ok</rss>', 'normal feed returns its body');
  // streamed normal body under cap
  r = await fetchTextGuarded('https://feeds.example.com/s', { fetchImpl: async () => streamResp(1000, 3) });
  ok(r.ok === true && r.text.length === 3000, 'small streamed body returned whole');

  // 5) NAT64 + mapped-IPv6 refused THROUGH this path (proves url-guard runs here)
  r = await fetchTextGuarded('http://[64:ff9b::a9fe:a9fe]/rss', { fetchImpl: async () => okResp('SECRET') });
  ok(r.ok === false && r.err === 'blocked', 'NAT64 metadata refused through feed path');
  r = await fetchTextGuarded('http://[::ffff:169.254.169.254]/rss', { fetchImpl: async () => okResp('SECRET') });
  ok(r.ok === false && r.err === 'blocked', 'mapped-IPv6 metadata refused through feed path');
  // a public address still works
  r = await fetchTextGuarded('https://8.8.8.8/rss', { fetchImpl: async () => okResp('pub') });
  ok(r.ok === true, 'public host allowed');

  // 6) batch partial results compose: one ok, one blocked
  const urls = ['https://feeds.example.com/rss', 'http://169.254.169.254/x'];
  const results = await Promise.all(urls.map((u) => fetchTextGuarded(u, { fetchImpl: async () => okResp('ok') })));
  ok(results[0].ok === true && results[1].ok === false && results[1].err === 'blocked', 'batch composes partial results (one ok, one blocked)');

  console.log(`\nFEED-HARDENING — ${fail} failures, ${pass} passed`);
  console.log(fail ? 'FAIL' : 'ALL PASS');
  process.exit(fail ? 1 : 0);
};
run();
