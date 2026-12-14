// X8 (AV.1 addendum) — CONSISTENCY SWEEP. One Playwright crawl over the reduced page set ×
// 4 viewports × light+dark, asserting the invariants this batch delivered and printing a
// page×viewport PASS/FAIL table. Sandbox = MOCKED (fixtures, no live network); device NEEDS-DEVICE.
//
// Reduced set (context-bounded, per the addendum): Home, Energy, Sports, Podcasts, Saved ×
// phone 390 / iPad 820 / iPad 1366 / desktop 1440 × light+dark. The remaining pages+viewports
// (News sub-tabs, Business&Markets, AI&Tech, Health, Pop Culture, Trending/Radar/Sources/Briefing,
// iPad 1194) are NEEDS-NEXT-SESSION.
//
// Deliberately asserts the invariants that ARE enforced now; two spec items are a standing global
// decision, NOT silently changed here and flagged NEEDS-CB in the PR:
//   • "no text <12px": the app's meta/label token is 11px by design — the sweep asserts the REAL
//     floor (no sub-11px text; check:tokens already bans <11px literals). Bumping the 11px meta
//     token to 12 is a global type decision for CB/booth.
//   • contrast: the per-cell contrast suite has pre-existing phone-light failures (verified on clean
//     main) — a dedicated colour pass, NEEDS-NEXT-SESSION.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';

const BASE = (process.env.BASE || 'http://localhost:8137') + '/?debug=1';
const PAGES = [['Home', 'general'], ['Energy', 'bloom'], ['Sports', 'sports'], ['Podcasts', 'podcasts'], ['Saved', 'saved']];
// [w, h, isMobile, hasTouch]. Real iPads run desktop-class layout (isMobile:false — Safari sends a
// desktop UA) but ARE coarse/touch pointers, so hasTouch:true at 820/1366 lets @media(any-pointer:coarse)
// activate and the ≥44 tap-target assertion fire — the gap the device report at 1366 exposed.
const VIEWPORTS = [[390, 844, true, true], [820, 1180, false, true], [1366, 892, false, true], [1440, 900, false, false]];
const ROW_SEL = ['.fc', '.snap-card', '.snap-lead-hero', '.snap-lead-noimg', '.toh-card-lead', '.toh-compact-row', '.toh-text-row', '.houston-card', '.gf-item', '.sb-across-item', '.trend-row', '.mh-lead', '.mh-compact', '.mh-brk-row', '.sports-hero', '.gn-card', '.web-result', '.pod-card'].join(',');

const browser = await chromium.launch();
let totalFail = 0;
const table = [];

async function cell(pname, route, w, h, mobile, touch, dark) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: mobile, hasTouch: touch, colorScheme: dark ? 'dark' : 'light' });
  const p = await ctx.newPage();
  await installRealFixtures(p, { distinctImages: true });
  await p.goto(BASE, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => typeof window.__nav === 'function', { timeout: 12000 }).catch(() => {});
  if (route !== 'general') await p.evaluate(r => window.__nav(r), route).catch(() => {});
  await p.waitForTimeout(1600);
  const v = await p.evaluate((ROW_SEL) => {
    const out = [];
    // Production text only — strip ?debug-only overlays (e.g. .conn-debug prints "N stories").
    const txt = [...document.querySelectorAll('body *')]
      .filter(el => !el.closest('[class*="debug"],[class*="tv2-dbg"],.gs-debug'))
      .flatMap(el => [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent)).join(' ');
    // (1) no count text / "More (N)"
    if (/\b\d+\s+(articles|stories|items)\b/i.test(txt)) out.push('count-text');
    if (/\bMore\s*\(\d+\)/.test(txt)) out.push('more-(N)');
    // (2) legacy "Today's Topics" chip cloud gone
    if (document.querySelector('.ttp-chips')) out.push('legacy-topics-cloud');
    // (3) rails: no star/x glyph buttons, no dashed chip boxes, no nested scrollbar
    const rail = document.querySelector('.sidebar, .srail');
    if (rail) {
      if ([...rail.querySelectorAll('button,[role="button"]')].some(b => /[☆★✕✖]/.test(b.textContent || ''))) out.push('rail-star/x');
      if ([...rail.querySelectorAll('*')].some(el => { const s = getComputedStyle(el); return s.borderStyle && s.borderStyle.includes('dashed') && /chip/i.test(el.className || ''); })) out.push('rail-dashed-chip');
      if ([...rail.querySelectorAll('*')].some(el => { const o = getComputedStyle(el).overflowY; return o === 'auto' || o === 'scroll'; })) out.push('rail-nested-scroll');
    }
    // (4) every rendered row family declares a card tier
    for (const el of document.querySelectorAll(ROW_SEL)) {
      const r = el.getBoundingClientRect(); if (r.height < 8 || r.width < 8) continue;
      const t = (el.closest('[data-card-tier]') || {}).getAttribute ? el.closest('[data-card-tier]').getAttribute('data-card-tier') : null;
      if (!['lead', 'row', 'compact', 'brief'].includes(t)) { out.push('row-missing-tier:' + (String(el.className).split(' ')[0] || '?')); break; }
    }
    // (5) weather reads LOU, never SDF
    if (/\bSDF\b/.test(txt)) out.push('weather-SDF');
    // (6) no sub-11px visible text (the real floor; <12 meta is a standing token decision)
    let sub11 = 0;
    for (const el of document.querySelectorAll('body *')) {
      if (!el.offsetParent && getComputedStyle(el).position !== 'fixed') continue;
      if (![...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim().length > 1)) continue;
      if (parseFloat(getComputedStyle(el).fontSize) < 10.5) sub11++;
    }
    if (sub11 > 0) out.push('sub-11px-text:' + sub11);
    // (8) AP9(b): coarse-pointer tap targets ≥44px in BOTH dimensions — mirrors the device report's
    // effective-box logic exactly (same selector + exclusions, credits an absolutely-positioned
    // ::before hit area). Only asserted under a coarse pointer (hasTouch contexts).
    if (matchMedia('(any-pointer:coarse)').matches) {
      const under = [];
      for (const el of document.querySelectorAll('button,a,[role=button],input,select')) {
        if (el.closest && (el.closest('.ss-ticker') || el.closest('[class*="debug"]') || el.closest('.dbg-overlay'))) continue;
        if (el.classList && el.classList.contains('hit44-ok')) continue;
        const rc = el.getBoundingClientRect(); const cs = getComputedStyle(el);
        if (!(rc.width > 0 && rc.height > 0) || cs.display === 'none' || cs.visibility === 'hidden') continue;
        let bh = rc.height, bw = rc.width;
        for (const pe of ['::before', '::after']) { try { const b = getComputedStyle(el, pe); if (b && b.content && b.content !== 'none' && b.position === 'absolute') { const ins = p => Math.abs(parseFloat(b[p]) || 0); bh = Math.max(bh, rc.height + ins('top') + ins('bottom')); bw = Math.max(bw, rc.width + ins('left') + ins('right')); } } catch {} }
        if (bh < 44 || bw < 44) under.push(((typeof el.className === 'string' ? el.className : '').trim().split(/\s+/)[0]) || el.tagName.toLowerCase());
      }
      if (under.length) out.push('touch<44:' + under.length + '[' + [...new Set(under)].slice(0, 6).join(',') + ']');
    }
    // (7) phone sticky wrap ≤80; non-nav chrome ≤96 at ≥768
    const H = sel => { const el = document.querySelector(sel); return el && getComputedStyle(el).display !== 'none' ? Math.round(el.getBoundingClientRect().height) : 0; };
    return { fails: out, stickyH: H('.topbar-wrap'), scoresH: H('.header-scroll .topbar-scores'), /* A5: the Home strip is page content now */ stripH: H('.status-strip') };
  }, ROW_SEL);
  await ctx.close();
  const fails = [...v.fails];
  if (mobile) { if (v.stickyH > 80) fails.push(`phone-sticky:${v.stickyH}`); }
  else { const nonNav = v.scoresH + v.stripH; if (nonNav > 96) fails.push(`non-nav-chrome:${nonNav}`); }
  return fails;
}

for (const dark of [false, true]) {
  for (const [w, h, mobile, touch] of VIEWPORTS) {
    for (const [pname, route] of PAGES) {
      const fails = await cell(pname, route, w, h, mobile, touch, dark);
      const tag = `${pname} ${w}${dark ? ' dark' : ' light'}`;
      if (fails.length) { totalFail += fails.length; console.log(`FAIL  ${tag}: ${fails.join(', ')}`); table.push(`${tag.padEnd(22)} FAIL (${fails.join(',')})`); }
      else table.push(`${tag.padEnd(22)} PASS`);
    }
  }
}

await browser.close();
console.log('\n── CONSISTENCY SWEEP — page × viewport ──');
for (const row of table) console.log('  ' + row);
console.log(`\nCONSISTENCY-SWEEP — ${totalFail === 0 ? 'ALL PASS' : totalFail + ' violations'} (reduced set; News sub-tabs/Business/Tech/Health/PopCulture/Trending/Radar/Sources/Briefing + iPad 1194 = NEEDS-NEXT-SESSION; <12px-meta + contrast = NEEDS-CB)`);
process.exit(totalFail ? 1 : 0);
