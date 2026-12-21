// R45 (browser) — on every page, trendingRendered.rows.length === DOM rows; "+N more" only past 5 rows
// and only on phone; ≤10 rows anywhere. Reports how many of the 10 slots are real on the fixtures.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';
const BASE = (process.env.BASE || 'http://localhost:8137') + '/?debug=1';
let fail = 0;
const ok = (c, m) => { if (c) console.log('PASS', m); else { fail++; console.log('FAIL', m); } };
const browser = await chromium.launch();
const slots = {};
for (const w of [390, 1280]) {
  for (const route of ['general', 'business', 'bloom', 'tech', 'sports', 'health', 'popculture']) {
    const ctx = await browser.newContext({ viewport: { width: w, height: 900 }, hasTouch: w < 768, isMobile: w < 768 });
    await installRealFixtures(ctx, { distinctImages: true });
    const p = await ctx.newPage();
    await p.goto(BASE, { waitUntil: 'domcontentloaded' });
    if (route !== 'general') await p.evaluate((r) => window.__nav && window.__nav(r), route).catch(() => {});
    await p.waitForTimeout(3500);
    const r = await p.evaluate(() => {
      const strip = document.querySelector('.tv2-strip');
      const rows = strip ? strip.querySelectorAll('.tv2-strip-rows > .tv2-row').length : 0;
      const visible = strip ? [...strip.querySelectorAll('.tv2-strip-rows > .tv2-row')].filter(e => e.offsetParent !== null).length : 0;
      const more = strip ? strip.querySelector('.tv2-more') : null;
      const tr = window.__dbg && window.__dbg.trendingRendered;
      return { rows, visible, more: !!(more && more.offsetParent !== null), rendered: tr && tr.variant === 'strip' && Array.isArray(tr.rows) ? tr.rows.length : null, sports: document.querySelectorAll('.trend-ent').length };
    });
    await ctx.close();
    if (w === 1280) slots[route] = r.rows;
    if (route === 'sports' && r.rendered === null) { ok(true, `[${w} sports] uses the entity strip (R38 publishes separately)`); continue; }
    ok(r.rendered === null ? r.rows === 0 : r.rows === r.rendered, `[${w} ${route}] trendingRendered ${r.rendered} === DOM rows ${r.rows}`);
    ok(r.rows <= 10, `[${w} ${route}] ≤ 10 rows (${r.rows})`);
    ok(w < 768 ? (r.rows > 5 ? r.more && r.visible === 5 : !r.more && r.visible === r.rows) : (!r.more && r.visible === r.rows), `[${w} ${route}] phone shows 5 + "+N more" only past 5; wider shows all (visible ${r.visible}, more ${r.more})`);
  }
}
console.log('real slots of 10 on live-like fixtures (1280):', JSON.stringify(slots));
console.log(`\nTRENDING-DOM-R45 — ${fail} failure(s)`);
console.log(fail ? 'FAIL' : 'ALL PASS');
await browser.close();
process.exit(fail ? 1 : 0);
