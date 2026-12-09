// AQ2 — source health: reasonCode mapping, the per-source debug table, and the LAST-GOOD cache
// (a source that was good then goes empty shows cached items instead of blanking → the "N unavailable"
// count drops). Before/after is measured on the SAME feeds by flipping the fixture from items → empty.
import { reasonCode } from '../../src/modules/feed-fetch/index.js';
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';

let fail = 0;
const ok = (c, m) => { if (c) console.log('PASS', m); else { fail++; console.log('FAIL', m); } };

// ── reasonCode mapping ──────────────────────────────────────────────────────
ok(reasonCode(0, 'timeout') === 'timeout', 'timeout → timeout');
ok(reasonCode(0, 'blocked') === 'blocked', 'blocked → blocked');
ok(reasonCode(403, '') === 'http-403', 'http 403 → http-403');
ok(reasonCode(200, '') === 'empty', '200 with 0 items → empty');
ok(reasonCode(0, 'network') === 'network', 'network → network');

const BASE = (process.env.BASE || 'http://localhost:8137') + '/?debug=1';
const browser = await chromium.launch();

// A feed route we can flip from "items" to "empty" (GET + batch POST).
const mkItem = (i) => ({ title: `Live story number ${i} that wraps to a second line here`, link: `https://ex.com/s/${i}`, pubDate: new Date(Date.now() - i * 60000).toISOString(), img: '', desc: 'standfirst', source: 'Feed' });
async function run() {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 892 }, deviceScaleFactor: 2 });
  let serveEmpty = false;
  await ctx.route('**/api/feed**', async (r) => {
    const req = r.request();
    const items = serveEmpty ? [] : [mkItem(1), mkItem(2), mkItem(3)];
    if (req.method() === 'POST') { let urls = []; try { urls = (JSON.parse(req.postData() || '{}').urls) || []; } catch {} return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ results: urls.map((u) => ({ url: u, items, status: 200, ms: 5 })) }) }); }
    return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ items, status: 200 }) });
  });
  // stub the other endpoints so the app doesn't error
  await ctx.route('**/api/**', async (r) => { if (/\/api\/feed/.test(r.request().url())) return r.fallback(); return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ items: [], results: [], events: [] }) }); });
  const p = await ctx.newPage();
  await p.goto(BASE, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => typeof window.__loadCat === 'function', { timeout: 12000 }).catch(() => {});
  // Phase A: feeds return items → cache populated, (almost) nothing down.
  await p.evaluate(() => window.__loadCat('general'));
  await p.waitForTimeout(1500);
  const downA = await p.evaluate(() => { const s = (window.__dbg.sources || {}).general || []; return { down: s.filter(x => x.status === 'down').length, ok: s.filter(x => x.status === 'ok').length, rows: s.length }; });
  // Phase B: same feeds now return EMPTY. With the last-good cache they show stale, not down.
  serveEmpty = true;
  await p.evaluate(() => window.__loadCat('general'));
  await p.waitForTimeout(1500);
  const downB = await p.evaluate(() => { const s = (window.__dbg.sources || {}).general || []; return { down: s.filter(x => x.status === 'down').length, stale: s.filter(x => x.status === 'stale').length, rows: s.length }; });
  await ctx.close();
  return { downA, downB };
}
const { downA, downB } = await run();
console.log('before/after (same feeds, flipped to empty):', JSON.stringify({ phaseA: downA, phaseB: downB }));
ok(downA.ok > 0 && downA.down === 0, `phase A: feeds load, 0 unavailable (ok=${downA.ok})`);
ok(downB.stale > 0, `phase B: previously-good feeds now show CACHED (stale=${downB.stale}), not blank`);
ok(downB.down < downA.rows, `phase B: "unavailable" count stays low via the cache (down=${downB.down} of ${downB.rows})`);

console.log(`\nSOURCE-HEALTH-AQ2 — ${fail} failure(s)`);
console.log(fail ? 'FAIL' : 'ALL PASS');
await browser.close();
process.exit(fail ? 1 : 0);
