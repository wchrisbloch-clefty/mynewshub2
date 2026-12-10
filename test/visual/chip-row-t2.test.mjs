// T2 — one shared sub-topic chip row on every category page. Asserts that Energy, AI & Tech,
// Business & Markets and Pop Culture all render the SAME component (.cat-chip-row) in the SAME
// place — directly under the page header and above Top Stories — and that the old per-section chip
// implementations (.pc-subtabs / .en-subtabs / .sport-tabs) no longer render on those pages.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';
const BASE = (process.env.BASE || 'http://localhost:8137') + '/?debug=1';

const CATS = [['bloom', 10], ['tech', 6], ['business', 3], ['popculture', 5]];
const WIDTHS = [[390, 844], [820, 1180], [1194, 834], [1366, 892]];
const b = await chromium.launch();
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL:', m); } };

for (const [w, h] of WIDTHS) {
  for (const [route, minChips] of CATS) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: w <= 640, hasTouch: w <= 640 });
    const p = await ctx.newPage();
    await installRealFixtures(p, { distinctImages: true });
    await p.goto(BASE, { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => typeof window.__nav === 'function', { timeout: 12000 }).catch(() => {});
    await p.evaluate(r => window.__nav(r), route); await p.waitForTimeout(2200);
    const r = await p.evaluate(() => {
      const scope = document.querySelector('.feed-col') || document;
      const chip = scope.querySelector('.cat-chip-row');
      const toh = scope.querySelector('.toh-strip, .toh-reserve');
      const hdr = scope.querySelector('.page-header-row');
      const rc = chip && chip.getBoundingClientRect();
      const rt = toh && toh.getBoundingClientRect();
      const rh = hdr && hdr.getBoundingClientRect();
      // min 44px tap target on every chip
      const under44 = [...(chip ? chip.querySelectorAll('.cat-chip') : [])].filter(el => el.getBoundingClientRect().height < 43.5).length;
      // one line (chips don't wrap): all chips share ~the same top
      const tops = [...(chip ? chip.querySelectorAll('.cat-chip') : [])].map(el => Math.round(el.getBoundingClientRect().top));
      const oneLine = tops.length ? (Math.max(...tops) - Math.min(...tops) <= 4) : false;
      return {
        hasChip: !!chip, chipCount: chip ? chip.querySelectorAll('.cat-chip').length : 0,
        belowHdr: rc && rh ? rc.top >= rh.top - 2 : null,
        aboveToh: rc && rt ? rc.top < rt.top : (rt ? false : 'noToh'),
        under44, oneLine,
        oldChips: document.querySelectorAll('.pc-subtabs, .en-subtabs, .sport-tabs').length,
      };
    });
    const tag = `${route}@${w}`;
    ok(r.hasChip, `${tag}: shared .cat-chip-row present`);
    ok(r.chipCount >= minChips, `${tag}: ${r.chipCount} chips (≥${minChips})`);
    ok(r.belowHdr === true, `${tag}: chip row below the page header`);
    ok(r.aboveToh === true || r.aboveToh === 'noToh', `${tag}: chip row above Top Stories (${r.aboveToh})`);
    ok(r.under44 === 0, `${tag}: all chips ≥44px tall (${r.under44} under)`);
    // One line (no wrap) on single-column widths; at ≥1101 the narrow feed column wraps long chip sets.
    if (w < 1101) ok(r.oneLine, `${tag}: chips on one line (no wrap)`);
    ok(r.oldChips === 0, `${tag}: no legacy chip rows (.pc-subtabs/.en-subtabs/.sport-tabs) (${r.oldChips})`);
    await ctx.close();
  }
}
await b.close();
console.log(`\nCHIP-ROW-T2 — ${fail} failures, ${pass} passed`);
console.log(fail ? 'SOME FAILED' : 'ALL PASS');
process.exit(fail ? 1 : 0);
