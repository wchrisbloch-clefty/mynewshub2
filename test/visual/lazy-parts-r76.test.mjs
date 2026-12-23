// R76 — (1) found pictures reach the story list in ONE update, touching only the stories that got one;
// (2) the parts moved out of the first load still open; (3) the phone More sheet is kept built but is really closed.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';
let fail = 0; const ok = (c, m) => { if (!c) fail++; console.log((c ? 'PASS ' : 'FAIL ') + m); };
{ const { withImages, publishImages } = await import('../../src/modules/perf/imageBatch.js');
  const A = { link: 'a', img: '' }, B = { link: 'b', img: 'has.jpg' }, C = { link: 'c', img: '' }, S = [{ link: 's' }], arts = { general: [A, B, C], sports: S };
  const r = withImages(arts, { general: { a: 'new.jpg', b: 'other.jpg' } }, u => !!u);
  ok(r.general[0].img === 'new.jpg' && r.general[1] === B && r.general[2] === C && r.sports === S, 'only the story that needed a picture changes');
  let n = 0, cur = arts; const setArts = f => { n++; cur = f(cur); }, usable = u => !!u;
  publishImages('sports', { s: 's.jpg' }, { setArts, usable }); publishImages('general', { a: 'a.jpg' }, { setArts, usable }); publishImages('general', { c: 'c.jpg' }, { setArts, usable, urgent: true });
  await new Promise(r => setTimeout(r, 200)); ok(n === 1 && cur.general[0].img === 'a.jpg' && cur.general[2].img === 'c.jpg' && cur.sports[0].img === 's.jpg', `three categories' pictures, ${n} update`); }
const b = await chromium.launch();
{ const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }); await installRealFixtures(ctx, {}); const p = await ctx.newPage(); await p.goto((process.env.BASE || 'http://localhost:4173') + '/?debug=1'); await p.waitForTimeout(3500);
  const st = () => p.evaluate(() => { const e = document.querySelector('.menu-sheet-parked, .menu-sheet-overlay'); if (!e) return null; const hit = document.elementFromPoint(195, 600); return { parked: e.className === 'menu-sheet-parked', vis: getComputedStyle(e).visibility, inert: e.hasAttribute('inert'), covers: !!(hit && hit.closest('.menu-sheet-parked, .menu-sheet-overlay')) }; });
  let s = await st(); ok(s && s.parked && s.vis === 'hidden' && s.inert && !s.covers, `closed sheet: invisible, not focusable, not in the way ${JSON.stringify(s)}`);
  await p.locator('.bottom-tab[aria-label="More"]').tap(); await p.waitForTimeout(400); s = await st(); ok(s && !s.parked && s.vis === 'visible' && !s.inert && s.covers, `open sheet ${JSON.stringify(s)}`);
  await p.addStyleTag({ content: '.dbg-overlay{display:none!important}' }); await p.locator('.menu-sheet-item', { hasText: 'mode' }).tap(); await p.waitForTimeout(300); ok(await p.evaluate(() => /Light mode/.test(document.querySelector('.menu-sheet').innerText)), 'the open sheet follows the app (Dark → Light label)');
  await p.touchscreen.tap(195, 60); await p.waitForTimeout(300); s = await st(); ok(s.parked && !s.covers, 'a tap outside closes it'); await ctx.close(); }
{ const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } }); await installRealFixtures(ctx, {}); await ctx.route('**/api/signals?kind=github*', r => r.fulfill({ json: { repos: [{ name: 'example/repo', url: 'https://x.test', stars: 5, language: 'Go' }] } })); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e))); await p.goto((process.env.BASE || 'http://localhost:4173') + '/?debug=1'); await p.waitForTimeout(3000);
  await p.evaluate(() => window.__nav && window.__nav('tech')); await p.waitForSelector('button.ghs-trigger', { timeout: 15000 }).catch(() => {}); const g = p.locator('button.ghs-trigger').first(); if (await g.count()) { await g.click(); await p.waitForTimeout(500); } ok(await p.locator('.ghs-item').count() === 1, 'GitHub signal opens on AI & Tech');
  await p.locator('.nav-icon-btn[title^="Sign in"], .nav-icon-btn[title^="Account"]').first().click().catch(() => {}); await p.waitForTimeout(600); ok(await p.locator('input[type=email]').count() > 0, 'Sign in opens'); await p.keyboard.press('Escape');
  ok(!errs.length, `no page errors ${errs[0] || ''}`); await ctx.close(); }
await b.close(); console.log(fail ? `\nFAIL (${fail})` : '\nLAZY PARTS R76: ALL PASS'); process.exit(fail ? 1 : 0);
