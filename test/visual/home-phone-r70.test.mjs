// R70 + R73 — phone Home top and the Today viewer (Playwright, MOCKED; headlines from CB's Dec 22 report).
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';
import { pillLabel, pillShort, sinceText, capCount } from '../../src/modules/since/index.js';
import { refreshHeld } from '../../src/modules/stable-list/heldList.js';
const BASE = (process.env.BASE || 'http://localhost:8137') + '/?debug=1';
let fail = 0; const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };
// ── pill text (pure)
const at = (d, h) => new Date(2026, 11, d, h).getTime(), now = at(22, 13);
ok(capCount(261) === '99+' && pillShort(261, now - 3600e3, now) === '↑ 99+ new' && pillShort(8, now - 3600e3, now) === '↑ 8 new', `pill: 261 → "${pillShort(261, now - 3600e3, now)}", 8 → "${pillShort(8, now - 3600e3, now)}"`);
ok(pillShort(261, at(22, 0), now) === '↑ New since this morning' && pillShort(261, at(21, 9), now) === '↑ New since yesterday' && pillLabel(261, 'x', at(21, 22), now) === '↑ New since last night' && /^New since Saturday$/.test(sinceText(at(19, 9), now)), 'older than 12 h → words, no number');
ok(pillShort(0, at(20, 9), now) === '', 'nothing new → no pill');
// ── outlet count of a held story grows, the order does not
const st = (k, n) => ({ link: k, title: k, _members: Array.from({ length: n }, (_, i) => ({ link: `${k}${i || ''}`, source: `S${i}` })) });
const held = [st('a', 6), st('b', 2)], out = refreshHeld(held, [st('b', 5), st('a', 11)], x => x.link);
ok(out.map(x => x.link).join() === 'a,b' && out[0]._members.length === 11 && out[1]._members.length === 5 && refreshHeld(out, [st('a', 3)], x => x.link) === out, 'held Top Stories: order kept, 6 → 11 outlets, never shrinks');

const T = ['Red Cross to sell its historic Washington headquarters building', 'Hegseth to testify before House panel on Jan. 12', 'CDC delays measles vaccination plan for West Texas counties', 'Trump to host Israeli military chief Eyal Eisenkot at Mar-a-Lago', 'S&P lowers Nvidia’s credit rating outlook as chip export bill advances', 'Tens of thousands without power as winter storms threaten holiday travel', 'Roblox sued by Texas family over child safety claims'];
const O = ['Reuters', 'AP News', 'NPR News', 'BBC News', 'CBS News', 'The Hill'];
const ago = h => new Date(Date.now() - h * 3600e3).toISOString();
const extra = { general: T.flatMap((t, i) => O.slice(0, 6 - (i % 4)).map((_, k) => ({ title: k ? `${t} ${['', 'today', 'officials say', 'report', 'sources say', 'explained'][k]}` : t, link: `https://ex.com/r70/${i}-${k}`, pubDate: ago(0.6 + i * 0.4 + k * 0.2), img: '', desc: 'Officials said the decision takes effect in January.', feeds: [k] }))) };
const b = await chromium.launch();
async function open(w, h, { lastH = 3, reduced = false } = {}) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: w < 700, hasTouch: true, reducedMotion: reduced ? 'reduce' : 'no-preference' });
  const p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(String(e)));
  await installRealFixtures(p, { distinctImages: true, houston: true, extraItems: extra });
  await p.route(/img\.example\.com/, r => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720"><rect width="1280" height="720" fill="#567"/></svg>' }));
  await p.addInitScript(hrs => { if (hrs && !localStorage.getItem('v26_lastVisit')) localStorage.setItem('v26_lastVisit', String(Date.now() - hrs * 3600e3)); window.__blank = 0; window.__cls = 0;
    new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) { window.__cls += e.value; (window.__sh = window.__sh || []).push([Math.round(e.startTime), +e.value.toFixed(4), ...e.sources.map(x => `${x.node && (x.node.className || x.node.nodeName)} ${Math.round(x.previousRect.x)},${Math.round(x.previousRect.y)},${Math.round(x.previousRect.height)}→${Math.round(x.currentRect.x)},${Math.round(x.currentRect.y)},${Math.round(x.currentRect.height)}`)]); } }).observe({ type: 'layout-shift', buffered: true });
    const tick = () => { for (const r of document.querySelectorAll('.today-ring, [class*="today-ring--ph"]')) if (!((r.querySelector('.today-name') || {}).textContent || '').trim() || !((r.querySelector('.today-glyph') || {}).textContent || '').trim()) window.__blank++; requestAnimationFrame(tick); }; tick(); }, lastH);
  await p.goto(BASE, { waitUntil: 'domcontentloaded' }); await p.waitForSelector('.today-ring', { timeout: 20000 }).catch(() => {}); await p.waitForTimeout(3500);
  return p;
}
for (const [w, h] of [[390, 844], [430, 932]]) {
  const p = await open(w, h);
  const r = await p.evaluate(() => { const box = s => { const e = document.querySelector(s); return e && e.getBoundingClientRect(); }; const strip = document.querySelector('.today-strip');
    const names = [...document.querySelectorAll('.today-ring')].map(e => ({ n: e.querySelector('.today-name').textContent.trim(), g: e.querySelector('.today-glyph').textContent.trim(), cut: e.querySelector('.today-name').scrollWidth > e.querySelector('.today-name').clientWidth + 1, un: e.dataset.unread, h: e.getBoundingClientRect().height, bw: getComputedStyle(e).borderStyle }));
    const title = document.querySelector('.toh-card-lead .toh-title, .toh-card-lead h2, .toh-card-lead h3'), meta = document.querySelector('.toh-card-lead .toh-meta'); const tb = title && title.getBoundingClientRect();
    const vis = [...(meta ? meta.querySelectorAll('*') : [])].filter(e => getComputedStyle(e).display === 'none'); let mt = meta ? meta.innerText.replace(/\s+/g, ' ').trim() : '';
    const why = meta && meta.querySelector('.toh-n-short'), wr = why && why.getBoundingClientRect(), mr = meta && meta.getBoundingClientRect();
    return { iw: innerWidth, stripH: strip ? strip.getBoundingClientRect().height : 0, imgs: strip ? strip.querySelectorAll('img').length : 0, names, blank: window.__blank, cls: window.__cls, titleBottom: tb && Math.round(tb.bottom), tabs: Math.round((box('.bottom-tabs') || box('.bottom-nav') || { top: innerHeight }).top), mt, cut: meta ? meta.scrollWidth > meta.clientWidth + 1 : null, whyIn: wr ? wr.right <= mr.right + 1 && wr.bottom <= mr.bottom + 1 && wr.width > 0 : null, hidden: vis.length,
      hook: window.__dbg.mobileHook, y: { th: (box('.th-mod') || {}).top, ho: (box('[data-houston-local="1"]') || {}).top, top: (box('.toh-strip') || {}).top }, chip: (document.querySelector('.new-since-chip') || {}).textContent }; });
  console.log(`  [${w}]`, r.names.map(x => `${x.g} ${x.n}`).join(' · '), '|', r.mt, '| headline bottom', r.titleBottom, 'of', r.tabs, '| pill', r.chip);
  ok(r.names.length > 0 && r.names.every(x => x.n && x.g && !x.cut && x.h >= 44), `[${w}] every ring has a glyph and an uncut label`);
  ok(r.blank === 0, `[${w}] no blank ring was ever drawn, on any frame (${r.blank})`);
  ok(r.stripH > 0 && r.stripH <= 80 && r.imgs === 0, `[${w}] strip ${r.stripH} px ≤ 80, no pictures`);
  ok(r.titleBottom && r.titleBottom <= r.tabs, `[${w}] hero headline is on the first screen (${r.titleBottom} ≤ ${r.tabs})`);
  ok(/\d+ outlets/i.test(r.mt) && !/covering/i.test(r.mt) && !r.cut && r.whyIn, `[${w}] hero line "${r.mt}": outlet count whole, no ellipsis`);
  ok(r.hook.ringLabels.length === r.names.length && r.hook.ringLabels.every(x => x.id && x.label && x.hasGlyph === true), `[${w}] mobileHook.ringLabels ${JSON.stringify(r.hook.ringLabels.map(x => x.label))}`);
  ok(r.y.ho > r.y.top && (r.y.th == null || r.y.ho < r.y.th), `[${w}] Houston Local sits under Top Stories, above Top Headlines (${Math.round(r.y.top)} < ${Math.round(r.y.ho)} < ${Math.round(r.y.th)})`);
  ok(r.iw === w, `[${w}] nothing is wider than the phone (page width ${r.iw})`);
  if (r.cls >= 0.001) console.log('    shifts', JSON.stringify(await p.evaluate(() => window.__sh)));
  ok(r.cls < 0.001, `[${w}] CLS ${r.cls.toFixed(4)}`);
  // the phone can send its own report
  await p.evaluate(() => { window.__clip = ''; try { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async t => { window.__clip = t; } } }); } catch { /* */ } const c = [...document.querySelectorAll('button')].find(e => /copy report/i.test(e.textContent)); if (c) c.click(); });
  await p.waitForFunction(() => window.__clip, { timeout: 5000 }).catch(() => {});
  const rep = await p.evaluate(() => { try { return JSON.parse(window.__clip); } catch { return null; } });
  ok(rep && rep.viewport.w === w, `[${w}] Copy report works on the phone (viewport.w ${rep && rep.viewport.w})`);
  if (rep) { console.log('   houstonLocal', JSON.stringify(rep.houstonLocal)); console.log('   ancientItems', JSON.stringify(rep.ancientItems));
    ok(rep.houstonLocal.rendered && rep.houstonLocal.rows >= 1 && rep.houstonLocal.hiddenReason === null && /^after Top Stories/.test(rep.houstonLocal.position), `[${w}] houstonLocal reported`);
    ok(rep.hero && rep.hero.outletCountSource && rep.hero.outletCountSource.storiesLoaded > 0, `[${w}] outletCountSource reported`);
    ok(rep.breakingRendered && ('hiddenReason' in rep.breakingRendered) && (rep.breakingRendered.rows.length > 0) === (rep.breakingRendered.hiddenReason === null), `[${w}] breakingRendered.hiddenReason: ${rep.breakingRendered && rep.breakingRendered.hiddenReason}`);
    ok(rep.controlsUnder44 === 0 || (rep.controlsUnder44 && rep.controlsUnder44.count === 0) || (Array.isArray(rep.controlsUnder44) && !rep.controlsUnder44.length), `[${w}] controlsUnder44 ${rep.controlsUnder44} ${JSON.stringify(rep.controlsUnder44Top)}`); }
  // R73: the viewer
  if (w === 390) {
    await p.locator('.today-ring').first().tap(); await p.waitForSelector('.tv'); const cards = [];
    for (let i = 0; i < 14; i++) { cards.push(await p.evaluate(() => { const v = document.querySelector('.tv'), t = v.querySelector('.tv-title'); return { k: v.dataset.card, l: Math.round(t.getBoundingClientRect().height / parseFloat(getComputedStyle(t).lineHeight)), t: t.textContent }; })); if (cards.at(-1).k === 'end') break; await p.touchscreen.tap(330, 420); await p.waitForTimeout(120); }
    cards.forEach(c => console.log('    ', c.k.padEnd(8), c.l + 'L', c.t.slice(0, 80)));
    ok(cards.every(c => c.l <= 3) && cards.at(-1).k === 'end' && cards.some(c => c.k === 'since') && cards.filter(c => c.k === 'five').length >= 3, `viewer: ${cards.length} cards, ≤3 headline lines, END last`);
    ok(new Set(cards.map(c => c.t)).size === cards.length, 'viewer: no card twice');
    const cdp = await p.context().newCDPSession(p); await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 200, y: 300 }] }); for (const y of [340, 380, 420, 460]) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 200, y }] }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p.waitForTimeout(250);
    ok(!(await p.$('.tv')), 'viewer: swipe down closes'); await p.waitForTimeout(700); /* the injected fling must end: a tap during it only stops it */ await p.locator('.today-ring').first().click(); await p.waitForSelector('.tv');
    await p.evaluate(() => [...document.querySelectorAll('.tv button')].find(e => /close/i.test(e.getAttribute('aria-label') || e.textContent)).click()); await p.waitForTimeout(150); ok(!(await p.$('.tv')), 'viewer: the close button closes');
    console.log('    mobileHook', JSON.stringify(await p.evaluate(() => window.__dbg.mobileHook)));
  }
  ok(!p.errs.length, `[${w}] no page errors ${p.errs[0] || ''}`); await p.context().close();
}
{ const p = await open(390, 844, { lastH: 30, reduced: true }); const t = await p.evaluate(() => (document.querySelector('.new-since-chip') || {}).textContent);
  ok(/^↑ New since (yesterday|last night|\w+day)$/.test((t || '').trim()), `last visit 30 h ago: "${t}"`); await p.locator('.today-ring').first().tap(); await p.waitForSelector('.tv');
  ok(await p.evaluate(() => document.querySelector('.tv').dataset.paused) === '1', 'reduced motion: no auto-advance'); await p.context().close(); }
{ // no cards at all → the strip takes no space
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }); const p = await ctx.newPage(); await installRealFixtures(p, {}); await p.route(/\/api\/feed/, r => r.fulfill({ json: { results: [], items: [] } })); await p.route(/api\/rss|allorigins|corsproxy/, r => r.fulfill({ status: 503, body: '' }));
  await p.goto(BASE, { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(6000); const n = await p.evaluate(() => ({ rings: document.querySelectorAll('.today-ring').length, h: (document.querySelector('.today-strip') || { getBoundingClientRect: () => ({ height: 0 }) }).getBoundingClientRect().height, n: Object.values(window.__dbg.imagesInFeed || {}).reduce((a, v) => a + v.total, 0) }));
  ok(n.rings === 0 && (n.h === 0 || n.n > 0), `no stories → no rings, ${n.h} px (${n.n} stories)`); await ctx.close(); }
await b.close(); console.log(`\nHOME-PHONE-R70 — ${fail ? fail + ' FAIL' : 'ALL PASS'}`); process.exit(fail ? 1 : 0);
