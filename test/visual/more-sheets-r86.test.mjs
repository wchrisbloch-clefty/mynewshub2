// R86 — both phone More sheets (top chip and bottom bar): the last row clears the tab bar, and the report measures the
// menu twice, `opening` and `settled`. Plus the Today rings: every drawn ring is in the report with a real label.
// 393×695 and 375×667 (iPhone with Safari's bars). iPad: the drop-down menu is unchanged. MOCKED feeds; NEEDS-DEVICE for the safe area.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';
import { buildTodayCards, ringsOf } from '../../src/modules/today/cards.js';
let fail = 0; const ok = (c, m) => { if (!c) fail++; console.log((c ? 'PASS ' : 'FAIL ') + m); };
const BASE = process.env.BASE || 'http://localhost:8137';
{ const now = Date.now(), cards = buildTodayCards({ arts: {}, cats: { general: { label: 'News' } }, since: { count: 6, label: '9:40 AM', items: [{ title: 'Newest' }] } }), r = ringsOf(cards).find(x => x.label === 'New');
  ok(r && r.glyph === '+6' && r.count === 6 && now, `the "6" ring is "since you last looked": glyph ${r && r.glyph}, label ${r && r.label}, count ${r && r.count}`); }
const b = await chromium.launch();
async function open(w, h) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: w < 768, hasTouch: true }); await installRealFixtures(ctx, { distinctImages: true, houston: true });
  await ctx.addInitScript(() => { if (!localStorage.getItem('v26_lastVisit')) localStorage.setItem('v26_lastVisit', String(Date.now() - 6 * 3600e3)); });
  const p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(String(e))); await p.goto(BASE + '/?debug=1', { waitUntil: 'domcontentloaded' });
  await p.waitForSelector('.toh-strip', { timeout: 25000 }); await p.waitForTimeout(3500); return p;
}
for (const [w, h] of [[393, 695], [375, 667]]) {
  const p = await open(w, h);
  for (const [name, btn, sheet, row] of [['sheet-top', '.chip-more', '.more-sheet', '.more-sheet-item'], ['sheet-bottom', '.bottom-tab:last-child', '.menu-sheet-overlay .menu-sheet', '.menu-sheet-item']]) {
    await p.evaluate(q => document.querySelector(q).click(), btn); await p.waitForSelector(sheet); await p.waitForTimeout(700);
    const g = await p.evaluate(([s, r]) => { document.querySelector('.dbg-overlay')?.style.setProperty('display', 'none'); /* the ?debug panel floats over everything */ const el = document.querySelector(s), bar = document.querySelector('.bottom-tabs').getBoundingClientRect(), rows = [...el.querySelectorAll(r)]; el.scrollTop = 1e5; const e = el.getBoundingClientRect(), l = rows.at(-1).getBoundingClientRect();
el.scrollTop = 1e5; const at = document.elementFromPoint(l.left + l.width / 2, l.bottom - 6);
      return { bottom: l.bottom, h: l.height, tab: bar.top, barH: bar.height, pad: parseFloat(getComputedStyle(el).paddingBottom), left: e.left, right: e.right, top: e.top, text: rows.at(-1).textContent.trim(), hit: rows.at(-1).contains(at), scrolls: el.scrollHeight > el.clientHeight, ov: getComputedStyle(el).overflowY, small: rows.filter(x => x.getBoundingClientRect().height < 44).length, wide: el.scrollWidth > el.clientWidth }; }, [sheet, row]);
    console.log(`    [${w}×${h}] ${name}: lastRowBottom ${g.bottom.toFixed(1)} vs tabBarTop ${g.tab} · "${g.text}" ${g.h} px · padding ${g.pad}`);
    ok(g.bottom <= g.tab && g.h >= 44 && g.hit, `[${w}] ${name}: the last row ends above the tab bar, ≥44 px, and takes the tap`);
    ok(g.pad === g.barH && g.ov === 'auto' && g.small === 0, `[${w}] ${name}: bottom padding = tab bar (${g.barH}), scrolls inside, 0 rows under 44 px`);
    ok(g.left >= 0 && g.right <= w && g.top >= 0 && !g.wide, `[${w}] ${name}: inside the screen`);
    const tr = await p.evaluate(n => window.__buildDeviceReport().moreTrace.filter(t => t.type === 'open-geom' && t.menu === n), name); const o = tr.find(t => t.phase === 'opening'), s = tr.find(t => t.phase === 'settled');
    console.log('    settled:', JSON.stringify(s));
    ok(o && s && s.ts > o.ts && s.inViewport && s.centerInsideMenu && s.lastRowBottom <= s.tabBarTop && Math.abs(s.lastRowBottom - g.bottom) <= 1 && s.scrollHeight >= s.clientHeight && s.rect.w === w, `[${w}] ${name}: "opening" and "settled" traces; settled inViewport + centerInsideMenu true`);
    await p.evaluate(s2 => (document.querySelector(s2).closest('.more-sheet-overlay,.menu-sheet-overlay')).click(), sheet); await p.waitForTimeout(250);
  }
  const r = await p.evaluate(() => ({ dom: [...document.querySelectorAll('.today-ring')].map(e => [e.querySelector('.today-glyph').firstChild.textContent, e.querySelector('.today-name').textContent]), rep: window.__dbg.mobileHook.ringLabels, n: window.__dbg.mobileHook.todayRings }));
  console.log('    rings:', JSON.stringify(r.rep.map(x => [x.glyph, x.label, x.n])));
  ok(r.dom.length > 1 && r.rep.length === r.dom.length && r.n === r.dom.length && r.dom.every(([g, l], i) => r.rep[i].glyph === g && r.rep[i].label === l), `[${w}] ringLabels = the ${r.dom.length} rings on screen`);
  ok(r.rep.every(x => x.label.length >= 3 && x.n >= 1) && !r.dom.some(([g]) => /^\d+$/.test(g)), `[${w}] every ring has a label of ≥3 letters and a count; no bare number as a glyph`);
  ok(!p.errs.length, `[${w}] no page errors ${p.errs[0] || ''}`); await p.context().close();
}
{ const p = await open(1194, 834); await p.evaluate(() => document.querySelector('.nav-more-btn').click()); await p.waitForTimeout(800);
  const s = await p.evaluate(() => window.__dbg.moreTrace.filter(t => t.type === 'open-geom')); ok(s.length === 2 && s[1].phase === 'settled' && s[1].menu === 'nav-more' && s[1].inViewport && s[1].centerInsideMenu && s[1].tabBarTop === null, `[1194] iPad menu: ${JSON.stringify(s[1])}`); await p.context().close(); }
await b.close(); console.log(fail ? `\nFAIL (${fail})` : '\nMORE SHEETS R86: ALL PASS'); process.exit(fail ? 1 : 0);
