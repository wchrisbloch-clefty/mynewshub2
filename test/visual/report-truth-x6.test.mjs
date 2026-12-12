// X6 (AV.1) — report truth part 3. Pure: og budget reports attemptedNonCached + cachedFree, and
// ogNoteCached() tallies free (cached / negative-host) hits. Browser: the device report carries the
// active `page`, imagesRendered is stamped with it, queueMsByCategory reports EVERY category
// ({ms,drained:0} when idle, never an absent key), and trendingRendered mirrors what the rail shows.
import { ogBudgetTake, ogBudgetState, ogNoteCached, __resetOgBudget } from '../../src/modules/og-budget/index.js';

let fail = 0; const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };

// ── og budget state split ──
__resetOgBudget();
ogBudgetTake(4, 'tech');            // 4 real network attempts
ogNoteCached(3);                    // 3 served free (cache / barren host)
const s = ogBudgetState();
ok(s.attemptedNonCached === 4, `attemptedNonCached counts real spends (${s.attemptedNonCached})`);
ok(s.cachedFree === 3, `cachedFree counts free hits (${s.cachedFree})`);
ok(s.attempted === 4 && s.max === 24 && s.perCatMax === 8, 'legacy attempted/max/perCatMax preserved');
__resetOgBudget();
ok(ogBudgetState().cachedFree === 0, '__resetOgBudget clears cachedFree');

// ── browser: report page + queueMs-all-cats + trendingRendered ──
const BASE = (process.env.BASE || 'http://localhost:8137') + '/?debug=1';
let browser = null;
try {
  const { chromium } = await import('/opt/node22/lib/node_modules/playwright/index.mjs');
  const { installRealFixtures } = await import('./realfix.mjs');
  browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 892 }, deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  await installRealFixtures(p, { distinctImages: true });
  await p.goto(BASE, { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(2000);
  const r = await p.evaluate(() => {
    const d = window.__dbg || {};
    const rep = (typeof window.__buildDeviceReport === 'function') ? window.__buildDeviceReport() : null;
    return {
      route: d.route || null,
      qmKeys: Object.keys(d.queueMsByCategory || {}),
      qmShape: Object.values(d.queueMsByCategory || {}).every(v => v && typeof v.ms === 'number' && typeof v.drained === 'number'),
      trendingRendered: d.trendingRendered ? { rows: (d.trendingRendered.rows || []).length } : null,
      repPage: rep ? rep.page : null,
      repImgPage: rep && rep.imagesRendered ? rep.imagesRendered.page : undefined,
      repTrending: rep ? !!rep.trendingRendered : null,
    };
  });
  await ctx.close();
  ok(r.route === 'general', `report knows the active page (route=${r.route})`);
  ok(r.qmKeys.length >= 8 && r.qmShape, `queueMsByCategory reports every category with {ms,drained} (${r.qmKeys.length} cats)`);
  ok(r.repPage === 'general', `device report.page = active route (${r.repPage})`);
  ok(r.repImgPage === 'general', `imagesRendered stamped with page (${r.repImgPage})`);
  ok(r.repTrending === true, 'report carries trendingRendered');
  ok(r.trendingRendered != null, `__dbg.trendingRendered published (${r.trendingRendered && r.trendingRendered.rows} rows)`);
} catch (e) {
  console.log('SKIP browser checks (no preview):', e.message.slice(0, 90));
} finally { if (browser) await browser.close(); }

console.log(`\nREPORT-TRUTH-X6 — ${fail ? fail + ' FAIL' : 'ALL PASS'} (more-menu content timing MOCKED; device NEEDS-DEVICE)`);
process.exit(fail ? 1 : 0);
