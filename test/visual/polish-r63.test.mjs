// R62 / R63 — browser checks (MOCKED fixtures): the "N new" pill never covers a score card, Sports labels
// and hero, image-less rows collapse, and Weather / Scores / Since / Top Headlines speak from their buttons.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';
import { EXTRA } from './dec12fix.mjs';
const BASE = (process.env.BASE || 'http://localhost:8137') + '/?debug=1';
let fail = 0; const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };
const b = await chromium.launch();
const hit = (x, y) => !(x.r <= y.l || y.r <= x.l || x.b <= y.t || y.b <= x.t);
for (const [w, h] of [[390, 844], [820, 1180], [1280, 900], [1440, 900]]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: w < 900, hasTouch: w < 1000 }); const p = await ctx.newPage(); p.setDefaultTimeout(6000);
  const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await installRealFixtures(p, { extraItems: EXTRA, distinctImages: true });
  await p.addInitScript(() => localStorage.setItem('v26_lastVisit', String(Date.now() - 24 * 60e3)));
  await p.goto(BASE, { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => typeof window.__nav === 'function').catch(() => {}); await p.waitForTimeout(3500);
  await p.evaluate(() => window.__stageDemo(8)); await p.waitForTimeout(500);
  for (const y of [0, 300]) {
    await p.evaluate(v => window.scrollTo(0, v), y); await p.waitForTimeout(150);
    const q = await p.evaluate(() => { const R = e => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom }; }; const pill = document.querySelector('.new-stories-pill'); const band = document.querySelector('.home-scores'); return { pill: pill && R(pill), band: band && R(band), rings: [...document.querySelectorAll('.today-ring')].map(R), top: [...document.querySelectorAll('.topbar-wrap')].map(R)[0] }; });
    ok(q.pill && (!q.band || !hit(q.pill, q.band)) && !(y === 0 && q.rings.some(r => hit(q.pill, r))) && q.pill.t >= (q.top ? q.top.b - 1 : 0) - 0 && q.pill.b <= h, `[${w}] scroll ${y}: pill clear of the scoreboard and header, on screen (pill ${q.pill && Math.round(q.pill.t)}–${q.pill && Math.round(q.pill.b)}, scores end ${q.band && Math.round(q.band.b)})`);
  }
  await p.evaluate(() => window.scrollTo(0, 0));
  // R62 buttons
  const speak = async (sel, want) => { const el = await p.$(sel); if (!el) return ok(false, `[${w}] ${want}: no button ${sel}`); const box = await el.boundingBox(); await p.evaluate(s => document.querySelector(s).click(), sel); await p.waitForTimeout(700); const q = await p.evaluate(() => (window.__dbg.listenReport || {}).queueLen || 0); ok(q > 0 && box.width >= 44 && box.height >= 44, `[${w}] Listen on ${want}: ${q} spoken item(s), ${Math.round(box.width)}×${Math.round(box.height)} px`); };
  await speak('.home-scores .listen-btn', 'Live scores');
  await speak('.th-listen', 'Breaking / Developing (Top Headlines)').catch(e => ok(false, String(e)));
  if (w >= 768) { await p.evaluate(() => window.__nav('business')); await p.waitForTimeout(1500); ok(await p.evaluate(() => { const c = document.querySelector('.new-since-chip'); return !c || !!c.parentElement.querySelector('.listen-icon'); }), `[${w}] "New since" chip has a Listen button`); }
  // R63-4 image-less compact rows (a second page: these fixtures carry no usable pictures)
  const p2 = await ctx.newPage(); await installRealFixtures(p2, { extraItems: EXTRA }); await p2.goto(BASE, { waitUntil: 'domcontentloaded' }); await p2.waitForSelector('.toh-compact-row').catch(() => {}); await p2.waitForTimeout(800);
  const rows = await p2.evaluate(() => [...document.querySelectorAll('.toh-compact-row[data-img-cand="0"]')].filter(e => e.offsetHeight).map(e => { const body = e.querySelector('.toh-compact-body'); const cs = getComputedStyle(e); return { h: e.offsetHeight, text: [...body.children].reduce((n, c) => n + c.getBoundingClientRect().height, 0), pad: parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) }; }));
  await p2.close();
  ok(rows.length > 0 && rows.every(r => r.h >= 44 && r.h - r.text - r.pad <= 16), `[${w}] image-less rows are text height (${rows.length} rows: ${rows.map(r => `${r.h}/${Math.round(r.text)}`).join(', ') || 'none on this page'})`);
  // R63-2/3 Sports
  await p.evaluate(() => window.__nav('sports')); await p.waitForTimeout(2500);
  const sp = await p.evaluate(() => ({ hero: window.__dbg.heroInfo, th: [...document.querySelectorAll('.th-row')].map(r => r.textContent) }));
  ok(sp.hero && (sp.hero.outlets >= 2 || /My Teams|no multi-outlet/.test(sp.hero.why)), `[${w}] Sports hero: ${sp.hero && sp.hero.outlets} outlet(s) — ${sp.hero && sp.hero.why}`);
  ok(sp.th.every(t => !(/Developing/.test(t) && /Single source|\b1 outlet\b/.test(t))), `[${w}] no 1-outlet Sports row says Developing (${sp.th.length} rows)`);
  ok(!errs.length, `[${w}] no page errors ${errs[0] || ''}`);
  if (w === 390) { // weather sheet
    await p.evaluate(() => { const e = document.querySelector('[aria-label*="eather"]'); e && e.click(); }); await p.waitForTimeout(500);
    await speak('.wxs-head .listen-btn', 'Weather');
  }
  await ctx.close();
}
await b.close(); console.log(`\nPOLISH-R63 — ${fail} failure(s)`); process.exit(fail ? 1 : 0);
