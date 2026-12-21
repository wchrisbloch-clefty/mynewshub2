// C4 — Energy "Prices" tiles. Pure half + a Playwright half (MOCKED /api/quote from realfix). No new
// fetch: tiles read the ticker's shared quote snapshot. Symbols are ones the ticker already uses.
import { readFileSync } from 'node:fs';
import { priceTiles, PRICE_TILES, NEEDS_CB } from '../../src/modules/energy-prices/index.js';
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const app = readFileSync(new URL('../../src/App.jsx', import.meta.url), 'utf8');
for (const t of PRICE_TILES) ok(app.includes(`sym:'${t.sym}'`), `${t.label}: ${t.sym} is a symbol the ticker already fetches`);
ok(!PRICE_TILES.some(t => /BZ=F/.test(t.sym)) && NEEDS_CB.some(x => x.label === 'Brent') && NEEDS_CB.some(x => x.label === 'ERCOT'), 'Brent + ERCOT not shown (NEEDS-CB, unverified)');
ok(priceTiles({ 'CL=F': { price: 71.2, pct: -1.1 } }).length === 1, 'a tile with no data is hidden');
ok(priceTiles({}).length === 0 && priceTiles({ 'NG=F': { price: 0 } }).length === 0, 'no data → nothing renders');
ok([...app.matchAll(/\{pricesNode\}\s*\{forMe(Node)?\}/g)].length === 3, 'source order: Prices precedes For Me in all three rail placements (wide, narrow-stacked, narrow-inline)');
const css = readFileSync(new URL('../../src/modules/energy-prices/energy-prices.css', import.meta.url), 'utf8');
ok(!/#[0-9a-f]{3,8}\b|rgb\(/i.test(css), 'tiles use the shared tokens only');
// Playwright: on Energy, between Top Headlines and For Me; absent elsewhere
const BASE = (process.env.BASE || 'http://localhost:8137') + '/?debug=1';
const b = await chromium.launch();
for (const [w, h] of [[1366, 900], [1194, 834], [820, 1180], [390, 844]]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h } }); await installRealFixtures(ctx);
  // the ticker's BATCHED call (/api/quote?syms=…) → { quotes:{SYM:{price,chg,pct}} } (realfix only stubs ?sym=)
  await ctx.route('**/api/quote**', async r => { const u = new URL(r.request().url()); const syms = (u.searchParams.get('syms') || u.searchParams.get('sym') || '').split(',').filter(Boolean);
    const quotes = Object.fromEntries(syms.map(s => [s, { price: s === 'CL=F' ? 71.42 : s === 'NG=F' ? 3.48 : 100, chg: -0.2, pct: -0.4 }]));
    return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(u.searchParams.get('syms') ? { quotes } : quotes[syms[0]] || {}) }); });
  const p = await ctx.newPage(); await p.goto(BASE, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => typeof window.__nav === 'function', { timeout: 12000 }).catch(() => {});
  await p.waitForTimeout(2500);
  const home = await p.evaluate(() => !!document.querySelector('.ep-mod'));
  await p.evaluate(() => window.__nav('bloom')); await p.waitForTimeout(3500);
  const r = await p.evaluate(() => { const ep = document.querySelector('.ep-mod'); const th = document.querySelector('.th-mod'); const fy = document.querySelector('.foryou');
    const after = (a, b2) => !!(a && b2 && (a.compareDocumentPosition(b2) & Node.DOCUMENT_POSITION_FOLLOWING));
    return { overflow: !!(ep && ep.getBoundingClientRect().right > innerWidth + 1), tileOverflow: ep ? [...ep.querySelectorAll('.ep-tile')].some(t => t.scrollWidth > t.clientWidth + 1) : false, tiles: ep ? ep.querySelectorAll('.ep-tile').length : 0, afterTH: ep && th ? after(th, ep) : null, beforeFY: ep && fy ? after(ep, fy) : null, hasFY: !!fy }; });
  await p.evaluate(() => window.__nav('business')); await p.waitForTimeout(2500);
  const biz = await p.evaluate(() => !!document.querySelector('.ep-mod'));
  console.log(`  [${w}]`, JSON.stringify(r), 'home:', home, 'business:', biz);
  ok(r.tiles === 2, `[${w}] Energy shows WTI + Henry Hub tiles (${r.tiles})`);
  ok(r.afterTH !== false && (r.beforeFY !== false), `[${w}] placed after Top Headlines${r.hasFY ? ' and before For Me' : ''}`);
  ok(!r.overflow && !r.tileOverflow, `[${w}] the Prices module never extends past the viewport (page-level overflow is the sweep's job)`);
  ok(!home && !biz, `[${w}] Energy only (not on Home / Business)`);
  await ctx.close();
}
await b.close();
console.log(fail ? `\n${fail} FAILED` : '\nALL PASS'); process.exit(fail ? 1 : 0);
