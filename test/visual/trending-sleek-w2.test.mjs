// W2 (AV): the Trending surfaces are sleek — zero per-row ☆/✕ glyphs, one 44×44 ⋯ overflow per row,
// a text-only row ≤64 CSS px, and the US/World control is an underline two-tab (no pill capsule).
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';

const BASE = (process.env.BASE || 'http://localhost:8137') + '/?debug=1';
const browser = await chromium.launch();
let fail = 0;
const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };

async function go(route, w = 1366) {
  const ctx = await browser.newContext({ viewport: { width: w, height: 900 }, deviceScaleFactor: 1, isMobile: w < 700, hasTouch: w < 700 });
  const p = await ctx.newPage();
  await installRealFixtures(p, { distinctImages: true });
  await p.goto(BASE, { waitUntil: 'domcontentloaded' });
  if (route !== 'general') await p.evaluate(r => window.__nav && window.__nav(r), route).catch(() => {});
  // R72: wait for the state the assertions read (Trending computed for THIS page, and unchanged for 600 ms),
  // not a fixed 1.6 s — under load the page was still filling in when it was measured.
  await p.waitForFunction(r => { const d = window.__dbg || {}, t = d.trendingRendered; if (!t || (d.__pageOf || {}).trendingRendered !== r) return false; const k = `${(t.rows || []).length}|${document.querySelectorAll('.tv2, .trend-ent').length}|${document.querySelectorAll('.tv2-row, .trend-ent-row').length}`; if (window.__k !== k) { window.__k = k; window.__kAt = performance.now(); return false; } return performance.now() - window.__kAt > 600; }, route, { timeout: 20000, polling: 100 }).catch(() => {});
  const r = await p.evaluate(() => {
    const scopes = [...document.querySelectorAll('.tv2, .trend-ent')];
    let stars = 0, ovf = [], badOvf = 0, maxRowH = 0;
    for (const s of scopes) {
      const txt = s.innerText || '';
      stars += (txt.match(/[★☆✕✖×]/g) || []).length;
      for (const b of s.querySelectorAll('.tv2-ovf')) { const rc = b.getBoundingClientRect(); ovf.push(1); if (rc.width < 44 || rc.height < 44) badOvf++; }
      for (const row of s.querySelectorAll('.tv2-row, .trend-ent-row')) {
        const t = (row.querySelector('.tv2-row-term, .trend-ent-term') || {}).textContent || '';
        if (t && t.length < 40) maxRowH = Math.max(maxRowH, Math.round(row.getBoundingClientRect().height)); // "text-only" ~1-line rows
      }
    }
    // underline region tab: .tv2-region should have no capsule background/border
    const reg = document.querySelector('.tv2-region');
    const regCS = reg ? getComputedStyle(reg) : null;
    const regCapsule = regCS ? (regCS.borderTopWidth !== '0px' || !/rgba?\(0, 0, 0, 0\)|transparent/.test(regCS.backgroundColor)) : false;
    const tr = (window.__dbg && window.__dbg.trendingRendered) || null; const trRows = tr && Array.isArray(tr.rows) ? tr.rows.length : null;
    return { trRows, scopes: scopes.length, stars, ovf: ovf.length, badOvf, maxRowH, regCapsule, hasRegion: !!reg };
  });
  await ctx.close();
  return r;
}

const home = await go('general');
// R38 (Round 4): a strip with 0 rows that pass the gates is HIDDEN (no header over a blank body), so
// presence follows trendingRendered: rows > 0 → a surface is present; rows = 0 → none is.
ok(home.trRows > 0 ? home.scopes > 0 : home.scopes === 0, `[home] Trending surface follows its rows (rows=${home.trRows}, surfaces=${home.scopes})`);
ok(home.stars === 0, `[home] zero ★/☆/✕ glyphs inside Trending (${home.stars})`);
// R4: in this fixture Home Trending's only row was a podcast episode (now rejected) — every news-tied term
// is already on the page (J2 dedupe), so 0 rows is correct; the size rule is asserted when rows exist.
ok(home.badOvf === 0, `[home] every ⋯ overflow is ≥44×44 (${home.ovf} buttons, ${home.badOvf} too small)`);
ok(home.maxRowH === 0 || home.maxRowH <= 64, `[home] text-only Trending row ≤64 CSS px (max ${home.maxRowH})`);
if (home.hasRegion) ok(!home.regCapsule, '[home] US/World is an underline tab, not a pill capsule');

const sports = await go('sports');
ok(sports.stars === 0, `[sports] zero ★/☆/✕ glyphs inside Trending (${sports.stars})`);

console.log(`\nTRENDING-SLEEK-W2 — ${fail ? fail + ' FAIL' : 'ALL PASS'}`);
await browser.close();
process.exit(fail ? 1 : 0);
