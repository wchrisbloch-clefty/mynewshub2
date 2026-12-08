// AN1 + AP9(c) — header tab-count acceptance, covering BOTH the pointer (desktop) and the coarse
// (iPad touch) layout. Categories must be reachable as top-level nav at every width: PriorityNav
// tabs at ≥1025, the scrollable chip bar at iPad portrait (641–1024). Asserts the minimum visible
// category count per width + header ≤140 at ≥1281, and on TOUCH also that each nav tab is a ≥44px
// tap target. DECISION: iPad at 1366 intentionally follows the touch layout (8 tabs + More) — its
// 54px tap-friendly tabs leave room for one fewer than the desktop layout's 9; both clear the ≥8
// minimum. Guards against the AL6 regression where everything collapsed into "News + More".
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';

const BASE = (process.env.BASE || 'http://localhost:8137') + '/?debug=1';
const IPAD_UA = 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0';
// [width, minCategories, pointerMode]. Both pointer + touch at the PriorityNav widths (1366/1440).
const WANT = [
  [1440, 9, 'pointer'], [1440, 9, 'touch'],
  [1366, 8, 'pointer'], [1366, 8, 'touch'],
  [1194, 6, 'pointer'], [1024, 5, 'pointer'], [820, 3, 'pointer'],
];
let fail = 0;
const browser = await chromium.launch();

for (const [w, min, mode] of WANT) {
  const touch = mode === 'touch';
  const ctx = await browser.newContext({ viewport: { width: w, height: 900 }, deviceScaleFactor: touch ? 2 : 1, hasTouch: touch, userAgent: touch ? IPAD_UA : undefined });
  await installRealFixtures(ctx);
  const pg = await ctx.newPage();
  await pg.goto(BASE, { waitUntil: 'networkidle', timeout: 30000 }).catch(() => {});
  await pg.waitForTimeout(1100);
  const r = await pg.evaluate(() => {
    const navTabsEl = document.querySelector('.nav-tabs');
    const navShown = navTabsEl && getComputedStyle(navTabsEl).display !== 'none';
    const tabEls = Array.from(document.querySelectorAll('.nav-tabs > button.nav-tab'));
    const tabs = tabEls.map(e => e.textContent.trim());
    const tabMinH = tabEls.length ? Math.min(...tabEls.map(e => Math.round(e.getBoundingClientRect().height))) : null;
    const chipbar = document.querySelector('.mobile-top .chip-bar, .chip-bar');
    let chips = [];
    if (chipbar) chips = Array.from(chipbar.querySelectorAll('.chip'))
      .map(c => c.textContent.trim()).filter(t => t && !/^more/i.test(t));
    const main = document.querySelector('.hub-main');
    const headerH = main ? Math.round(main.getBoundingClientRect().top + window.scrollY) : null;
    return { navShown, tabCount: tabs.length, tabMinH, chipCount: chips.length, headerH, coarse: matchMedia('(pointer: coarse)').matches };
  });
  const n = r.navShown ? r.tabCount : r.chipCount;
  const src = r.navShown ? 'tabs' : 'chips';
  const ok = n >= min;
  if (!ok) fail++;
  let note = '';
  if (w >= 1281) { const hok = r.headerH != null && r.headerH <= 140; if (!hok) fail++; note += ` · header ${r.headerH}px ${hok ? 'OK' : 'FAIL(>140)'}`; }
  if (touch && r.navShown) { const tok = r.tabMinH != null && r.tabMinH >= 44; if (!tok) fail++; note += ` · tabH ${r.tabMinH}px ${tok ? 'OK' : 'FAIL(<44)'}`; }
  console.log(`${w} ${mode}: ${n} ${src} (need ≥${min}) ${ok ? 'PASS' : 'FAIL'}${note}`);
  await ctx.close();
}
await browser.close();
console.log(`\nNAV-TABS — ${fail} failure(s)`);
console.log(fail ? 'FAIL' : 'ALL PASS');
process.exit(fail ? 1 : 0);
