// V1a (AU): the shared category sub-topic row is now an executive UNDERLINE-TAB bar (ESPN/Yahoo
// influence), not bordered pills. On Energy at all five target widths: the row is a single ≤44px line
// of tabs with ≥44px hit targets; the active tab has NO pill border/fill and a 2px accent underline;
// the clipped side carries a 24px fade affordance; "Data Centers" (not "Data-center"). Uses the
// shared fixtures + dist server.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';

const BASE = (process.env.BASE || 'http://localhost:8137') + '/?debug=1';
const browser = await chromium.launch();
let fail = 0;
const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };

for (const [w, h] of [[390, 844], [820, 1180], [1194, 834], [1366, 892], [1440, 900]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: w <= 640, hasTouch: w <= 640 });
  const p = await ctx.newPage();
  await installRealFixtures(p, { distinctImages: true });
  await p.goto(BASE, { waitUntil: 'domcontentloaded' });
  await p.evaluate(() => window.__nav && window.__nav('bloom')).catch(() => {});
  await p.waitForTimeout(2200);
  const r = await p.evaluate(() => {
    const row = document.querySelector('.cat-chip-row.tabs');
    if (!row) return { noTabs: true };
    const chips = [...row.querySelectorAll('.cat-chip')];
    const active = row.querySelector('.cat-chip.active');
    const acs = active ? getComputedStyle(active) : null;
    return {
      rowH: Math.round(row.getBoundingClientRect().height),
      minChipHit: Math.round(Math.min(...chips.map(c => c.getBoundingClientRect().height))),
      activeBorderPx: acs ? parseFloat(acs.borderBottomWidth) + parseFloat(acs.borderTopWidth) + parseFloat(acs.borderLeftWidth) + parseFloat(acs.borderRightWidth) : 99,
      activeBgTransparent: acs ? (acs.backgroundColor === 'rgba(0, 0, 0, 0)' || acs.backgroundColor === 'transparent') : false,
      underlinePx: active ? Math.round(parseFloat(getComputedStyle(active, '::after').height)) : 0,
      faded: row.className.includes('fade-l') || row.className.includes('fade-r'),
      dataCenters: chips.some(c => /Data Centers/.test(c.textContent)) && !chips.some(c => /Data-center/.test(c.textContent)),
    };
  });
  const good = !r.noTabs && r.rowH <= 45 && r.minChipHit >= 44 && r.activeBorderPx === 0 && r.activeBgTransparent && r.underlinePx === 2 && r.faded && r.dataCenters;
  ok(good, `[energy ${w}] exec tabs: rowH=${r.rowH} hit=${r.minChipHit} border=${r.activeBorderPx} bgT=${r.activeBgTransparent} underline=${r.underlinePx} fade=${r.faded} dataCenters=${r.dataCenters}`);
  await ctx.close();
}

console.log(`\nEXEC-TABS-V1 — ${fail ? fail + ' FAIL' : 'ALL PASS'}`);
await browser.close();
process.exit(fail ? 1 : 0);
