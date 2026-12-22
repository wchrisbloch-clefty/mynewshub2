// R65 — Houston Local ON for phone, text only, directly under Top Stories / Top Headlines (it used to sit
// after Latest + "Load more" at the very bottom of Home). iPad/desktop unchanged. MOCKED (fixtures).
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';
const BASE = (process.env.BASE || 'http://localhost:8137') + '/?debug=1';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const b = await chromium.launch();
async function probe(w, h, houston = true) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: w < 1024, isMobile: w < 768 });
  await installRealFixtures(ctx, { distinctImages: true, houston });
  await ctx.route(/img\.example\.com/, r => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="270"><rect width="480" height="270" fill="#456"/></svg>' }));
  const p = await ctx.newPage();
  await p.addInitScript(() => { window.__cls = 0; try { new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: 'layout-shift', buffered: true }); } catch {} });
  await p.goto(BASE, { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(5000);
  const r = await p.evaluate(() => {
    const root = document.querySelector('[data-houston-local="1"]');
    const top = (sel) => { const e = document.querySelector(sel); return e ? Math.round(e.getBoundingClientRect().top + scrollY) : null; };
    if (!root) return { present: false };
    let imgs = 0, bg = 0, boxes = 0, small = 0, maxLeft = 0;
    for (const el of root.querySelectorAll('*')) { if (el.tagName === 'IMG') imgs++; const cs = getComputedStyle(el); if (cs.backgroundImage && cs.backgroundImage !== 'none') bg++; if (typeof el.className === 'string' && /houston-img|source-img|img-ph/.test(el.className)) boxes++; }
    for (const btn of root.querySelectorAll('button')) { const q = btn.getBoundingClientRect(); if (q.width && (q.height < 44 || q.width < 44)) small++; }
    for (const t of root.querySelectorAll('.houston-card-title')) maxLeft = Math.max(maxLeft, Math.round(t.getBoundingClientRect().left));
    return { present: true, label: (root.querySelector('.section-label') || {}).textContent, rows: root.querySelectorAll('.houston-card').length, imgs, bg, boxes, small, maxLeft,
      listen: !!root.querySelector('.listen-btn[data-listen="module:houston"]'), y: top('[data-houston-local="1"]'), yTop: top('.toh, [class*="toh-strip"], .toh-grid'), yLatest: top('.snap-feed, .feed-time-group, .feed-rank-eyebrow'), cls: window.__cls };
  });
  await ctx.close(); return r;
}
for (const [w, h] of [[390, 844], [430, 932]]) {
  const r = await probe(w, h);
  console.log(`  [${w}]`, JSON.stringify(r));
  ok(r.present && r.rows >= 1 && r.label === 'Houston Local', `[${w}] Houston Local renders on phone Home (${r.rows} rows)`);
  ok(r.y > r.yTop && (r.yLatest == null || r.y < r.yLatest), `[${w}] placed under Top Stories and above Latest (y ${r.y}; top stories ${r.yTop}; latest ${r.yLatest})`);
  ok(r.imgs + r.bg + r.boxes === 0, `[${w}] 0 images, 0 background images, 0 image boxes (${r.imgs}/${r.bg}/${r.boxes})`);
  ok(r.maxLeft <= 20, `[${w}] text at the page gutter (${r.maxLeft} px)`);
  ok(r.small === 0, `[${w}] controlsUnder44 = 0 in the module (${r.small})`);
  ok(r.listen, `[${w}] Listen on Houston Local`);
  ok(r.cls <= 0.0001, `[${w}] CLS 0 (${r.cls.toFixed(4)})`);
}
const ipad = await probe(820, 1180);
console.log('  [820]', JSON.stringify(ipad));
ok(ipad.present && ipad.label === 'Local news' && (ipad.yLatest == null || ipad.y > ipad.yLatest), `[820] iPad unchanged: "Local news" after Latest (y ${ipad.y} > ${ipad.yLatest})`);
const none = await probe(390, 844, false);
ok(!none.present, '[390] with no Houston items the module hides');
await b.close();
console.log(`\nHOUSTON-LOCAL-PHONE-R65 — ${fail} failure(s)`); console.log(fail ? 'FAIL' : 'ALL PASS'); process.exit(fail ? 1 : 0);
