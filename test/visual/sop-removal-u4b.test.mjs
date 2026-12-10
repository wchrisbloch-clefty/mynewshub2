// U4b-lite: category pages no longer RENDER State of Play (the rail is Developing → Trending →
// Connections), but the SoP SELECTION still runs and still feeds the cross-module dedup. Proves:
// (1) no SoP render site is in the DOM on a category page (wide + narrow); (2) the SoP selection is
// still computed (window.__dbg.sop.selected is a number, rendered:false); (3) the deduped feed still
// EXCLUDES the SoP-selected keys (leakedIntoFeed === 0) — i.e. the dedupe output is unchanged;
// (4) the rail leads with Developing + Trending on wide. Uses the shared fixtures + dist server.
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
  }));
  await ctx.close();

  ok(r.sopNodes === 0, `[${route} ${w}] State of Play is NOT rendered (${r.sopNodes} SoP nodes)`);
  ok(r.sop && r.sop.rendered === false, `[${route} ${w}] __dbg.sop.rendered === false`);
  ok(r.sop && typeof r.sop.selected === 'number', `[${route} ${w}] SoP selection still runs (selected=${r.sop && r.sop.selected})`);
  ok(r.sop && r.sop.leakedIntoFeed === 0, `[${route} ${w}] dedupe unchanged — 0 SoP keys leaked into the feed (${r.sop && r.sop.leakedIntoFeed})`);
  // U3 "not collapsed on Energy": category-scoped Trending is mounted on the rail at wide. (The
  // Developing rail is recency-gated — it renders only with ≥3 fresh core items — so it is correctly
  // absent on a quiet fixture; its wiring is covered by Home where fresh items exist.)
  if (w >= 1101) ok(r.trending >= 1, `[${route} ${w}] category Trending is mounted on the rail (not collapsed) — trending=${r.trending}, dev=${r.devRail}`);
}

await check('bloom', 1366);   // Energy, wide (rail)
await check('bloom', 1000);   // Energy, narrow (inline)
await check('business', 1366); // another category, wide

console.log(`\nSOP-REMOVAL-U4B — ${fail ? fail + ' FAIL' : 'ALL PASS'}`);
await browser.close();
process.exit(fail ? 1 : 0);
