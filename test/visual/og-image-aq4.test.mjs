// AQ4 — og:image enrichment. parseOgImage extracts og:image/twitter:image, resolves relative URLs,
// returns HTTPS only. The head fetch goes through fetchTextGuarded, whose manual redirect loop blocks
// a hostile redirect to a private address (SSRF). The og mode skips Google-News redirect links.
import { parseOgImage } from '../../api/extract.js';
import { fetchTextGuarded } from '../../lib/guarded-fetch.js';

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL:', m); } };
const base = 'https://www.reuters.com/world/some-article';

// ── parseOgImage ──
ok(parseOgImage('<meta property="og:image" content="https://img.reuters.com/a.jpg">', base) === 'https://img.reuters.com/a.jpg', 'og:image absolute');
ok(parseOgImage('<meta content="https://img.reuters.com/b.jpg" property="og:image">', base) === 'https://img.reuters.com/b.jpg', 'og:image (content-first attr order)');
ok(parseOgImage('<meta property="og:image:url" content="https://img.x/c.jpg">', base) === 'https://img.x/c.jpg', 'og:image:url variant');
ok(parseOgImage('<meta name="twitter:image" content="https://img.x/t.jpg">', base) === 'https://img.x/t.jpg', 'twitter:image fallback');
ok(parseOgImage('<meta property="og:image" content="/media/rel.jpg">', base) === 'https://www.reuters.com/media/rel.jpg', 'relative URL resolved against the page');
ok(parseOgImage('<meta property="og:image" content="http://img.x/insecure.jpg">', base) === '', 'http (non-https) rejected');
ok(parseOgImage('<meta property="og:image" content="data:image/png;base64,AAAA">', base) === '', 'data: URI rejected');
ok(parseOgImage('<title>No image here</title>', base) === '', 'no meta → empty');

// ── hostile redirect to a private address is blocked by the guarded head fetch (SSRF) ──
const run = async () => {
  let hop = 0;
  const fetchImpl = async (u) => {
    hop++;
    if (hop === 1) return { ok: false, status: 302, headers: { get: (k) => (k.toLowerCase() === 'location' ? 'http://169.254.169.254/latest/meta-data/' : null) } };
    // should never be reached: the guard re-checks isSafeHttpUrl on the redirect target
    return { ok: true, status: 200, text: async () => '<meta property="og:image" content="https://evil/x.jpg">' };
  };
  const r = await fetchTextGuarded('https://news-site.example.com/a', { fetchImpl, maxBytes: 100 * 1024 });
  ok(r.ok === false && r.err === 'blocked', 'hostile redirect to 169.254.169.254 (metadata) is blocked, not followed');

  console.log(`\nOG-IMAGE-AQ4 — ${fail} failures, ${pass} passed`);
  console.log(fail ? 'FAIL' : 'ALL PASS');
  process.exit(fail ? 1 : 0);
};
run();
