// R49 — phone hook (Playwright, 390×844, MOCKED fixtures). Today strip + viewer, "You're caught up"
// boundary, the one "N new" pill, long-press actions. Live rendering is NEEDS-DEVICE.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';
import { EXTRA } from './dec12fix.mjs';
const BASE = (process.env.BASE || 'http://localhost:8137') + '/?debug=1';
let fail = 0; const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };
const b = await chromium.launch();
async function open({ lastVisitH = 0, w = 390, h = 844, reduced = false } = {}) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: w < 700, hasTouch: true, reducedMotion: reduced ? 'reduce' : 'no-preference' });
  const p = await ctx.newPage(); p.setDefaultTimeout(6000); p.errs = []; p.reqs = []; p.on('pageerror', e => p.errs.push(String(e))); p.on('request', r => p.reqs.push(r.url()));
  await installRealFixtures(p, { distinctImages: true, extraItems: EXTRA });
  await p.addInitScript((hrs) => {
    if (hrs && !sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('v26_lastVisit', String(Date.now() - hrs * 3600e3)); }
    localStorage.setItem('v26_kw', JSON.stringify({ general: [], business: ['tariffs', 'Bank', 'Startup'], sports: [], tech: [] })); // a followed keyword → the Mute action
    window.__cls = 0; new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: 'layout-shift', buffered: true });
    window.__shifts = [];
  }, lastVisitH);
  await p.goto(BASE, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => typeof window.__nav === 'function', { timeout: 12000 }).catch(() => {});
  await p.waitForSelector('.today-ring[data-unread]', { timeout: 15000 }).catch(() => {});
  return p;
}
const hookOf = p => p.evaluate(() => window.__dbg.mobileHook);
const inView = (p, sel) => p.evaluate(s => { const el = document.querySelector(s); if (!el) return false; const r = el.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; }, sel);

{ // ── H1 strip + viewer, with a stored last visit
  const p = await open({ lastVisitH: 3 });
  // R80: cards of one kind share a ring, and the first second has breaking stories only (one ring, "3") — wait for the other feeds
  await p.waitForFunction(() => document.querySelectorAll('.today-ring').length >= 3, null, { timeout: 10000 }).catch(() => {});
  const strip = await p.evaluate(() => { const s = document.querySelector('.today-strip'); return { rings: s.querySelectorAll('.today-ring').length, img: s.querySelectorAll('img').length, h: s.getBoundingClientRect().height, small: [...s.querySelectorAll('button')].filter(x => { const r = x.getBoundingClientRect(); return r.width < 44 || r.height < 44; }).length, unread: s.querySelectorAll('[data-unread="1"]').length }; });
  ok(strip.rings >= 3 && strip.unread === strip.rings, `strip: ${strip.rings} rings, all unread`);
  ok(strip.img === 0 && strip.small === 0 && strip.h <= 80, `strip: 0 img, 0 targets under 44 px, height ≤80 px (${strip.h})`);
  ok(!p.reqs.some(u => /TodayViewer/.test(u)), 'the viewer chunk is NOT requested before a tap');
  const cls0 = await p.evaluate(() => window.__cls);
  await p.click('.today-ring');
  await p.waitForSelector('.tv');
  ok(p.reqs.some(u => /TodayViewer/.test(u)), 'the viewer chunk loads on the first tap');
  const cards = [];
  for (let i = 0; i < 12; i++) {
    cards.push(await p.evaluate(() => { const v = document.querySelector('.tv'), t = v.querySelector('.tv-title'); const lh = parseFloat(getComputedStyle(t).lineHeight); return { kind: v.dataset.card, label: v.querySelector('.tv-label').textContent, lines: Math.round(t.getBoundingClientRect().height / lh), cut: t.scrollHeight > t.clientHeight + lh / 2, img: v.querySelectorAll('img').length, small: [...v.querySelectorAll('button')].filter(x => { const r = x.getBoundingClientRect(); return r.width < 44 || r.height < 44; }).length, wide: v.scrollWidth > innerWidth, pos: v.querySelector('.tv-pos').textContent, why: (v.querySelector('.tv-why') || {}).textContent || '', meta: (v.querySelector('.tv-meta') || {}).textContent || '', title: t.textContent, segs: v.querySelectorAll('.tv-seg').length }; }));
    if (cards.at(-1).kind === 'end') break;
    await p.touchscreen.tap(330, 420); await p.waitForTimeout(120);
  }
  cards.forEach(c => console.log('   ', c.kind.padEnd(8), c.lines + 'L', '|', c.title.slice(0, 70), '|', c.why.slice(0, 60), '|', c.meta));
  ok(cards.at(-1).kind === 'end' && cards.filter(c => c.kind === 'end').length === 1 && /caught up/i.test(cards.at(-1).title) && /Next refresh ~\d/.test(cards.at(-1).why), 'END card is last, once, with the next refresh time');
  ok(cards.length <= 9 && cards[0].segs === cards.length, `${cards.length} cards (≤9), one progress segment each`);
  ok(cards.every(c => c.lines <= 3 && !c.cut), `every headline is ≤3 lines at 390 px and not cut (longest ${Math.max(...cards.map(c => c.title.length))})`);
  ok(cards.every(c => c.img === 0 && c.small === 0 && !c.wide), 'viewer: 0 img, 0 targets under 44 px, no horizontal overflow');
  ok(cards.filter(c => c.kind === 'five' || c.kind === 'breaking').every(c => c.why && /\d+ outlets? · \S/.test(c.meta)), 'story cards carry a one-line why, "N outlets" and the ladder label');
  ok(cards.some(c => c.kind === 'since'), '"Since you last looked" card present with a stored last visit');
  // R80: everything breaking comes first (a briefing story that is also breaking says so in its label)
  const order = cards.map(c => (/^Breaking/.test(c.label) ? 'breaking' : c.kind)); const rank = { breaking: 0, five: 1, since: 2, voice: 3, end: 4 };
  ok(order.every((k, i) => !i || rank[k] >= rank[order[i - 1]]), `order: ${order.join(' → ')}`);
  await p.touchscreen.tap(330, 420); await p.waitForTimeout(100);
  ok(await p.evaluate(() => document.querySelector('.tv').dataset.card) === 'end', 'tapping past END stays on END (the feed ends)');
  await p.touchscreen.tap(40, 420); await p.waitForTimeout(100);
  ok(await p.evaluate(() => document.querySelector('.tv').dataset.card) !== 'end', 'tap left goes back');
  // hold = pause
  const cdp = await p.context().newCDPSession(p);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 300, y: 400 }] }); await p.waitForTimeout(450);
  const held = await p.evaluate(() => document.querySelector('.tv').dataset.paused);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p.waitForTimeout(100);
  ok(held === '1' && await p.evaluate(() => document.querySelector('.tv').dataset.paused) === '0', 'hold pauses, release resumes');
  // swipe down = close
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 200, y: 300 }] });
  for (const y of [340, 380, 420, 460]) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 200, y }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p.waitForTimeout(250);
  ok(!(await p.$('.tv')), 'swipe down closes the viewer');
  ok(await p.evaluate(() => document.body.style.overflow) !== 'hidden', 'page scroll is released on close');
  const hk = await hookOf(p); console.log('    mobileHook', JSON.stringify(hk));
  ok(hk.todayRings === strip.rings && hk.cardsBuilt === cards.length && hk.cardsViewed === cards.length && hk.caughtUpShown === true && hk.lastSeenSource === 'localStorage:lastVisit' && hk.voicesCardIncluded === false, 'mobileHook reports rings, cards, viewed, END, last-seen source; voicesCardIncluded:false');
  ok(await p.evaluate(() => document.querySelectorAll('.today-ring[data-unread="1"]').length) === 0, 'every ring reads as seen');
  // Play all / Listen
  await p.click('.today-ring'); await p.waitForSelector('.tv');
  await p.click('.tv-btn:has-text("Play all")'); await p.waitForTimeout(900);
  const q = await p.evaluate(() => (window.__dbg.listenReport || {}).queueLen);
  ok(q === cards.length - 1, `Play all queues every card but END (${q})`);
  await p.keyboard.press('Escape'); await p.waitForTimeout(150); ok(!(await p.$('.tv')), 'Escape closes');
  const cls1 = await p.evaluate(() => window.__cls);
  ok(cls1 - cls0 < 0.001, `CLS added by strip + viewer: ${(cls1 - cls0).toFixed(4)}`);
  // H3: one pill, tap lands on a new row
  await p.evaluate(() => { window.scrollTo(0, 0); window.__stageDemo(3); }); await p.waitForTimeout(400);
  const pill = await p.evaluate(() => { const r = document.querySelector('.new-stories-pill').getBoundingClientRect(); return { h: r.height, chips: document.querySelectorAll('.new-since-chip').length, n: document.querySelectorAll('.new-stories-pill').length }; });
  ok(pill.n === 1 && pill.chips === 0 && pill.h >= 44, 'exactly one "N new" pill, 44 px');
  await p.click('.new-stories-pill'); await p.waitForTimeout(1600);
  ok(await inView(p, '[data-newsince="1"]'), 'pill tap scrolls to the first new row');
  ok((await hookOf(p)).newPill.count === 3, 'newPill {shown,count} reported');
  ok(!p.errs.length, `no page errors ${p.errs[0] || ''}`);
  await p.context().close();
}
{ // ── H2 boundary on a category page, reached AFTER Home (the clock must not restart per tab)
  const p = await open({ lastVisitH: 0.4 }); await p.waitForTimeout(3500); // fixture rows are 0–3 h old
  await p.evaluate(() => window.__nav('business')); await p.waitForTimeout(2500);
  const r = await p.evaluate(() => { const c = document.querySelector('.caught-up'); const m = document.querySelector('.caught-up-more'); return { text: c && c.textContent, h: m && m.getBoundingClientRect().height, after: c ? [...document.querySelectorAll('.snap-feed .snap-card')].filter(x => c.compareDocumentPosition(x) & 4).length : -1 }; });
  ok(r.text && /You’re caught up since \d/.test(r.text) && r.h >= 44, `boundary: "${r.text}"`);
  ok(r.after === 0, 'older rows are collapsed under "Earlier"');
  await p.click('.caught-up-more'); await p.waitForTimeout(400);
  const n = await p.evaluate(() => { const c = document.querySelector('.caught-up'); return [...document.querySelectorAll('.snap-feed .snap-card')].filter(x => c.compareDocumentPosition(x) & 4).length; });
  ok(n > 0, `"Earlier" opens ${n} older rows below the boundary`);
  await p.evaluate(() => window.__nav('sports')); await p.waitForTimeout(2500);
  ok(await p.evaluate(() => !!document.querySelector('.sports-page')) && !p.errs.length, `Sports renders with the boundary rule (${await p.evaluate(() => (document.querySelector('.caught-up') || {}).textContent || 'nothing older: no divider')}) ${p.errs[0] || ''}`);
  // H4: long-press sheet
  await p.evaluate(() => window.__nav('business')); await p.waitForTimeout(1500);
  if (await p.$('.caught-up-more')) { await p.click('.caught-up-more'); await p.waitForTimeout(300); }
  const acts = await p.evaluate(async () => { let t = []; for (const c of document.querySelectorAll('.snap-card')) { c.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })); await new Promise(r => setTimeout(r, 120)); const bs = [...document.querySelectorAll('.snap-quick button')]; if (bs.length) t = bs.map(x => x.textContent); if (t.some(x => /^Mute/.test(x))) break; bs.length && bs.at(-1).click(); await new Promise(r => setTimeout(r, 60)); } return t; });
  ok(['Save', 'Listen next'].every(t => acts.includes(t)), `long-press actions: ${acts.join(' / ')}`);
  const reach = await p.evaluate(async () => { document.querySelector('.snap-quick').scrollIntoView({ block: 'center' }); const dbg = [...document.body.querySelectorAll('*')].find(e => /^\?debug/.test(e.textContent) && getComputedStyle(e).position === 'fixed'); if (dbg) dbg.style.display = 'none'; await new Promise(r => setTimeout(r, 400)); return [...document.querySelectorAll('.snap-quick button')].map(b => { const r = b.getBoundingClientRect(); return b.contains(document.elementFromPoint(r.left + 20, r.top + r.height / 2)) && r.height >= 44; }); });
  ok(reach.length === acts.length && reach.every(Boolean), `every long-press action is visible and tappable, not clipped by its row (${reach.filter(Boolean).length}/${reach.length})`);
  const mute = acts.find(t => /^Mute “/.test(t));
  if (mute) { await p.click(`.snap-quick button:has-text("Mute")`); await p.waitForTimeout(200); const m = await p.evaluate(() => localStorage.getItem('v26_interestMeta')); ok(/"topic:[^"]+":\{"muted":true/.test(m || ''), `mute is stored (${m})`); }
  else ok(false, 'a keyword row offers "Mute this topic"');
  await p.context().close();
}
{ // ── no stored last visit
  const p = await open({});
  await p.evaluate(() => window.__nav('business')); await p.waitForTimeout(4500);
  await p.evaluate(() => window.__nav('general')); await p.waitForTimeout(500); await p.evaluate(() => window.__nav('business')); await p.waitForTimeout(2000); // first-ever session, page reopened after the clock was stamped
  const r = await p.evaluate(() => ({ pill: document.querySelectorAll('.new-since-chip, .new-stories-pill').length, div: document.querySelectorAll('.caught-up').length, cards: document.querySelectorAll('.snap-card').length, hook: window.__dbg.mobileHook }));
  ok(r.pill === 0 && r.div === 0 && r.cards > 3 && !p.errs.length, `no last visit: no pill, no divider, page intact (${r.cards} cards) ${p.errs[0] || ''}`);
  ok(r.hook.lastSeenSource === 'none', 'lastSeenSource: none');
  await p.context().close();
}
{ // ── reduced motion: never auto-advances; iPad: no strip
  const p = await open({ reduced: true }); await p.click('.today-ring'); await p.waitForSelector('.tv');
  ok(await p.evaluate(() => document.querySelector('.tv').dataset.paused) === '1', 'reduced motion: auto-advance is off');
  await p.context().close();
  const t = await open({ w: 820, h: 1180 }).catch(() => null);
  ok(t && !(await t.$('.today-strip')), 'iPad: no Today strip (phone only)'); await t.context().close();
}
await b.close(); console.log(`\nTODAY-R49 — ${fail} failure(s)`); process.exit(fail ? 1 : 0);
