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
  await p.waitForSelector('.toh-strip', { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(1500);
  return p;
}
const hookOf = p => p.evaluate(() => window.__dbg.mobileHook);
const inView = (p, sel) => p.evaluate(s => { const el = document.querySelector(s); if (!el) return false; const r = el.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; }, sel);

{ // ── R89: the Today strip is retired; the pill, the last-seen source and the page itself stay
  const p = await open({ lastVisitH: 3 });
  const g = await p.evaluate(() => ({ rings: document.querySelectorAll('.today-ring, .today-strip, .tv').length, scroll: document.body.style.overflow }));
  ok(g.rings === 0 && g.scroll !== 'hidden', 'phone Home: no Today strip, no viewer'); ok(!p.reqs.some(u => /TodayViewer|\/cards-/.test(u)), 'no request for the viewer or cards chunks');
  const hk = await hookOf(p); console.log('    mobileHook', JSON.stringify(hk));
  ok(hk.todayRings === 0 && hk.ringLabels.length === 0 && hk.stripHidden === 'retired-r12' && hk.lastSeenSource === 'localStorage:lastVisit' && hk.voicesCardIncluded === false, 'mobileHook: 0 rings, retired-r12, last-seen source');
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
{ // ── iPad: no strip
  const t = await open({ w: 820, h: 1180 }).catch(() => null);
  ok(t && !(await t.$('.today-strip')), 'iPad: no Today strip'); await t.context().close();
}
await b.close(); console.log(`\nTODAY-R49 — ${fail} failure(s)`); process.exit(fail ? 1 : 0);
