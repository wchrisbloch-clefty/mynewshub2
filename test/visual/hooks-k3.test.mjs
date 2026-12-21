// K3 — real-data check hooks. The debug report carries, at the top level, every field the booth needs
// to verify live data without screenshots: rails, rivalDelta (C1), contentMs, imageRejects, headerHeight
// and heroFamilies (distinct outlet families of the hero) — on a feed page and on Sports. MOCKED.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';
const BASE = (process.env.BASE || 'http://localhost:8137') + '/?debug=1';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1366, height: 900 } }); await installRealFixtures(ctx);
const p = await ctx.newPage(); await p.goto(BASE, { waitUntil: 'domcontentloaded' });
await p.waitForFunction(() => typeof window.__nav === 'function', { timeout: 12000 }).catch(() => {});
for (const page of ['general', 'bloom', 'sports']) {
  await p.evaluate(pg => window.__nav(pg), page); await p.waitForTimeout(4000);
  const r = await p.evaluate(() => (typeof window.__buildDeviceReport === 'function') ? window.__buildDeviceReport() : null);
  ok(!!r, `[${page}] report built`);
  if (!r) continue;
  console.log(`  [${page}] reportPage=${r.reportPage} heroFamilies=${r.heroFamilies} contentMs=${r.contentMs} headerHeight=${r.headerHeight} rails=${!!r.rails} imageRejects=${Array.isArray(r.imageRejects) ? r.imageRejects.length : r.imageRejects} rivalDelta=${r.rivalDelta ? 'yes' : r.rivalDelta}`);
  ok(r.reportPage === page, `[${page}] report is for this page`);
  for (const k of ['rails', 'imageRejects', 'headerHeight', 'heroFamilies', 'contentMs']) ok(r[k] !== undefined && r[k] !== null, `[${page}] ${k} present`);
  ok('rivalDelta' in r && (page === 'bloom' ? true : r.rivalDelta !== undefined), `[${page}] rivalDelta field present (${page === 'bloom' ? 'no reference feed → null' : 'reference page'})`);
  ok(r.k3Hooks && typeof r.k3Hooks === 'object', `[${page}] k3Hooks presence summary`);
  if (r.hero) ok(Number.isFinite(r.heroFamilies) && r.heroFamilies === r.hero.outlets, `[${page}] heroFamilies = the hero's outlet families (${r.heroFamilies})`);
}
await b.close();
console.log(fail ? `\n${fail} FAILED` : '\nALL PASS'); process.exit(fail ? 1 : 0);
