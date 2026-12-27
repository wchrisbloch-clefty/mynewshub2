// R132 — Home draws once. The booth (Dec 25, build ed457f8) saw "Top now" at the top of Home, then Top Stories, Houston and
// Top Headlines come in above it: movement 0.09–0.11 in four of four loads. Here the wide scan answers first, a small
// category second and News last; then the same visit again. Fails on ed457f8. MOCKED, a live-shaped pool.
//   BASE=http://localhost:8137 node test/visual/home-once-r132.test.mjs
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';
import { livePool, byFeed, FEEDS } from './livepool.mjs';
import { freshTop, packTop, newRows, SAVED_MAX_MS } from '../../src/modules/home-hold/index.js';
import { refreshHeld } from '../../src/modules/stable-list/heldList.js';
const BASE = process.env.BASE || 'http://localhost:8137';
let fail = 0; const ok = (c, m) => { if (!c) fail++; console.log((c ? 'PASS  ' : 'FAIL  ') + m); };
// ── the rules
const S = (t, n = 1) => ({ title: t, link: `https://x.test/${t}`, source: 'Reuters', pubDate: '2026-12-25T00:00:00Z', _members: Array.from({ length: n }, (_, i) => ({ title: `${t}${i || ''}`, link: `https://x.test/${t}${i || ''}`, source: `S${i}` })) }), key = a => a.title;
const p6 = packTop(['a', 'b', 'c'].map(t => S(t)), 1000);
ok(freshTop(p6, 1000 + SAVED_MAX_MS - 1).map(key).join() === 'a,b,c' && !freshTop(p6, 1000 + SAVED_MAX_MS) && !freshTop(p6, 0) && !freshTop(null) && !freshTop({ at: 1, rows: 'x' }, 2), 'saved Top Stories: same order, under 6 hours only, bad data is nothing');
ok(p6.rows[0].pubDate === '2026-12-25T00:00:00Z', 'a saved story keeps its real time');
ok(newRows([S('a', 3), S('b')], [S('a2'), S('b'), S('c')], key).map(key).join() === 'c', 'only a story no row tells counts as new');
const joined = { ...S('a', 1), _members: [...S('a', 3)._members, ...S('b')._members] };
ok(refreshHeld([S('a'), S('b')], [joined, S('c')], key, true).map(key).join() === 'a,b' && refreshHeld([S('a'), S('b')], [joined, S('c')], key, true)[0]._members.length === 4, 'on Home a row on screen is never taken away or swapped; its outlets still count up');
// ── the page
const GEN = new Set(FEEDS.general.map(f => f.url));
const pool = byFeed(livePool()), wide = livePool({ singles: 40 }).filter(a => a.cat === 'general').slice(0, 24).map((a, i) => ({ title: `Wide scan ${i}: ${a.title}`, link: `https://wide.test/${i}`, source: ['Reuters', 'BBC News', 'NPR'][i % 3], pubDate: a.pubDate, desc: a.desc, img: '' }));
const b = await chromium.launch();
async function visit(ctx, wait, { q = '/?debug=1' } = {}) {
  const p = await ctx.newPage(); await p.addInitScript(() => { window.__cls = 0; window.__top = []; window.__set = [];
    new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: 'layout-shift', buffered: true });
    const f = () => { const now = document.querySelector('.home-topnow, .home-latest, .home-feed .th-mod, .home-feed [data-houston-local]'), strip = document.querySelector('.toh-strip'); if (now && !strip) window.__top.push(Math.round(performance.now())); const t = [...document.querySelectorAll('.toh-title,.toh-text-title,.toh-compact-title')].map(e => e.textContent).join('|'); if (t && t !== window.__set.at(-1)) window.__set.push(t); if (t && !window.__first) window.__first = Math.round(performance.now()); requestAnimationFrame(f); }; requestAnimationFrame(f); });
  await p.goto(BASE + q, { waitUntil: 'commit' }); await p.waitForTimeout(wait);
  return { p, r: await p.evaluate(() => ({ cls: +window.__cls.toFixed(4), top: window.__top.length, set: window.__set, first: window.__first, jumps: (window.__dbg || {}).scrollJumps, pill: (document.querySelector('.new-stories-pill') || {}).textContent, below: !!document.querySelector('.home-latest'), skel: !!document.querySelector('.hs-skel') })) };
}
async function ctxOf(w, { news = 2200, small = 300, dead = false } = {}) {
  const ctx = await b.newContext({ viewport: { width: w, height: w === 393 ? 852 : 900 }, isMobile: w === 393, hasTouch: w === 393 }), knob = { news };
  await installRealFixtures(ctx, {});
  await ctx.route('**/api/feed**', async r => { const urls = r.request().method() === 'POST' ? JSON.parse(r.request().postData()).urls : [new URL(r.request().url()).searchParams.get('url')];
    const isNews = urls.some(u => GEN.has(u)); await new Promise(z => setTimeout(z, isNews ? knob.news : small));
    const res = urls.map(u => ({ url: u, items: dead && isNews ? [] : (pool.get(u) || []).map(({ cat, source, ...x }) => x), status: 200 })); // eslint-disable-line no-unused-vars
    return r.fulfill({ json: r.request().method() === 'POST' ? { results: res } : res[0] }).catch(() => {}); });
  await ctx.route('**/api/discover**', async r => { if (r.request().method() !== 'POST') return r.fallback(); await new Promise(z => setTimeout(z, 250)); return r.fulfill({ json: { items: wide } }).catch(() => {}); });
  return { ctx, knob };
}
await Promise.all([393, 500].map(async w => {
  const { ctx } = await ctxOf(w), a = await visit(ctx, 6500); await a.p.close();
  ok(a.r.top === 0, `[${w}] first visit: nothing is drawn where Top Stories belongs ("Top now" was, ${a.r.top} frames)`);
  ok(a.r.cls <= 0.01, `[${w}] first visit: movement ${a.r.cls}`); ok(a.r.set.length === 1 && a.r.set[0].split('|').length >= 5, `[${w}] first visit: Top Stories are drawn once (${a.r.set.length})`);
  const c = await visit(ctx, 6500); ok(c.r.cls === 0, `[${w}] return visit: movement ${c.r.cls}`);
  ok(c.r.first < 1500 && c.r.set.length === 1, `[${w}] return visit: headlines at ${c.r.first} ms, before News, and never swapped (${c.r.set.length})`); ok(c.r.below && !c.r.skel, `[${w}] return visit: the rest came in below`);
  ok(c.r.jumps === 0, `[${w}] debug box: content jumps ${c.r.jumps} on a still page`); await c.p.close();
  // something new since the save: it waits behind the button, and a tap brings it
  const d = await ctx.newPage(); await d.goto(BASE + '/robots.txt').catch(() => {}); await d.evaluate(() => { const r = JSON.parse(localStorage.getItem('v26_homeTop')); if (!r) return; r.rows[1] = { ...r.rows[1], title: 'An older story that has left the list', link: 'https://old.test/1', _members: [] }; localStorage.setItem('v26_homeTop', JSON.stringify(r)); }); await d.close();
  const e = await visit(ctx, 6500); ok(e.r.set.length === 1 && /An older story/.test(e.r.set[0]) && /new stor/.test(e.r.pill || ''), `[${w}] a new Top Story waits behind the button ("${(e.r.pill || '').trim()}")`);
  await e.p.click('.new-stories-pill', { timeout: 1000 }).catch(() => {}); await e.p.waitForTimeout(1500); ok(!(await e.p.evaluate(() => [...document.querySelectorAll('.toh-strip')].map(x => x.textContent).join())).includes('An older story'), `[${w}] …and a tap shows it`);
  await ctx.close();
}));
{ // News is missing for longer than 6 s
  const { ctx } = await ctxOf(500, { news: 9500 }), a = await visit(ctx, 13500); ok(a.r.first > 5800 && a.r.first < 8500 && a.r.set.length === 1 && a.r.cls <= 0.01 && a.r.top === 0, `News late (9.5 s): the other pages' Top Stories at ${a.r.first} ms, not swapped later (${a.r.set.length}), movement ${a.r.cls}`); ok(a.r.below && a.r.pill, `…News then fills in below, its own Top Stories behind "${(a.r.pill || '').trim()}"`); await ctx.close(); }
{ // News never comes
  const { ctx } = await ctxOf(500, { news: 800, dead: true }), a = await visit(ctx, 9000); ok(a.r.top === 0 && !a.r.skel && a.r.set.length === 1 && a.r.cls <= 0.01, `News empty: after 6 s the page shows what there is, once, Top Stories first (movement ${a.r.cls})`); await ctx.close(); }
{ // the counter sees what the booth saw
  const p = await b.newPage({ viewport: { width: 500, height: 900 } }); const { readFileSync } = await import('node:fs'); await p.setContent('<main><div id="slot"></div><section class="home-topnow" style="height:1800px"></section></main>');
  await p.addScriptTag({ type: 'module', content: readFileSync(new URL('../../src/modules/debug/moved.js', import.meta.url), 'utf8').replace(/export function/, 'window.__w = function').replace(/^export /gm, '') });
  const n = await p.evaluate(async () => { const z = ms => new Promise(r => setTimeout(r, ms)), d = { scrollJumps: 0 }, s = document.querySelector('.home-topnow'), fill = t => { s.innerHTML = Array.from({ length: 30 }, (_, i) => `<p style="height:40px">${t} ${i}</p>`).join(''); }; fill('old'); const stop = window.__w(d); await z(700); document.getElementById('slot').style.height = '1200px'; fill('new'); await z(700); stop(); return d; });
  ok(n.scrollJumps === 1 && Math.abs(n.lastShift.px - 1200) < 20, `content jumps counts Top Stories landing above "Top now" while its rows are replaced (${n.scrollJumps}, ${(n.lastShift || {}).px} px)`); await p.close(); }
await b.close(); console.log(fail ? `\nFAIL (${fail})` : '\nHOME ONCE R132: ALL PASS'); process.exit(fail ? 1 : 0);
