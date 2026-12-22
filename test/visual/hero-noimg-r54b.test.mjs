// R54 (7b) — an image-less hero reserves NO image space (live: Business hero "Nike ends lifetime deal
// with Kevin Durant" under a large blank area). MOCKED with fixtures that carry no images.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';
const BASE = (process.env.BASE || 'http://localhost:8137') + '/?debug=1';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const b = await chromium.launch();
for (const [w, h] of [[390, 844], [820, 1180], [1280, 900]]) {
  for (const imgs of [false, true]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: w < 1024, isMobile: w < 768 });
    await installRealFixtures(ctx, { distinctImages: imgs });
    const p = await ctx.newPage();
    await p.addInitScript(() => { window.__cls = 0; try { new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: 'layout-shift', buffered: true }); } catch {} });
    await p.goto(BASE, { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(2500);
    await p.evaluate(() => { window.__cls = 0; window.__nav('business'); }); await p.waitForTimeout(3000); // CLS of the Business page itself (Home's first load is measured by the sweep)
    const r = await p.evaluate(() => { const c = document.querySelector('.toh-card-lead'); if (!c) return null; const t = c.querySelector('.toh-title'); const cr = c.getBoundingClientRect(), tr = t.getBoundingClientRect();
      return { noimg: c.classList.contains('toh-card-noimg'), h: Math.round(cr.height), gapTop: Math.round(tr.top - cr.top), imgs: [...c.querySelectorAll('img')].filter(e => e.offsetParent !== null).length, cls: window.__cls }; });
    await ctx.close();
    if (!r) { ok(false, `[${w}] Business hero rendered`); continue; }
    if (!imgs) {
      ok(r.noimg, `[${w}] fixture hero is image-less`);
      ok(r.gapTop <= 20, `[${w}] no blank area above the image-less hero's headline (gap ${r.gapTop} px, card ${r.h} px)`);
      ok(r.imgs === 0, `[${w}] image-less hero renders no image (${r.imgs})`);
      ok(r.cls <= 0.0001, `[${w}] Business CLS 0 (${r.cls.toFixed(4)})`);
    } else {
      ok(!r.noimg && r.h >= 190, `[${w}] an image hero keeps its cover size (${r.h} px) — unchanged`);
    }
  }
}
await b.close();
console.log(`\nHERO-NOIMG-R54B — ${fail} failure(s)`); console.log(fail ? 'FAIL' : 'ALL PASS'); process.exit(fail ? 1 : 0);
