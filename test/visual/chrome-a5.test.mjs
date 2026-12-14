// AV.2 A5 (D8) — ONE chrome order on every page, in the real render: ticker → sticky nav → (Home and
// Sports only) the scores strip as the first row of the page, at the SAME offset on both; no strip on
// Energy. Score cards: a status chip or start time on every card, equal widths ≥176px, no text within
// 4px of a card edge. Theme toggle: absent from the nav, present in the Account menu. headerHeight
// (the device report's metric: chrome above .hub-main) ≤124 at 1366 / 820 / 390. Phone header at 390
// and 375: no icon clipped, no sub-label spilling under the logo. The ticker never leaves a dead gap
// before "+N". MOCKED fixtures (12-game score strip).
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';

const BASE = (process.env.BASE || 'http://localhost:8137') + '/?debug=1';
const b = await chromium.launch();
let fail = 0; const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };

async function page(w, h, route) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: w <= 640, hasTouch: w <= 1366 });
  const p = await ctx.newPage();
  await installRealFixtures(p, {});
  await p.goto(BASE, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => typeof window.__nav === 'function', { timeout: 12000 }).catch(() => {});
  if (route !== 'general') await p.evaluate(r => window.__nav(r), route).catch(() => {});
  await p.waitForTimeout(3200);
  const r = await p.evaluate(() => {
    const vis = e => !!e && e.getBoundingClientRect().height > 0;
    const main = document.querySelector('.hub-main');
    const navs = [...document.querySelectorAll('.topbar-wrap')].filter(vis);
    const navBottom = navs.length ? Math.round(navs[0].getBoundingClientRect().bottom + scrollY) : null;
    const strip = [...document.querySelectorAll('.home-scores-band, .sports-score-strip')].find(vis);
    const tiles = strip ? [...strip.querySelectorAll('.score-tile')].filter(vis) : [];
    const edge = tiles.map(t => { const tr = t.getBoundingClientRect(); let m = 99; for (const s of t.querySelectorAll('.score-tile-team, .score-tile-score, .score-tile-when, .score-tile-lg')) { if (!vis(s) || !(s.textContent || '').trim()) continue; const sr = s.getBoundingClientRect(); m = Math.min(m, sr.left - tr.left, tr.right - sr.right); } return Math.round(m); });
    const inHeader = !!document.querySelector('.header-scroll .topbar-scores, .header-scroll .home-scores');
    const themeInNav = [...document.querySelectorAll('.nav-bar button, .mobile-header button')].some(x => /theme/i.test((x.title || '') + (x.getAttribute('aria-label') || '')));
    const mh = document.querySelector('.mobile-header');
    const icons = mh && vis(mh) ? [...mh.querySelectorAll('.mobile-actions > *')].filter(vis).map(e => Math.round(e.getBoundingClientRect().right)) : [];
    const sub = document.querySelector('.mobile-logo-sub');
    const subSpill = !!(mh && vis(mh) && sub && vis(sub) && sub.getBoundingClientRect().bottom > mh.getBoundingClientRect().bottom + 0.5);
    const tk = document.querySelector('.ss-ticker'); const more = [...document.querySelectorAll('.ss-tk-more')].find(vis);
    const tkItems = tk ? [...tk.querySelectorAll('.ss-tk')].filter(e => vis(e) && !e.classList.contains('ss-tk-clipped')) : [];
    const tkGap = (tk && more && tkItems.length) ? Math.round(tk.getBoundingClientRect().right - tkItems[tkItems.length - 1].getBoundingClientRect().right) : null;
    return {
      headerHeight: main ? Math.round(main.getBoundingClientRect().top + scrollY) : null,
      stripTop: strip ? Math.round(strip.getBoundingClientRect().top + scrollY) : null, navBottom, inHeader,
      tiles: tiles.length, statusOk: tiles.every(t => ((t.querySelector('.score-tile-when') || {}).textContent || '').trim().length > 0),
      widths: tiles.map(t => Math.round(t.getBoundingClientRect().width)), edgeMin: edge.length ? Math.min(...edge) : null,
      themeInNav, icons, vw: innerWidth, subSpill, tkGap,
    };
  });
  return { p, ctx, r };
}

for (const [w, h] of [[1366, 892], [820, 1180], [390, 844]]) {
  const home = await page(w, h, 'general');
  const sports = await page(w, h, 'sports');
  const energy = await page(w, h, 'bloom');
  const H = home.r, S = sports.r, E = energy.r;
  console.log(`   ${w}: home ${JSON.stringify(H)}\n   ${w}: sports ${JSON.stringify(S)}\n   ${w}: energy headerHeight ${E.headerHeight} strip ${E.stripTop}`);
  ok(!H.inHeader, `${w}: the Home scores strip is not in the header chrome`);
  ok(H.stripTop != null && S.stripTop != null && Math.abs(H.stripTop - S.stripTop) <= 4, `${w}: scores strip at the same offset on Home (${H.stripTop}) and Sports (${S.stripTop})`);
  ok(H.stripTop != null && H.navBottom != null && H.stripTop >= H.navBottom - 1 && H.stripTop - H.navBottom <= 24, `${w}: Home strip is the first row under the nav (nav ${H.navBottom} → strip ${H.stripTop})`);
  ok(E.stripTop == null, `${w}: Energy has no scores strip`);
  for (const [lbl, R] of [['Home', H], ['Sports', S]]) {
    if (!R.tiles) { ok(false, `${w} ${lbl}: score cards render`); continue; }
    ok(R.statusOk, `${w} ${lbl}: every card has a status chip or start time (${R.tiles} cards)`);
    ok(Math.min(...R.widths) >= 176 && Math.max(...R.widths) - Math.min(...R.widths) <= 2, `${w} ${lbl}: equal card widths ≥176px (${Math.min(...R.widths)}–${Math.max(...R.widths)})`);
    ok(R.edgeMin >= 4, `${w} ${lbl}: no text within 4px of a card edge (min ${R.edgeMin}px)`);
  }
  for (const [lbl, R] of [['Home', H], ['Sports', S], ['Energy', E]]) ok(R.headerHeight <= 124, `${w} ${lbl}: headerHeight ≤124 (${R.headerHeight})`);
  ok(!H.themeInNav, `${w}: theme toggle is not in the nav`);
  if (H.tkGap != null) ok(H.tkGap < 100, `${w}: no dead ticker gap before "+N" (${H.tkGap}px)`);
  if (w === 1366) {
    // Account menu carries the theme toggle.
    const opened = await home.p.evaluate(() => { const u = [...document.querySelectorAll('.nav-bar button')].find(x => /Account|Sign in/i.test(x.title || '')); if (u) { u.click(); return true; } return false; });
    await home.p.waitForTimeout(300);
    ok(opened && await home.p.evaluate(() => !!document.querySelector('.auth-theme-btn')), '1366: theme toggle is in the Account menu');
  }
  for (const x of [home, sports, energy]) await x.ctx.close();
}
for (const w of [390, 375]) {
  const { ctx, r } = await page(w, 812, 'general');
  ok(r.icons.length > 0 && r.icons.every(x => x <= r.vw), `${w}: phone header icons all inside the viewport (rightmost ${Math.max(...r.icons)} ≤ ${r.vw})`);
  ok(!r.subSpill, `${w}: no header sub-label spilling under the logo`);
  await ctx.close();
}
await b.close();
console.log(fail ? `\nCHROME-A5: ${fail} FAIL` : '\nCHROME-A5: ALL PASS');
process.exit(fail ? 1 : 0);
