// R109–R114 on the page: rows line up at four widths, /trending and /radar are pages, nothing jumps at 1040, a channel that
// does not exist is named in Sources, soft forms stay out of the lead spots. Real browser; feeds and names MOCKED.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';
import { installLivePool } from './livepool.mjs';
let fail = 0; const ok = (c, m) => { if (!c) fail++; console.log((c ? 'PASS ' : 'FAIL ') + m); };
const BASE = process.env.BASE || 'http://localhost:8137', b = await chromium.launch(), iso = h => new Date(Date.now() - h * 36e5).toISOString();
const PX = Buffer.from('R0lGODlhAQABAIAAAP///wAAACwAAAAAAQABAAACAkQBADs=', 'base64');
async function open(path, w, { pool = false, fix = {}, ls = {}, init, hold = 0, h = 852 } = {}) {
  const c = await b.newContext({ viewport: { width: w, height: h }, isMobile: w < 768, hasTouch: w < 1024 }), p = await c.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(String(e)));
  await installRealFixtures(c, { distinctImages: true, houston: true, ...fix }); if (pool) await installLivePool(c); await c.route(/img\.example\.com/, r => r.fulfill({ status: 200, contentType: 'image/gif', body: PX }));
  if (hold) await c.route(/site\.api\.espn|\/api\/scores/, async r => { await new Promise(x => setTimeout(x, hold)); return r.fallback(); });
  await p.addInitScript(o => { if (sessionStorage.k) return; sessionStorage.k = 1; for (const k in o) localStorage.setItem('v26_' + k, JSON.stringify(o[k])); }, ls); if (init) await p.addInitScript(init);
  await p.goto(BASE + path, { waitUntil: 'domcontentloaded' }); return p;
}
const jobs = [];
// R110: two lines at most, their room always kept, every row's parts start at the same place
for (const w of [360, 393, 820, 1366]) jobs.push(async () => {
  const p = await open('/?debug=1', w, { pool: true }); await p.waitForFunction(() => document.querySelectorAll('.tv2-strip-rows > .tv2-row').length >= 5, null, { timeout: 45000 }).catch(() => {}); await p.waitForTimeout(800);
  const r = await p.evaluate(() => [...document.querySelectorAll('.tv2-strip-rows > .tv2-row')].filter(e => e.offsetParent).map(e => { const t = e.querySelector('.tv2-row-term'), x = t.getBoundingClientRect(), c = e.querySelector('.tv2-row-ctx').getBoundingClientRect(), R = e.getBoundingClientRect(), lh = parseFloat(getComputedStyle(t).lineHeight); return { h: Math.round(R.height), left: Math.round(x.left - R.left), th: x.height / lh, gap: Math.round(c.top - x.bottom), text: t.textContent, over: x.right > innerWidth }; }));
  const same = k => new Set(r.map(x => x[k])).size === 1;
  ok(r.length >= 5 && same('left') && same('gap') && r.every(x => [1, 2].some(n => Math.abs(x.th - n) < 0.08) && !x.over), `${w}: ${r.length} Trending rows line up, each as tall as its own label, one or two lines (R121: ${r.map(x => x.h).join(' ')} px)`);
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth) && !p.errs.length, `${w}: no sideways scroll, no error ${p.errs[0] || ''}`); await p.context().close(); });
// R112-1
for (const w of [393, 1024]) jobs.push(async () => { for (const [path, sel] of [['trending', '.tv2-page, .trending-page'], ['radar', '.radar-page, .radar-row, .radar']]) {
  const p = await open('/' + path, w, { pool: true }); const there = () => p.waitForSelector(sel, { timeout: 20000 }).then(() => true, () => false);
  const a = await there(); await p.reload({ waitUntil: 'domcontentloaded' }); const again = await there(), url = new URL(p.url()).pathname;
  const bar = await p.evaluate(() => { const n = document.querySelector('.bottom-tabs'); return !n || !n.offsetParent && getComputedStyle(n).position !== 'fixed' || getComputedStyle(n).display === 'none' ? null : [...n.querySelectorAll('[aria-current="page"]')].map(x => x.textContent).join(); });
  ok(a && again && url === '/' + path, `${w}: /${path} opens and reloads as itself`);
  if (w < 768) { ok(bar === '', `${w}: the bottom bar does not claim to be on Home (${bar})`); await p.click('.bottom-tab[aria-label="Home"]'); await p.waitForFunction(() => location.pathname === '/general', null, { timeout: 8000 }).catch(() => {}); await p.goBack(); ok(await there(), `${w}: Home in the bar, then back → /${path}`); }
  await p.context().close(); } });
// R112-4: the scores band keeps its room; 1040 is in the list for good
const SHIFT = () => { window.__s = []; new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__s.push({ v: e.value, big: Math.max(0, ...e.sources.map(s => (s.previousRect.height && s.currentRect.height ? Math.abs(s.currentRect.y - s.previousRect.y) : 0))) }); }).observe({ type: 'layout-shift', buffered: true }); };
for (const w of [1040, 1366]) jobs.push(async () => { const p = await open('/', w, { init: SHIFT, hold: 1200 });
  const ys = []; for (let i = 0; i < 40; i++) { const y = await p.evaluate(() => { const g = document.querySelector('.page-grid'), s = document.querySelector('.home-scores-band'); return g && s ? Math.round(g.getBoundingClientRect().top - s.getBoundingClientRect().top) : null; }).catch(() => null); if (y !== null) ys.push(y); await p.waitForTimeout(120); }
  const had = await p.$$eval('.home-scores-band .score-tile-when, .home-scores-band .score-tile-lg', e => e.length); ok(had > 2 && Math.max(...ys) - Math.min(...ys) <= 1, `${w}: the page stays put when the scores land (${Math.min(...ys)}–${Math.max(...ys)} px below the band's top)`); await p.context().close(); });
jobs.push(async () => { const p = await open('/', 1040, { init: SHIFT, hold: 1200, fix: { noScores: true } }); await p.waitForTimeout(5000); const t = await p.$eval('.home-scores-band', e => e.innerText.trim()).catch(() => ''); await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForTimeout(3000); const h = await p.$eval('.home-scores-band', e => e.getBoundingClientRect().height).catch(() => 0); ok(/No games right now/.test(t) && h < 2, `no games: says so once, and keeps no room on the next visit ("${t}", ${h} px)`); await p.context().close(); });
// R114-4
jobs.push(async () => { const V = (n, h) => ({ id: 'person:' + n.toLowerCase().replace(/ /g, '-'), type: 'person', name: n, category: 'general', handles: h, status: 'confirmed' });
  const c = await open('/sources', 393, { ls: { voices: [V('Rolf Example', { youtube: 'rolf-gone' }), V('Nia Example', { youtube: 'nia-gone', x: 'nia' })] } }); await c.route(/kind=voice-youtube/, r => r.fulfill({ json: { voices: Object.fromEntries(['rolf-gone', 'nia-gone'].map(h => [h, { ok: false, channelId: null, posts: [], reason: 'channel page 404', code: 'not-found' }])) } })); await c.reload({ waitUntil: 'domcontentloaded' });
  await c.waitForSelector('.sources-gone', { timeout: 30000 }).catch(() => {}); const t = await c.$$eval('.sources-gone .source-row', e => e.map(x => x.innerText.replace(/\s+/g, ' '))); ok(t.length === 2 && t.every(x => /not found Remove/.test(x)), `Sources names it: ${t.join(' | ')}`);
  const tall = await c.$$eval('.sources-gone button', e => Math.min(...e.map(x => x.getBoundingClientRect().height))); ok(tall >= 44, `Remove is ${tall} px tall`);
  for (let i = 0; i < 2; i++) { await c.click('.sources-gone button').catch(() => {}); await c.waitForTimeout(300); }
  const v = await c.evaluate(() => JSON.parse(localStorage.getItem('v26_voices'))); ok(v.length === 1 && v[0].handles.x === 'nia' && !v[0].handles.youtube && !(await c.$('.sources-gone')), 'Remove drops the channel; a voice with another handle stays'); await c.context().close(); });
// R109
const PJM = "PJM's capacity shortfall more than doubles to 16.3GW amid surging data center demand", SOFT = ['Can FuelCell Energy Turn Its $4B Backlog Into Revenue Growth?', 'Bloom Energy (BE) Stock Could Be 34% Below Fair Value After Recent Pullback', 'Evening Wire: Clint Eastwood Passes Away & Xmas Snowstorm Rages | 12.23.26', 'The Morning Risk Report: Banks Brace for New Sanctions Rules', 'Imperial Brands Minded to Accept Takeover Bid | The Pulse 12/24/2026', '[AINews] Agent Oversight at Scale', 'Out now: The End of Year Supplement 2026', "From 'Home Alone' to 'The Santa Clause,' what Christmas movies reveal about an insurance gap"];
jobs.push(async () => { const items = [...SOFT.map((title, i) => ({ title, link: 'https://ex.com/soft/' + i, pubDate: iso(0.05 + i * 0.02), img: '', desc: title })), { title: PJM, link: 'https://ex.com/pjm', pubDate: iso(3), img: '', desc: 'Grid operator PJM said its shortfall grew.' }];
  const p = await open('/bloom', 1366, { fix: { extraItems: { bloom: items } } }); await p.waitForSelector('.toh-strip', { timeout: 30000 }).catch(() => {}); await p.waitForTimeout(3500);
  const top = await p.$$eval('.toh-strip', e => e.map(x => x.innerText).join('\n')), th = await p.$$eval('[class*="th-row"], [class*="th-title"]', e => e.map(x => x.innerText).join('\n')); const flat = s => s.toLowerCase();
  const bad = SOFT.filter(t => flat(top + th).includes(flat(t).slice(0, 40))); ok(flat(top).includes(flat(PJM).slice(0, 40)), 'the PJM story is in Energy Top Stories'); ok(top.length > 100 && !bad.length, `none of the eight soft forms leads Energy ${bad.join(' / ')}`); await p.context().close(); });
let i = 0; await Promise.all(Array.from({ length: 3 }, async () => { while (i < jobs.length) { const j = jobs[i++]; try { await j(); } catch (e) { ok(false, String(e).slice(0, 200)); } } })); await b.close();
console.log(fail ? `\nFAIL (${fail})` : '\nPAGES R112: ALL PASS'); process.exit(fail ? 1 : 0);
