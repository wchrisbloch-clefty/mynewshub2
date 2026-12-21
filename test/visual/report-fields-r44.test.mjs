// R44 — report fields so the booth can grade C2 / C3 / C4 and lanes (MOCKED, Playwright):
// labelCounts.rows[].ladder · sinceLastLooked · energyPrices (Energy) · rails.modules[].titles (every
// page) · trendingRendered (every page with a Trending module) · k3Hooks note for rivalDelta on Energy.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';
const BASE = (process.env.BASE || 'http://localhost:8137') + '/?debug=1';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1366, height: 900 } }); await installRealFixtures(ctx);
await ctx.route('**/api/quote**', async r => { const u = new URL(r.request().url()); const syms = (u.searchParams.get('syms') || u.searchParams.get('sym') || '').split(',').filter(Boolean);
  const quotes = Object.fromEntries(syms.map(s => [s, { price: s === 'CL=F' ? 71.42 : s === 'NG=F' ? 3.48 : 100, chg: -0.2, pct: -0.4 }]));
  return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(u.searchParams.get('syms') ? { quotes } : quotes[syms[0]] || {}) }); });
await ctx.addInitScript(() => { try { localStorage.setItem('v26_lastVisit', String(Date.now() - 3 * 3600e3)); } catch {} });
const p = await ctx.newPage(); await p.goto(BASE, { waitUntil: 'domcontentloaded' });
await p.waitForFunction(() => typeof window.__nav === 'function', { timeout: 12000 }).catch(() => {});
const sizes = {};
for (const page of ['general', 'bloom', 'sports', 'business']) {
  await p.evaluate(pg => window.__nav(pg), page); await p.waitForTimeout(4000);
  const r = await p.evaluate(() => window.__buildDeviceReport && window.__buildDeviceReport());
  if (!r) { ok(false, `[${page}] report`); continue; }
  sizes[page] = JSON.stringify(r).length;
  const rowsWithLadder = ((r.labelCounts && r.labelCounts.rows) || []).filter(x => x.ladder);
  ok(Array.isArray(r.labelCounts && r.labelCounts.rows) && (r.labelCounts.rows.length === 0 || rowsWithLadder.length > 0) && rowsWithLadder.every(x => /^(Single source|Developing|Confirmed)$/.test(x.ladder.rung) && typeof x.ladder.wire === 'boolean'), `[${page}] labelCounts.rows[].ladder (${rowsWithLadder.map(x => x.ladder.rung).slice(0, 3).join(', ')})`);
  ok(r.sinceLastLooked && typeof r.sinceLastLooked.pillShown === 'boolean' && 'dotsRendered' in r.sinceLastLooked && r.sinceLastLooked.storageOk === true, `[${page}] sinceLastLooked ${JSON.stringify(r.sinceLastLooked)}`);
  const mods = (r.rails && r.rails.modules) || [];
  ok(mods.length > 0 && mods.every(m => Array.isArray(m.titles) && m.titles.length <= 8), `[${page}] rails.modules[].titles (${mods.map(m => m.module + ':' + m.titles.length).join(' ')})`);
  const tm = mods.find(m => m.module === 'trending');
  if (tm) ok(r.trendingRendered && Array.isArray(r.trendingRendered.rows) && r.trendingRendered.rows.length === tm.rows, `[${page}] trendingRendered rows ${r.trendingRendered && r.trendingRendered.rows.length} = rails trending rows ${tm.rows}`);
  if (page === 'bloom') {
    ok(r.energyPrices && r.energyPrices.rendered === true && r.energyPrices.tiles.length === 2 && r.energyPrices.tiles.every(t => t.label && Number.isFinite(t.price)), `[bloom] energyPrices ${JSON.stringify(r.energyPrices)}`);
    ok(mods.some(m => m.module === 'prices' && m.rows === 2), '[bloom] rails.modules lists the Prices module');
    ok(r.k3Hooks && r.k3Hooks.notes && /by design/.test(r.k3Hooks.notes.rivalDelta), '[bloom] k3Hooks says rivalDelta is false by design');
  } else ok(r.energyPrices === null, `[${page}] energyPrices null off Energy`);
}
console.log('  report sizes (chars):', JSON.stringify(sizes));
await b.close();
console.log(fail ? `\n${fail} FAILED` : '\nALL PASS'); process.exit(fail ? 1 : 0);
