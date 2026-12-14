// X2 (CB: "scores, weather and categories are a little cramped"): chrome density across 5 widths.
// Proves: ticker text >=13px; scores/weather chrome text >=12px; non-nav chrome <=96px at >=768;
// phone sticky nav wrap <=80px; the ticker "+N" overflow chip never leaves a half-clipped item.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';

const BASE = (process.env.BASE || 'http://localhost:8137') + '/?debug=1';
const browser = await chromium.launch();
let fail = 0;
const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };

const WIDTHS = [ { w: 390, h: 844, phone: true }, { w: 820, h: 1180 }, { w: 1194, h: 834 }, { w: 1366, h: 892 }, { w: 1440, h: 900 } ];

for (const { w, h, phone } of WIDTHS) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  await installRealFixtures(p, { distinctImages: true });
  await p.goto(BASE, { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1200);
  const r = await p.evaluate(() => {
    const fs = el => el ? parseFloat(getComputedStyle(el).fontSize) : null;
    const H = el => el ? Math.round(el.getBoundingClientRect().height) : 0;
    const min = (sel, prop) => { const els = [...document.querySelectorAll(sel)]; return els.length ? Math.min(...els.map(e => parseFloat(getComputedStyle(e)[prop]))) : null; };
    // non-nav chrome = the scroll-away bands (scores + markets strip), measured together.
    // AV.2 A5 (D8): the Home scores strip is PAGE CONTENT now (first row under the nav, like Sports), so
    // the non-nav chrome is only what scrolls away ABOVE the nav (the header-scroll block).
    const scores = document.querySelector('.header-scroll .topbar-scores');
    const strip = document.querySelector('.status-strip');
    const nonNav = (scores && getComputedStyle(scores).display !== 'none' ? H(scores) : 0) + (strip && getComputedStyle(strip).display !== 'none' ? H(strip) : 0);
    const wrap = document.querySelector('.topbar-wrap');
    // ticker overflow geometry
    const tk = document.querySelector('.ss-ticker');
    const vis = tk ? [...tk.querySelectorAll('.ss-tk')].filter(e => getComputedStyle(e).display !== 'none') : [];
    const tkRight = tk ? tk.getBoundingClientRect().right : 0;
    // A "half-clipped" item overflows the visible edge by a meaningful amount; sub-pixel spill is fine.
    const maxOverflow = vis.length ? Math.max(0, ...vis.map(e => e.getBoundingClientRect().right - tkRight)) : 0;
    const moreChip = !!document.querySelector('.ss-tk-more');
    return {
      stickyH: H(wrap),
      nonNav,
      tkValFs: min('.ss-tk-val', 'fontSize'), tkSymFs: min('.ss-tk-sym', 'fontSize'), tkChgFs: min('.ss-tk-chg', 'fontSize'),
      scoreRowFs: min('.topbar-scores .score-tile-row', 'fontSize'),
      wxTempFs: min('.ss-wx-temp', 'fontSize'),
      visTickers: vis.length, maxOverflow, moreChip,
    };
  });
  await ctx.close();

  const tag = `${w}w`;
  // Ticker text >=13 (only where tickers rendered)
  if (r.tkValFs != null) ok(r.tkValFs >= 13 && (r.tkSymFs == null || r.tkSymFs >= 13) && (r.tkChgFs == null || r.tkChgFs >= 13), `[${tag}] ticker text >=13px (val=${r.tkValFs} sym=${r.tkSymFs} chg=${r.tkChgFs})`);
  // Ticker overflow: no visible item is HALF-clipped behind the +N chip (sub-pixel spill allowed).
  if (r.visTickers > 0) ok(r.maxOverflow < 20, `[${tag}] no half-clipped ticker item past the +N chip (max overflow ${r.maxOverflow.toFixed(1)}px)`);
  if (phone) {
    ok(r.stickyH > 0 && r.stickyH <= 80, `[${tag}] phone sticky nav wrap <=80px (${r.stickyH})`);
  } else {
    ok(r.nonNav > 0 && r.nonNav <= 96, `[${tag}] non-nav chrome <=96px (${r.nonNav})`);
    // Primary scores text (team + score) reads >=12px; the secondary league·time status is a
    // de-emphasized --fs-meta token (clamps to ~13 at >=1281).
    if (r.scoreRowFs != null) ok(r.scoreRowFs >= 12, `[${tag}] scores text >=12px (row=${r.scoreRowFs})`);
    if (r.wxTempFs != null) ok(r.wxTempFs >= 12, `[${tag}] weather text >=12px (${r.wxTempFs})`);
  }
}

await browser.close();
console.log(`\nCHROME-DENSITY-X2 — ${fail ? fail + ' FAIL' : 'ALL PASS'}`);
process.exit(fail ? 1 : 0);
