// R95 — honest debug numbers, the visible More, Voices page movement, 44 px links, the Breaking lead. MOCKED, Chromium.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';
import { qualifyBreaking } from '../../src/modules/breaking/index.js';
const BASE = process.env.BASE || 'http://localhost:8137';
let fail = 0; const ok = (c, m) => { if (!c) fail++; console.log((c ? 'PASS ' : 'FAIL ') + m); };
{ // ── Breaking: obituary + "X's top 3 roles" in one row
  const now = Date.now(), O = ['AP', 'Reuters', 'NBC News', 'CNN', 'NY Post', 'BBC News'], at = m => new Date(now - m * 60000).toISOString();
  const S = (title, i) => ({ title, source: O[i], cat: 'general', link: `https://b.x/${i}`, pubDate: at(5 + i * 4) });
  const xs = [S("Marlow Quist's top 3 Western TV roles", 4), S('Marlow Quist, movie star and director, dies at 96', 0), S('Marlow Quist, movie star, dies at 96', 1), S('Marlow Quist dies at 96', 2), S('Marlow Quist, director, dies at 96', 3)];
  const q = qualifyBreaking(xs, { now }), r = q.find(x => /Quist/.test(x.title)); console.log('    ', JSON.stringify(q.map(x => [x.title, x._breakingOutlets, x._clusterMembers.length])));
  ok(q.length === 1 && /dies at 96$/.test(r.title) && r.source !== 'NY Post' && r._breakingOutlets === 5, `Breaking lead: "${r && r.title}" (${r && r._breakingOutlets} outlets)`);
}
const b = await chromium.launch(); const ago = h => new Date(Date.now() - h * 3600e3).toISOString();
const V = (name, category, handles) => ({ id: `person:${name.toLowerCase().replace(/\W+/g, '-')}`, type: 'person', name, category, handles, status: 'confirmed' });
const VOICES = [V('Ada Example', 'bloom', { youtube: '@ada-test' }), V('Ben Sample', 'bloom', { youtube: '@ben-test' }), V('Cy Placeholder', 'business', { youtube: '@cy-test' }), V('Dee Mock', 'tech', { youtube: '@dee-test' })];
const P = (id, title, h) => ({ id, title, link: `https://www.youtube.com/watch?v=${id}`, published: ago(h), desc: '' });
const YT = { voices: Object.fromEntries(['ada', 'ben', 'cy', 'dee'].map((n, i) => [`${n}-test`, { ok: true, channelId: n, posts: [P(n + '1', i ? `What Zephyrline means for ERCOT, part ${i}` : 'Hi', 1 + i), P(n + '2', 'A long talk about the wires and the poles and the people who climb them', 5 + i), P(n + '3', i === 1 ? 'Ok' : 'A quiet change this week', 9 + i)] }])) };
async function open({ w = 393, h = 695, automore = false, ytMs = 0, feedMs = 0, noCls = false } = {}) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: w < 700, hasTouch: true }), p = await ctx.newPage(); p.setDefaultTimeout(25000); p.errs = []; p.on('pageerror', e => p.errs.push(String(e)));
  await installRealFixtures(p, { distinctImages: true }); const wait = ms => new Promise(r => setTimeout(r, ms));
  if (feedMs) { let n = 0; await p.route(/api\/feed/, async r => { if (n++ % 3) await wait(feedMs); await r.fallback(); }); }
  await p.route(/kind=voice-youtube/, async r => { await wait(ytMs); await r.fulfill({ json: YT }); }); await p.route(/kind=voice-resolve/, r => r.fulfill({ json: { enabled: false, platforms: {} } }));
  await p.addInitScript(([v, no]) => { if (!localStorage.getItem('v26_voices')) localStorage.setItem('v26_voices', JSON.stringify(v)); if (no) Object.defineProperty(PerformanceObserver, 'supportedEntryTypes', { get: () => ['navigation', 'resource', 'longtask'] });
    window.__sh = []; window.__clicks = []; new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__sh.push([Math.round(e.startTime), +e.value.toFixed(4), ...e.sources.slice(0, 2).map(s => s.node && (s.node.className || s.node.nodeName))]); }).observe({ type: 'layout-shift', buffered: true });
    document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('button'); if (t) { const r = t.getBoundingClientRect(); window.__clicks.push([String(t.className), Math.round(r.left), Math.round(scrollY)]); } }, true); }, [VOICES, noCls]);
  await p.goto(`${BASE}/?debug=1${automore ? '&automore=1' : ''}`, { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => typeof window.__nav === 'function' && window.__buildDeviceReport); return p;
}
const rep = p => p.evaluate(() => { const r = window.__buildDeviceReport(); return { cls: r.cls, sup: r.clsSupported, jumps: r.scrollJumps, last: r.lastShift, u44: r.controlsUnder44, more: (window.__dbg.interaction || {}).more, geom: (window.__dbg.moreTrace || []).filter(x => x.type === 'open-geom') }; });
for (const [w, h, kind] of [[393, 695, 'sheet-bottom'], [1366, 1024, 'nav-more']]) { // ── the automatic first tap
  const p = await open({ w, h, automore: true }); await p.waitForSelector('.toh-strip'); await p.waitForTimeout(1500); await p.evaluate(() => scrollTo(0, 120)); await p.waitForFunction(() => window.__dbg.interaction && window.__dbg.interaction.more); await p.waitForTimeout(700);
  const r = await rep(p), m = r.more, s = r.geom.find(g => g.phase === 'settled'); console.log('    ', JSON.stringify(m));
  ok(m.auto && m.menu === kind && m.settled && s && s.menu === kind, `[${w}] the automatic test measured ${m.menu}, settled`);
  ok(s.inViewport && (s.tabBarTop == null || s.lastRowBottom <= s.tabBarTop || s.coversTabBar === true), `[${w}] in the viewport; last row ${s.lastRowBottom}, tab bar ${s.tabBarTop}, covers it: ${s.coversTabBar}`);
  const after = await p.evaluate(() => ({ y: scrollY, open: !!document.querySelector('.menu-sheet-overlay,.more-sheet-overlay,.nav-more-menu:not([hidden])'), hidden: window.__clicks.filter(([c, x]) => /nav-more-btn/.test(c) && x < 0).length, route: window.__dbg.route, y0: (window.__clicks.find(([c]) => /bottom-tab|nav-more-btn/.test(c)) || [])[2] }));
  ok(!after.open && after.y === after.y0 && !after.hidden && !p.errs.length, `[${w}] closed again, scroll still ${after.y}, no hidden control clicked`); await p.context().close();
}
{ // ── the full More test on the phone: every pick goes through the sheet the reader uses
  const p = await open(); await p.waitForSelector('.toh-strip'); await p.waitForTimeout(1500); const did = await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /run interaction test/i.test(x.textContent)); if (b) b.click(); return b ? b.textContent : null; });
  await p.waitForFunction(() => window.__dbg.interaction && window.__dbg.interaction.more && window.__dbg.interaction.more.picks, null, { timeout: 60000 }).catch(() => {}); const m = (await rep(p)).more || {}; const bad = await p.evaluate(() => window.__clicks.filter(([c, x]) => /nav-more/.test(c) && x < 0).length);
  ok(m.menu === 'sheet-bottom' && m.picks && m.picks.length > 3 && !bad, `"${did}": ${m.menu}, ${(m.picks || []).length} picks, ${bad} clicks on the hidden menu`); await p.context().close();
}
{ // ── the meter
  const p = await open(); await p.waitForSelector('.toh-strip'); await p.waitForTimeout(6000); await p.evaluate(() => scrollTo(0, 900)); await p.waitForTimeout(700);
  const j0 = (await rep(p)).jumps; await p.evaluate(async () => { for (let i = 0; i < 12; i++) { scrollBy(0, 53); await new Promise(r => setTimeout(r, 90)); } }); await p.waitForTimeout(700); const j1 = (await rep(p)).jumps;
  ok(j1 === j0, `a 12-step glide of 53 px: ${j1 - j0} jumps`);
  await p.evaluate(() => { const d = document.createElement('div'); d.style.height = '60px'; document.querySelector('.hub-main').prepend(d); }); await p.waitForTimeout(900); const r = await rep(p);
  ok(r.jumps - j1 === 1 && Math.abs(r.last.px) === 60 && r.last.near, `a 60 px block above the viewport: ${r.jumps - j1} jump ${JSON.stringify(r.last)}`); ok(r.sup === true && typeof r.cls === 'number', `Chromium measures CLS (${r.cls})`); await p.context().close();
}
{ // ── Safari has no layout-shift entries
  const p = await open({ noCls: true }); await p.waitForSelector('.toh-strip'); await p.waitForTimeout(1500); const r = await rep(p); ok(r.cls === null && r.sup === false, `without the entry type: cls ${r.cls}, clsSupported ${r.sup}`);
  ok(await p.evaluate(() => document.body.innerText.includes('not measured (Safari)') || document.body.textContent.includes('not measured (Safari)')), 'the panel says "not measured (Safari)"'); await p.context().close();
}
for (const [w, h] of [[393, 695], [1024, 768]]) { // ── the Voices page, top to bottom, while late blocks arrive
  const p = await open({ w, h, ytMs: 5000, feedMs: 3500 }); await p.evaluate(() => window.__nav('voices')); await p.waitForSelector('.voices-page'); await p.waitForTimeout(400); const j0 = (await rep(p)).jumps, s0 = await p.evaluate(() => performance.now());
  await p.evaluate(async () => { for (let i = 0; i < 60; i++) { scrollBy(0, 53); await new Promise(r => setTimeout(r, 100)); } for (let i = 0; i < 60; i++) { scrollBy(0, -53); await new Promise(r => setTimeout(r, 60)); } }); await p.waitForTimeout(1500);
  const r = await rep(p), sh = await p.evaluate(t => window.__sh.filter(x => x[0] > t), s0), n = await p.locator('.voices-page [data-post]').count();
  console.log(`     [${w}] VOICES: ${r.jumps - j0} jumps, last ${JSON.stringify(r.last)}, ${n} posts, Chromium shifts ${JSON.stringify(sh.slice(0, 8))}`);
  ok(r.jumps - j0 === 0, `[${w}] Voices does not move while late blocks arrive (${r.jumps - j0})`); ok(r.u44 === 0, `[${w}] two-letter post titles: controlsUnder44 ${r.u44}`); await p.context().close();
}
await b.close(); console.log(fail ? `\nFAIL (${fail})` : '\nVOICES HONEST R95: ALL PASS'); process.exit(fail ? 1 : 0);
