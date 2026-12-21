// X3c (V6): State of Play is FULLY REMOVED from category/Home — no render site AND no silent
// selection/claim. Proves: (1) no SoP render site in the DOM (wide + narrow); (2) the silent SoP
// selection is gone — __dbg.sop is just { removed:true } with NO claimedCount/selected/shownKeys
// (nothing is withheld from the feed any more); (3) the rail leads with Trending on wide. The full
// "All top stories" page and the entity/team StateOfPlay hubs are separate and keep their own logic.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';

const BASE = (process.env.BASE || 'http://localhost:8137') + '/?debug=1';
const browser = await chromium.launch();
let fail = 0;
const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };

async function check(route, w) {
  const ctx = await browser.newContext({ viewport: { width: w, height: 900 }, deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  await installRealFixtures(p, { distinctImages: true });
  await p.goto(BASE, { waitUntil: 'domcontentloaded' });
  if (route !== 'general') { await p.evaluate(r => window.__nav && window.__nav(r), route).catch(() => {}); }
  await p.waitForTimeout(2600);
  const r = await p.evaluate(() => ({
    sopNodes: document.querySelectorAll('.sidebar-sop, .sop-hoist, .sop-mobile').length,
    sop: (window.__dbg && window.__dbg.sop) || null,
    devRail: document.querySelectorAll('.dev-rail').length,
    trending: document.querySelectorAll('.tv2').length,
    trRows: (window.__dbg && window.__dbg.trendingRendered && Array.isArray(window.__dbg.trendingRendered.rows)) ? window.__dbg.trendingRendered.rows.length : null,
  }));
  await ctx.close();

  ok(r.sopNodes === 0, `[${route} ${w}] State of Play is NOT rendered (${r.sopNodes} SoP nodes)`);
  ok(r.sop && r.sop.removed === true, `[${route} ${w}] __dbg.sop.removed === true (V6)`);
  // X3c: the silent selection/claim is gone — no claimedCount, no selected, no shownKeys.
  ok(r.sop && r.sop.claimedCount === undefined && r.sop.selected === undefined && r.sop.shownKeys === undefined, `[${route} ${w}] no silent SoP claim remains (claimedCount/selected/shownKeys removed)`);
  // U3 "not collapsed on Energy": category-scoped Trending is mounted on the rail at wide. (The
  // Developing rail is recency-gated — it renders only with ≥3 fresh core items — so it is correctly
  // absent on a quiet fixture; its wiring is covered by Home where fresh items exist.)
  // R38 (Round 4): an EMPTY strip is hidden, so mounted-on-the-rail is required only when it has rows.
  if (w >= 1101) ok(r.trRows === 0 ? r.trending === 0 : r.trending >= 1, `[${route} ${w}] category Trending is mounted on the rail when it has rows (not collapsed) — rows=${r.trRows}, trending=${r.trending}, dev=${r.devRail}`);
}

await check('bloom', 1366);   // Energy, wide (rail)
await check('bloom', 1000);   // Energy, narrow (inline)
await check('business', 1366); // another category, wide

console.log(`\nSOP-REMOVAL-U4B — ${fail ? fail + ' FAIL' : 'ALL PASS'}`);
await browser.close();
process.exit(fail ? 1 : 0);
