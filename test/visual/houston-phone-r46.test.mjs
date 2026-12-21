// R46 — Houston surfaces on phone render ZERO images (no <img>, no CSS background-image, no reserved
// box); text rows are full width (title left edge <= 20 px); iPad/desktop image count unchanged.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';
const BASE = (process.env.BASE || 'http://localhost:8137') + '/?debug=1';
const EXPECT_1024 = process.env.EXPECT_1024; // image count at 1024 measured on main before the change
let fail = 0;
const ok = (c, m) => { if (c) console.log('PASS', m); else { fail++; console.log('FAIL', m); } };
const browser = await chromium.launch();
async function probe(w, h, route) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 768, isMobile: w < 768 });
  await installRealFixtures(ctx, { distinctImages: true, houston: true });
  await ctx.route(/img\.example\.com/, (r) => r.fulfill({ status: 200, contentType: 'image/gif', body: Buffer.from('R0lGODlhAQABAIAAAP///wAAACwAAAAAAQABAAACAkQBADs=', 'base64') }));
  const p = await ctx.newPage();
  await p.addInitScript(() => { window.__cls = 0; try { new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: 'layout-shift', buffered: true }); } catch {} });
  await p.goto(BASE, { waitUntil: 'domcontentloaded' });
  if (route) await p.evaluate((r) => window.__nav && window.__nav(r), route).catch(() => {});
  await p.waitForTimeout(5000);
  const clsBefore = await p.evaluate(() => window.__cls);
  const r = await p.evaluate(() => {
    const roots = [...document.querySelectorAll('.houston-row, .mh-houston')];
    let imgs = 0, bg = 0, rows = 0, maxLeft = 0, emptyBoxes = 0;
    for (const root of roots) {
      for (const el of root.querySelectorAll('*')) {
        if (el.tagName === 'IMG' || el.tagName === 'PICTURE' || el.tagName === 'svg' && el.closest('.source-img')) imgs++;
        const cs = getComputedStyle(el); if (cs.backgroundImage && cs.backgroundImage !== 'none') bg++;
        if (/houston-img|source-img|img-ph|thumb/.test(el.className && el.className.baseVal === undefined ? el.className : '')) emptyBoxes++;
      }
      for (const t of root.querySelectorAll('.houston-card-title, .mh-compact-title')) { rows++; maxLeft = Math.max(maxLeft, Math.round(t.getBoundingClientRect().left)); }
    }
    return { roots: roots.length, imgs, bg, rows, maxLeft, emptyBoxes };
  });
  await ctx.close();
  return { ...r, cls: clsBefore };
}
for (const route of [null, 'general']) {
  const m = await probe(390, 844, route);
  console.log('390', route || 'home', JSON.stringify(m));
  ok(m.roots >= 1 && m.rows >= 2, `[390 ${route || 'home'}] a Houston surface is rendered with rows (${m.roots} roots, ${m.rows} rows)`);
  ok(m.imgs + m.bg === 0, `[390 ${route || 'home'}] img + background-image under Houston = 0 (img ${m.imgs}, bg ${m.bg})`);
  ok(m.emptyBoxes === 0, `[390 ${route || 'home'}] no image placeholder boxes (${m.emptyBoxes})`);
  ok(m.maxLeft <= 20, `[390 ${route || 'home'}] title text left edge <= 20 px (${m.maxLeft})`);
  ok(m.cls <= 0.0001, `[390 ${route || 'home'}] CLS 0 (${m.cls.toFixed(4)})`);
}
const d = await probe(1024, 800, 'general');
console.log('1024', JSON.stringify(d));
ok(d.roots >= 1, `[1024] Houston surface present (${d.roots})`);
// Measured on main (e9f6243) with these fixtures: 1024 → img 0 + image boxes 2 (the 1×1 stub is
// rejected as too small, so SourceImage keeps its placeholder box); 390 → img 0 + 2 HIDDEN boxes,
// title left edge 28 px. Desktop must stay exactly as main.
const MAIN_1024 = { imgs: Number(EXPECT_1024 ?? 0), boxes: 2 };
ok(d.imgs === MAIN_1024.imgs && d.emptyBoxes === MAIN_1024.boxes, `[1024] image elements unchanged vs main (img ${d.imgs}/${MAIN_1024.imgs}, boxes ${d.emptyBoxes}/${MAIN_1024.boxes})`);
console.log(`\nHOUSTON-PHONE-R46 — ${fail} failure(s)`);
console.log(fail ? 'FAIL' : 'ALL PASS');
await browser.close();
process.exit(fail ? 1 : 0);
