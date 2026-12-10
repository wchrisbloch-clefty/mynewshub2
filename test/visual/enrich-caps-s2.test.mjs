// S2 — image enrichment is bounded and never wastes a call. Fixture: 30 image-less general items —
// 20 normal https + 10 news.google.com (known-bad). Acceptance: attempts ≤ 24; zero attempts on a
// known-bad host (the 10 gnews go to `skipped`, not `attempted`); reasonHistogram present.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
const BASE = (process.env.BASE || 'http://localhost:8137') + '/?debug=1';
const iso = m => new Date(Date.now() + m * 60000).toISOString();
const SRC = ['Reuters', 'AP', 'BBC News', 'NPR', 'CNBC', 'Bloomberg', 'Axios', 'Politico', 'The Hill', 'CBS News'];
// 30 distinct image-less headlines; links 0-19 normal https, 20-29 news.google.com (known-bad).
const items = Array.from({ length: 30 }, (_, i) => ({
  title: `Image-less Headline ${i} That Needs Enrichment From The Article Page`,
  link: i < 20 ? `https://pub${i}.example.com/story/${i}` : `https://news.google.com/rss/articles/${i}`,
  pubDate: iso(-5 - i), img: '', desc: `Standfirst ${i}`, source: SRC[i % SRC.length], cat: 'general',
}));

const b = await chromium.launch();
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL:', m); } };
const ctx = await b.newContext({ viewport: { width: 1366, height: 900 } });
const p = await ctx.newPage();
let extractCalls = 0; const extractHosts = new Set();
await p.route('**/api/extract**', async r => {
  extractCalls++;
  try { extractHosts.add(new URL(new URL(r.request().url()).searchParams.get('url')).host); } catch {}
  return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ image: '' }) }); // no-og for all
});
await p.route('**/api/feed**', async r => {
  if (r.request().method() === 'POST') { let urls = []; try { urls = JSON.parse(r.request().postData() || '{}').urls || []; } catch {}
    return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ results: urls.map(u => ({ url: u, items, status: 200 })) }) }); }
  return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ items, status: 200 }) });
});
await p.route('**/api/**', async r => { if (/\/api\/(feed|extract)/.test(r.request().url())) return r.fallback(); return r.fulfill({ status: 200, contentType: 'application/json', body: '{"items":[],"results":[],"events":[]}' }); });

await p.goto(BASE, { waitUntil: 'domcontentloaded' });
await p.waitForTimeout(3500);
const im = await p.evaluate(() => (window.__dbg && window.__dbg.images && window.__dbg.images.general) || null);
await ctx.close(); await b.close();

console.log('S2 images.general:', JSON.stringify(im), '| extractCalls:', extractCalls, '| extractHosts:', [...extractHosts]);
ok(im, 'imagesEnriched.general present');
ok(im && im.attempted <= 24, `attempts ≤ 24 (got ${im && im.attempted})`);
ok(im && im.attempted >= 1, 'enrichment actually ran');
ok(im && im.reasonHistogram && typeof im.reasonHistogram === 'object' && Object.keys(im.reasonHistogram).length > 0, 'reasonHistogram present');
ok(![...extractHosts].some(h => /news\.google\.com/.test(h)), `ZERO extract calls to a known-bad host (gnews) — hosts: ${[...extractHosts].slice(0,6)}`);
ok(im && im.skipped >= 10, `the 10 gnews items counted as skipped, not attempted (skipped=${im && im.skipped})`);
// The session negative cache prevents RE-fetching a failed URL: on repeat loads those return
// 'already-failed' (no network). Its presence proves no retry-storm (the spec's per-load cap is 24).
ok(im && im.reasonHistogram && (im.reasonHistogram['already-failed'] || 0) > 0, 'session negative cache engaged (already-failed in histogram → no re-fetch of a failed URL)');

console.log(`\nENRICH-CAPS-S2 — ${fail} failures, ${pass} passed`);
console.log(fail ? 'FAIL' : 'ALL PASS');
process.exit(fail ? 1 : 0);
