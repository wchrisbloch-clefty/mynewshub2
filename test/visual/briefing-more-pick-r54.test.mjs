// R54 (5) — regression guard: on the Briefing page, More → Trending pick stays < 150 ms (live once 466 ms,
// later 99 ms; not reproducible). Measured by the app's own markInteraction('more.pick'). MOCKED.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';
const BASE = (process.env.BASE || 'http://localhost:8137') + '/?debug=1';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1194, height: 834 }, hasTouch: true });
await installRealFixtures(ctx, { distinctImages: true }); const p = await ctx.newPage();
await p.goto(BASE, { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(2500);
await p.evaluate(() => window.__nav('briefing')); await p.waitForTimeout(2500);
await p.click('.nav-more-btn'); await p.waitForSelector('#nav-more-menu:not([hidden])', { timeout: 5000 });
const item = p.locator('#nav-more-menu [role="menuitem"]', { hasText: /Trending/ }).first();
ok(await item.count() === 1, 'More menu offers Trending on Briefing');
await item.click(); await p.waitForTimeout(800);
const ms = await p.evaluate(() => window.__dbg && window.__dbg.interaction && window.__dbg.interaction['more.pick']);
ok(typeof ms === 'number' && ms < 150, `Briefing More → Trending pick ${ms} ms < 150`);
await b.close(); console.log(`\nBRIEFING-MORE-PICK-R54 — ${fail} failure(s)`); console.log(fail ? 'FAIL' : 'ALL PASS'); process.exit(fail ? 1 : 0);
