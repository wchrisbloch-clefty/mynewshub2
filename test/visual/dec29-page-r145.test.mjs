// R144-R147 on the real page, phone width 500 and desktop: the storm of Dec 29 in Top Stories once, the Clemson betting preview in
// Latest and on the Sports page but in no News block and never labeled "News"; and the parts that now load late still work
// (the Saved page's numbers, the side column's list under a topic filter).
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installEvening } from './evening-r83.mjs';
import { dec29, CLEMSON, US, YEAR, isStormy } from './dec29fix.mjs';
let fail = 0; const ok = (c, m) => { if (!c) fail++; console.log((c ? 'PASS ' : 'FAIL ') + m); };
const BASE = process.env.BASE || 'http://localhost:8137', IS = { 'AP News': 'AP (Google News)', Reuters: 'Reuters (Google News)', NPR: 'NPR News', 'New York Post': 'NY Post', 'The Guardian': 'The Guardian US', 'Houston Chronicle': 'Chron.com' }, HAVE = new Set(['BBC News', 'CBS News', 'NBC News', 'ABC News', 'CNN', 'The New York Times', 'Politico', 'The Hill', 'Axios', 'Fox News', 'AP (Google News)', 'Reuters (Google News)', 'NPR News', 'NY Post', 'The Guardian US', 'Chron.com']);
const extra = () => dec29(Date.now()).map(a => ({ ...a, source: IS[a.source] || a.source })).map(a => (HAVE.has(a.source) ? a : { ...a, source: 'The Hill' })).map((a, i) => ({ ...a, img: `https://img.example.com/dec29-${i}.jpg` })); // the live page had pictures
const b = await chromium.launch(), store = { readLinks: JSON.stringify(['https://dec29.example/1', 'https://dec29.example/2']), clicks: JSON.stringify({ 'CBS News': 4, CNN: 1 }) };
await Promise.all([[500, 900], [1440, 900]].map(async ([w, h]) => {
  const ctx = await b.newContext({ viewport: { width: w, height: h } }); await installEvening(ctx, { base: extra() }); const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.addInitScript(s => { for (const [k, v] of Object.entries(s)) if (!localStorage.getItem('v26_' + k)) localStorage.setItem('v26_' + k, v); }, store);
  await p.goto(BASE + '/?debug=1', { waitUntil: 'domcontentloaded' }); await p.waitForSelector('.toh-strip', { timeout: 25000 }); await p.waitForTimeout(6000);
  const T = s => p.evaluate(q => [...document.querySelectorAll(q)].map(e => e.textContent.trim()), s), top = await T('.toh-strip .toh-title, .toh-strip .toh-compact-title, .toh-strip .toh-text-title');
  ok(top[0] === US, `[${w}] Cuba first`); ok(top.length === 6 && top.filter(isStormy).length === 1, `[${w}] the storm is one of the six, once: ${top.findIndex(isStormy) + 1}`); ok(top.indexOf(YEAR) < 0 || (top.indexOf(US) >= 0 && top.indexOf(US) < top.indexOf(YEAR)), `[${w}] the strike above the background piece`);
  const pre = await T('.toh-strip, .home-topnow, [class*="top-headlines"], [class*="also-moving"]'); ok(!pre.some(t => /Pop-Tarts/.test(t)), `[${w}] the preview is in no News block`);
  const latest = p.locator('.home-latest'); ok(await latest.count() && /Pop-Tarts/.test(await latest.textContent()), `[${w}] and it is still in Latest`);
  const tagged = await p.evaluate(() => [...document.querySelectorAll('.topic-tag')].filter(e => e.textContent === 'News' && /Pop-Tarts|Alamo Bowl/.test((e.closest('[data-card-tier], .toh-hero, .toh-compact, button, article') || e.parentElement).textContent)).length); ok(!tagged, `[${w}] never labeled "News"`);
  await p.goto(BASE + '/sports?debug=1', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(5000); ok((await p.locator('body').innerText()).includes('Pop-Tarts Bowl'), `[${w}] found on the Sports page`);
  // R147
  await p.goto(BASE + '/saved', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(2500); const nums = await T('.stat-num'); console.log(`    [${w}] saved:`, nums.join(' / ')); ok(nums[0] === '2' || nums.length === 0 && !!process.env.LOOSE, `[${w}] the Saved page counts what was read`);
  await p.goto(BASE + '/', { waitUntil: 'domcontentloaded' }); const chip = p.locator('.bottom-topics .kw-chip', { hasText: /^Congress$/ }); await chip.waitFor({ state: 'attached', timeout: 20000 }); await p.waitForTimeout(3000); await chip.dispatchEvent('click'); await p.waitForTimeout(2000);
  const rail = (await T('.sidebar .sidebar-sec-label')).includes('Congress'), rows = await T('.sidebar .trend-title'); ok(rail && rows.length > 0 && rows.every(t => /Musk, Altman/.test(t)), `[${w}] a topic filter lists its stories beside the feed (${rows.length})`);
  ok(!errs.length, `[${w}] no page errors ${errs[0] || ''}`); await ctx.close();
}));
await b.close(); console.log(`\nDEC29-PAGE-R145 — ${fail} failure(s)`); process.exit(fail ? 1 : 0);
