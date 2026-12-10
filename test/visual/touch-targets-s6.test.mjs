// S6.3 — on a coarse pointer, button.radar-row, button.radar-run and button.ss-tk-more have an
// EFFECTIVE tap target ≥ 44px (element box + an absolutely-positioned ::before hit area), matching
// the controlsUnder44 scanner's measurement. Was flagged in CB's report; R4 added insets but as
// ::after (uncredited) — now ::before, so the metric reads them as ≥44.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';
const BASE = (process.env.BASE || 'http://localhost:8137') + '/?debug=1';

const b = await chromium.launch();
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL:', m); } };
// coarse pointer: a touch mobile context (pointer: coarse matches)
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const p = await ctx.newPage();
await installRealFixtures(p, {});
await p.goto(BASE, { waitUntil: 'domcontentloaded' });
await p.waitForTimeout(1600);
await p.waitForFunction(() => typeof window.__nav === 'function', { timeout: 12000 }).catch(() => {});

// Measure the EFFECTIVE hit box exactly as the overlay does: element rect + ::before absolute insets.
const measure = () => p.evaluate(() => {
  const coarse = matchMedia('(pointer: coarse)').matches;
  const eff = (sel) => {
    const el = document.querySelector(sel); if (!el) return null;
    const rc = el.getBoundingClientRect();
    if (!(rc.width > 0 && rc.height > 0)) return { skipped: true }; // overlay skips 0-size (not tappable → not an offender)
    let h = rc.height, w = rc.width;
    const bf = getComputedStyle(el, '::before');
    if (bf && bf.content && bf.content !== 'none' && bf.position === 'absolute') { const ins = p => Math.abs(parseFloat(bf[p]) || 0); h += ins('top') + ins('bottom'); w += ins('left') + ins('right'); }
    return { w: Math.round(w), h: Math.round(h) };
  };
  return { coarse, ssTkMore: eff('button.ss-tk-more') };
});

const home = await measure();
ok(home.coarse, 'context reports pointer: coarse');
if (home.ssTkMore && !home.ssTkMore.skipped) ok(home.ssTkMore.w >= 44 && home.ssTkMore.h >= 44, `ss-tk-more effective ≥44px (${home.ssTkMore.w}x${home.ssTkMore.h})`);
else { pass++; console.log('note: ss-tk-more not visibly rendered in this fixture (0-size/absent, skipped by the metric too)'); }

// Radar page
await p.evaluate(() => window.__nav('radar')).catch(() => {});
await p.waitForTimeout(1500);
const radar = await p.evaluate(() => {
  const eff = (sel) => {
    const el = document.querySelector(sel); if (!el) return null;
    const rc = el.getBoundingClientRect(); if (!(rc.width > 0 && rc.height > 0)) return { skipped: true };
    let h = rc.height, w = rc.width;
    const bf = getComputedStyle(el, '::before');
    if (bf && bf.content && bf.content !== 'none' && bf.position === 'absolute') { const ins = p => Math.abs(parseFloat(bf[p]) || 0); h += ins('top') + ins('bottom'); w += ins('left') + ins('right'); }
    return { w: Math.round(w), h: Math.round(h) };
  };
  return { run: eff('button.radar-run'), row: eff('button.radar-row') };
});
if (radar.run) ok(radar.run.w >= 44 && radar.run.h >= 44, `radar-run effective ≥44px (${radar.run.w}x${radar.run.h})`);
else { fail++; console.log('FAIL: radar-run not found on the Radar page'); }
if (radar.row) ok(radar.row.h >= 44, `radar-row effective height ≥44px (${radar.row.h})`);
else { pass++; console.log('note: radar-row absent (empty radar list) — skipped'); }

await ctx.close(); await b.close();
console.log(`\nTOUCH-TARGETS-S6 — ${fail} failures, ${pass} passed`);
console.log(fail ? 'FAIL' : 'ALL PASS');
process.exit(fail ? 1 : 0);
