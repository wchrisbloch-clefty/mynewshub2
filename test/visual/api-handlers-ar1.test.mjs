// AR1 — HANDLER-LEVEL tests. The Dec-7 P0 (`_batchThrottle is not a function`, 692×) shipped
// because every test exercised helpers in isolation and NONE invoked the real default-export
// handler. These do: a mock req/res over the actual api/*.js handlers with a stubbed global fetch,
// so an undefined-function / object-called-as-function bug can never reach production again.
//
// Covers (AR1.2): feed POST ok / over-limit / bad-body / GET single; extract og ok / throttled /
// gnews-skip / hostile-redirect-to-private; discover newsletters(no token) / search; and a generic
// "smoke every mode of every api file" that fails on any TypeError/ReferenceError at the entry layer.
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL:', m); } };

// ── a flexible global-fetch stub ────────────────────────────────────────────────
const origFetch = globalThis.fetch;
const H = (obj = {}) => ({ get: k => { const m = Object.fromEntries(Object.entries(obj).map(([a, b]) => [a.toLowerCase(), b])); return m[String(k).toLowerCase()] ?? null; } });
function setFetch(spec) {
  globalThis.fetch = async (url, opts = {}) => {
    const r = (typeof spec === 'function' ? spec(String(url), opts) : spec) || {};
    const status = r.status ?? 200;
    return { status, ok: status >= 200 && status < 300, headers: H(r.headers || {}), body: null,
      text: async () => r.body ?? '', json: async () => { try { return JSON.parse(r.body || '{}'); } catch { return {}; } } };
  };
}
const restoreFetch = () => { globalThis.fetch = origFetch; };

const now = new Date().toUTCString();
const RSS = `<?xml version="1.0"?><rss version="2.0"><channel><title>T</title>` +
  `<item><title>Story A - Publisher</title><link>https://ex.com/a</link><pubDate>${now}</pubDate></item>` +
  `<item><title>Story B</title><link>https://ex.com/b</link><pubDate>${now}</pubDate></item>` +
  `</channel></rss>`;
const HTML_OG = `<html><head><meta property="og:image" content="https://cdn.ex.com/p.jpg"></head><body>x</body></html>`;

const mkRes = () => { const r = { code: 0, payload: null, headers: {}, ended: false }; r.setHeader = (k, v) => { r.headers[k] = v; }; r.status = c => { r.code = c; return r; }; r.json = o => { r.payload = o; r.ended = true; return r; }; r.send = o => { r.payload = o; r.ended = true; return r; }; r.end = () => { r.ended = true; return r; }; return r; };
const mkReq = (method, { query = {}, headers = {}, body = undefined } = {}) => ({ method, query, headers: { 'x-forwarded-for': '203.0.113.9', ...headers }, body });

const run = async () => {
  const { default: feed } = await import('../../api/feed.js');
  const { default: extract } = await import('../../api/extract.js');

  // ── FEED POST ok ────────────────────────────────────────────────────────────
  setFetch({ status: 200, body: RSS });
  let res = mkRes(); let threw = false;
  try { await feed(mkReq('POST', { body: { urls: ['https://ex.com/feed'] } }), res); } catch (e) { threw = true; console.log('  feed POST threw:', e && e.name, e && e.message); }
  ok(!threw, 'feed POST ok: handler does not throw (THE regression: object called as function)');
  ok(res.code === 200, 'feed POST ok: status 200');
  ok(Array.isArray(res.payload?.results) && res.payload.results[0]?.items?.length >= 1, 'feed POST ok: results carry parsed items');
  ok(res.payload && !res.payload.throttled, 'feed POST ok: not throttled on first call');

  // ── FEED POST bad body → 400 ──────────────────────────────────────────────────
  res = mkRes(); await feed(mkReq('POST', { body: {} }), res);
  ok(res.code === 400, 'feed POST bad body → 400');

  // ── FEED GET single ───────────────────────────────────────────────────────────
  setFetch({ status: 200, body: RSS });
  res = mkRes(); await feed(mkReq('GET', { query: { url: encodeURIComponent('https://ex.com/feed') } }), res);
  ok(res.code === 200 && Array.isArray(res.payload?.items) && res.payload.items.length >= 1, 'feed GET single: 200 + items');

  // ── FEED POST over the limit → throttled:true, status 200 ─────────────────────
  setFetch({ status: 200, body: RSS });
  let throttledSeen = false, everThrew = false;
  for (let i = 0; i < 62; i++) { const r = mkRes(); try { await feed(mkReq('POST', { headers: { 'x-forwarded-for': '198.51.100.7' }, body: { urls: ['https://ex.com/feed'] } }), r); } catch { everThrew = true; } if (r.payload?.throttled) { throttledSeen = true; break; } }
  ok(!everThrew, 'feed POST throttle loop: never throws');
  ok(throttledSeen, 'feed POST over limit → throttled:true (status 200), not a 500');

  // ── EXTRACT og ok ─────────────────────────────────────────────────────────────
  setFetch({ status: 200, body: HTML_OG });
  res = mkRes(); threw = false;
  try { await extract(mkReq('GET', { query: { og: '1', url: 'https://ex.com/article' } }), res); } catch (e) { threw = true; console.log('  extract og threw:', e && e.name, e && e.message); }
  ok(!threw, 'extract ?og=1: handler does not throw (the AQ4 crash)');
  ok(res.code === 200 && res.payload?.image === 'https://cdn.ex.com/p.jpg', 'extract ?og=1: returns the og:image');

  // ── EXTRACT og gnews-skip (no fetch, no throw) ───────────────────────────────
  res = mkRes(); await extract(mkReq('GET', { query: { og: '1', url: 'https://news.google.com/rss/articles/xyz' } }), res);
  ok(res.code === 200 && res.payload?.image === '' && res.payload?.skip, 'extract ?og=1 gnews/insecure → skip, image ""');

  // ── EXTRACT og hostile redirect to a private address → blocked, image "", no fetch of 169.254 ──
  let hitPrivate = false;
  setFetch((u) => { if (/169\.254\.169\.254|127\.0\.0\.1|localhost/i.test(u)) { hitPrivate = true; return { status: 200, body: HTML_OG }; } return { status: 302, headers: { location: 'http://169.254.169.254/latest/meta-data/' } }; });
  res = mkRes(); threw = false;
  try { await extract(mkReq('GET', { query: { og: '1', url: 'https://evil.example/article' } }), res); } catch { threw = true; }
  ok(!threw, 'extract ?og=1 hostile redirect: no throw');
  ok(res.code === 200 && res.payload?.image === '', 'extract ?og=1 hostile redirect → image "" (SSRF-blocked)');
  ok(!hitPrivate, 'extract ?og=1 hostile redirect: the private metadata host was NEVER fetched');

  // ── EXTRACT og over the limit → throttled ─────────────────────────────────────
  setFetch({ status: 200, body: HTML_OG });
  let ogThrottled = false, ogThrew = false;
  for (let i = 0; i < 122; i++) { const r = mkRes(); try { await extract(mkReq('GET', { query: { og: '1', url: 'https://ex.com/a' + i }, headers: { 'x-forwarded-for': '198.51.100.8' } }), r); } catch { ogThrew = true; } if (r.payload?.throttled) { ogThrottled = true; break; } }
  ok(!ogThrew, 'extract ?og=1 throttle loop: never throws');
  ok(ogThrottled, 'extract ?og=1 over limit → throttled:true, not a 500');

  // ── DISCOVER newsletters (no token) → [] ──────────────────────────────────────
  const { default: discover } = await import('../../api/discover.js');
  setFetch({ status: 200, body: '{}' });
  res = mkRes(); threw = false;
  try { await discover(mkReq('POST', { body: { mode: 'newsletters' } }), res); } catch { threw = true; }
  ok(!threw && res.code === 200 && Array.isArray(res.payload?.newsletters) && res.payload.newsletters.length === 0, 'discover newsletters no-token → [] 200');

  // ── DISCOVER search → resolves without throwing, sets a status ────────────────
  res = mkRes(); threw = false;
  try { await discover(mkReq('POST', { body: { mode: 'search', q: 'texas' } }), res); } catch (e) { threw = true; console.log('  discover search threw:', e && e.name); }
  ok(!threw && typeof res.code === 'number' && res.code > 0, 'discover search: resolves + sets a status');

  // ── GENERIC SMOKE: every api file's handler, basic invocation, no TypeError/ReferenceError ────
  restoreFetch(); setFetch({ status: 200, body: '{}' });
  const fs = await import('node:fs'); const path = await import('node:path');
  const apiDir = path.resolve('api');
  const files = fs.readdirSync(apiDir).filter(f => f.endsWith('.js'));
  for (const f of files) {
    let mod; try { mod = await import('../../api/' + f); } catch (e) { ok(false, `smoke ${f}: import threw ${e?.name}: ${e?.message}`); continue; }
    const h = mod.default; if (typeof h !== 'function') { ok(false, `smoke ${f}: no default-export handler`); continue; }
    const r = mkRes(); let err = null;
    try { await h(mkReq('GET', { query: {} }), r); } catch (e) { err = e; }
    const entryBug = err && (err instanceof TypeError || err instanceof ReferenceError);
    ok(!entryBug, `smoke ${f}: GET must not raise TypeError/ReferenceError at entry${err ? ' ('+err.name+': '+err.message+')' : ''}`);
    ok(r.code > 0 || !err, `smoke ${f}: GET set a status or resolved cleanly`);
  }

  restoreFetch();
  console.log(`\nAPI-HANDLERS-AR1 — ${fail} failures, ${pass} passed`);
  console.log(fail ? 'FAIL' : 'ALL PASS');
  process.exit(fail ? 1 : 0);
};
run().catch(e => { console.log('FATAL', e); process.exit(1); });
