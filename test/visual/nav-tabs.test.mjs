// AN1 — header tab-count acceptance. Categories must be reachable as top-level nav at every width:
// PriorityNav tabs at ≥1025, the scrollable chip bar at iPad portrait (641–1024). Asserts the
// minimum visible category count per width + header height ≤140 at ≥1281. Guards against the AL6
// regression where everything collapsed into "News + More".
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';

const BASE = (process.env.BASE || 'http://localhost:8137') + '/?debug=1';
const WANT = [ [1440,9], [1366,8], [1194,6], [1024,5], [820,3] ];
let fail = 0;
const browser = await chromium.launch();

for (const [w, min] of WANT) {
  const ctx = await browser.newContext({ viewport: { width: w, height: 900 }, deviceScaleFactor: 1 });
  await installRealFixtures(ctx);
  const pg = await ctx.newPage();
  await pg.goto(BASE, { waitUntil: 'networkidle', timeout: 30000 }).catch(() => {});
  await pg.waitForTimeout(1100);
  const r = await pg.evaluate(() => {
    const navTabsEl = document.querySelector('.nav-tabs');
    const navShown = navTabsEl && getComputedStyle(navTabsEl).display !== 'none';
    const tabs = Array.from(document.querySelectorAll('.nav-tabs > button.nav-tab')).map(e => e.textContent.trim());
    const chipbar = document.querySelector('.mobile-top .chip-bar, .chip-bar');
    let chips = [];
    if (chipbar) chips = Array.from(chipbar.querySelectorAll('.chip'))
      .map(c => c.textContent.trim()).filter(t => t && !/^more/i.test(t));
    const main = document.querySelector('.hub-main');
    const headerH = main ? Math.round(main.getBoundingClientRect().top + window.scrollY) : null;
    return { navShown, tabCount: tabs.length, chipCount: chips.length, headerH };
  });
  const n = r.navShown ? r.tabCount : r.chipCount;
  const src = r.navShown ? 'tabs' : 'chips';
  const ok = n >= min;
  if (!ok) fail++;
  let hdrNote = '';
  if (w >= 1281) { const hok = r.headerH != null && r.headerH <= 140; if (!hok) fail++; hdrNote = ` · header ${r.headerH}px ${hok ? 'OK' : 'FAIL(>140)'}`; }
  console.log(`${w}: ${n} ${src} (need ≥${min}) ${ok ? 'PASS' : 'FAIL'}${hdrNote}`);
  await ctx.close();
}
await browser.close();
console.log(`\nNAV-TABS — ${fail} failure(s)`);
console.log(fail ? 'FAIL' : 'ALL PASS');
process.exit(fail ? 1 : 0);
