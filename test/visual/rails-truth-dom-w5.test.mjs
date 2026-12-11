// W5 (AV): AcrossOutlets ("Across MyNewsHub") is retired on category pages — Connections is the only
// cross-category surface. Verifies no "Across MyNewsHub" chrome renders on Energy or a category page.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';

const BASE = (process.env.BASE || 'http://localhost:8137') + '/?debug=1';
const browser = await chromium.launch();
let fail = 0;
const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };

async function check(route) {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 }, deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  await installRealFixtures(p, { distinctImages: true });
  await p.goto(BASE, { waitUntil: 'domcontentloaded' });
  if (route !== 'general') await p.evaluate(r => window.__nav && window.__nav(r), route).catch(() => {});
  await p.waitForTimeout(1600);
  const r = await p.evaluate(() => {
    const across = document.querySelectorAll('.across-outlets, .sb-across, [class*="across"]').length;
    const txt = (document.body.innerText || '');
    return { across, hasAcrossText: /across mynewshub/i.test(txt) };
  });
  await ctx.close();
  ok(r.across === 0, `[${route}] no AcrossOutlets/sb-across element (${r.across})`);
  ok(!r.hasAcrossText, `[${route}] no "Across MyNewsHub" text`);
}

await check('bloom');   // Energy — the page CB saw it on
await check('tech');
await check('general'); // Home

console.log(`\nRAILS-TRUTH-DOM-W5 — ${fail ? fail + ' FAIL' : 'ALL PASS'}`);
await browser.close();
process.exit(fail ? 1 : 0);
