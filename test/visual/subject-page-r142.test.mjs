// R142 on the real Home (evening-r83 plus seven of the Dec 29 Cuba headlines), phone width 500 and desktop: every block keeps
// its limit from the first drawing on, and each Cuba story that gave up a place is one tap away.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installEvening } from './evening-r83.mjs';
import { FEEDS } from './livepool.mjs';
let fail = 0; const ok = (c, m) => { if (!c) fail++; console.log((c ? 'PASS ' : 'FAIL ') + m); };
const BASE = process.env.BASE || 'http://localhost:8137', G = FEEDS.general.map(f => f.name).filter(n => !/houston|click2|khou|chron|kprc|abc13|zerohedge|daily wire|breitbart|watcher|babylon|onion/i.test(n)), US = 'US strikes Cuba in a major escalation leading to a diplomatic rupture';
const cuba = () => { const now = Date.now(); let k = 0; const S = (title, n, min, from) => Array.from({ length: n }, (_, i) => ({ cat: 'general', source: G[(from + i) % G.length], title, link: `https://eve.example/cuba/${++k}`, pubDate: new Date(now - (min + i * 7) * 6e4).toISOString(), desc: `${title}. More on this.`, img: `https://img.example.com/c${k}.jpg` }));
  return [S('Trump faces backlash for Cuba strikes', 8, 12, 0), S(US, 8, 30, 3), S("Tactical Necessity or Strategic Ploy, Cuba Strike Serves Trump's Hemispheric Vision", 3, 20, 7), S('Oil Futures Fall as Market Shrugs Off U.S. Strike on Cuba', 4, 25, 9), S('How U.S. allies are responding to the strikes on Cuba', 4, 15, 2), S('Eye Opener: Lawmakers question Cuba strikes', 3, 18, 4), S('U.N. Security Council to hold emergency meeting on Cuba', 4, 22, 8)].flat(); };
const b = await chromium.launch();
await Promise.all([[500, 900], [1440, 900]].map(async ([w, h]) => {
  const ctx = await b.newContext({ viewport: { width: w, height: h } }); await installEvening(ctx, { extra: cuba() }); const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(String(e)));
  // what the six showed at each drawing: the limit is there from the first one
  await p.addInitScript(() => { window.__tops = []; const look = () => { const t = [...document.querySelectorAll('.toh-strip .toh-title, .toh-strip .toh-compact-title, .toh-strip .toh-text-title')].map(e => e.textContent.trim()); const s = t.join('|'); if (t.length > 2 && window.__tops.at(-1) !== s) window.__tops.push(s); requestAnimationFrame(look); }; requestAnimationFrame(look); });
  await p.goto(BASE + '/?debug=1', { waitUntil: 'domcontentloaded' }); await p.waitForSelector('.toh-strip', { timeout: 25000 }); await p.waitForTimeout(6000);
  const read = () => p.evaluate(() => { const T = s => [...document.querySelectorAll(s)].map(e => e.textContent.trim()); return { top: T('.toh-strip .toh-title, .toh-strip .toh-compact-title, .toh-strip .toh-text-title'), now: T('.home-topnow .snap-title'), latest: T('.home-latest .snap-title'), also: T('.almv-title'), trend: T('.tv2-row').slice(0, 5), heads: T('.th-title'), more: T('.thread-more'), tops: window.__tops }; });
  const r = await read(), n = xs => xs.filter(t => /Cuba/.test(t)).length, run = xs => { let m = 0, c = 0; for (const t of xs) { c = /Cuba/.test(t) ? c + 1 : 0; m = Math.max(m, c); } return m; };
  ok(r.top.length === 6 && n(r.top) === 2 && r.top[0].startsWith(US), `[${w}] Top Stories: ${n(r.top)} of ${r.top.length} about Cuba, "${r.top[0].slice(0, 40)}" first`); ok(r.top.some(t => /snow|storm/i.test(t)), `[${w}] the storm is on it`);
  ok(r.tops.every(t => n(t.split('|')) <= 2), `[${w}] never more than two in any drawing (${r.tops.length} seen)`); ok(n(r.now) <= 1 && n(r.also) <= 1 && n(r.trend) <= 2 && n(r.heads) === 0, `[${w}] Top now ${n(r.now)}, Also moving ${n(r.also)}, Trending ${n(r.trend)}, Top Headlines ${n(r.heads)}`); ok(run(r.latest) <= 2, `[${w}] Latest: ${r.latest.length} rows, ${n(r.latest)} about Cuba, at most ${run(r.latest)} in a row`);
  const btn = p.locator('.thread-more', { hasText: 'US strikes Cuba' }); ok(await btn.count() === 1, `[${w}] the button: ${r.more.join(' / ').slice(0, 200)}`);
  if (await btn.count()) { const says = +(await btn.innerText()).match(/\+(\d+)/)[1]; await btn.click(); const list = await p.locator('.thread-list .thread-title').allInnerTexts(); ok(list.length === says && list.every(t => /Cuba/.test(t)), `[${w}] it counts what it shows (${says})`); ok(/Oil Futures/.test(list.join()) || r.top.some(t => /Oil Futures/.test(t)) , `[${w}] the oil story, on the page before, is behind it`); }
  ok(!errs.length, `[${w}] no page errors ${errs[0] || ''}`); await ctx.close();
}));
await b.close(); console.log(`\nSUBJECT-PAGE-R142 — ${fail} failure(s)`); process.exit(fail ? 1 : 0);
