// R83 + R84 + R88 on the real Home, with the Dec 23 evening (evening-r83.mjs): the hero, the omitted list, Trending's rows
// and the search chips, on a phone and an iPad.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installEvening } from './evening-r83.mjs';
let fail = 0; const ok = (c, m) => { if (!c) fail++; console.log((c ? 'PASS ' : 'FAIL ') + m); };
const BASE = process.env.BASE || 'http://localhost:8137'; const b = await chromium.launch();
for (const [w, h] of [[393, 852], [1194, 834]]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: w < 768, hasTouch: true }); await installEvening(ctx, {}); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto(BASE + '/?debug=1', { waitUntil: 'domcontentloaded' }); await p.waitForSelector('.toh-strip', { timeout: 25000 }); await p.waitForFunction(() => window.__dbg.searchChips && window.__dbg.searchChips.length > 3, null, { timeout: 20000 }).catch(() => {}); await p.waitForTimeout(2500);
  const r = await p.evaluate(() => { const R = window.__buildDeviceReport(); return { hero: R.hero, heroInfo: window.__dbg.heroInfo, top: window.__dbg.importanceTop || R.importanceTop, om: window.__dbg.importanceOmitted || R.importanceOmitted, merged: R.mergedEvents, tr: R.trendingRendered, chips: R.searchChips, text: (document.querySelector('.hero-title,.toh-hero h2,.toh-hero h1,h2') || {}).textContent, dom: [...document.querySelectorAll('.tv2-row')].length, body: document.body.innerText }; });
  const hero = JSON.stringify(r.hero || r.heroInfo); console.log(`    [${w}] hero`, hero.slice(0, 700)); console.log('    omitted', JSON.stringify(r.om).slice(0, 400)); console.log('    rows', JSON.stringify(r.tr.rows.map(x => [x.term, x.outlets, x.mergedFrom]))); console.log('    chips', JSON.stringify(r.chips)); console.log('    merged', JSON.stringify(r.merged).slice(0, 600));
  ok(/dies at 96/.test(hero) && /\d+ outlets covering/.test(hero) && (hero.match(/outlets covering/g) || []).length === 1 && /format:retrospective/.test(hero), `[${w}] the obituary leads; why names the outlets; the retrospective is in skipped`);
  ok(!/Eastwood|Red Cross/.test(JSON.stringify(r.om || [])), `[${w}] neither Eastwood nor Red Cross is in importanceOmitted`);
  const T = r.tr.rows.map(x => x.term); ok(T.filter(x => /Eastwood/.test(x)).length === 1 && T.filter(x => /Eisenkot/.test(x)).length === 1 && T.filter(x => /storm|snow|blizzard|wind/i.test(x)).length === 1 && T.includes('Red Cross HQ sale'), `[${w}] Trending: each event once (${T.length} rows)`);
  ok(r.tr.rows.every(x => x.via || (Array.isArray(x.mergedFrom) && x.mergedFrom.length)), `[${w}] every row says which threads it holds`);
  ok(r.chips.length <= 6 && r.chips.some(c => c.text === 'Clint Eastwood' /* R121: as printed */) && r.chips.every(c => c.from), `[${w}] search chips from those rows`);
  ok(!errs.length, `[${w}] no page errors ${errs[0] || ''}`); await ctx.close();
}
await b.close(); console.log(fail ? `\nFAIL (${fail})` : '\nHOME EVENTS R83/R84/R88: ALL PASS'); process.exit(fail ? 1 : 0);
