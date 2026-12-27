// R136 — a widely covered tech story reaches AI & Tech's Top Stories. The booth (Dec 27, build 0936b84) saw six "Single
// source" rows there while Trending, on the same page, had the Orlando Health attack at 3 outlets. Fails on 0936b84.
//   BASE=http://localhost:8137 LOADS=2 node test/visual/tech-wide-r136.test.mjs     MOCKED, real headlines
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';
import { techPool, installPool, ARTEX, LONE } from './techpool.mjs';
const BASE = process.env.BASE || 'http://localhost:8137', LOADS = +(process.env.LOADS || 2), SLOW = +(process.env.SLOW || 1);
let fail = 0; const ok = (c, m) => { if (!c) fail++; console.log((c ? 'PASS  ' : 'FAIL  ') + m); };
const { storiesAcross, joinRows, wideFirst, settled } = await import('../../src/modules/top-stories/across.js').catch(() => ({}));
const { drain } = await import('../../src/modules/perf/sliced.js');
// ── the rules
if (!storiesAcross) ok(false, 'there is no count across sections'); else {
  const now = Date.now(), A = (title, source, min, cat = 'tech') => ({ title, source, cat, link: `https://x.test/${encodeURIComponent(title + source)}`, pubDate: new Date(now - min * 6e4).toISOString() });
  const make = (a, m) => ({ ...a, importance: 100 - (now - new Date(a.pubDate)) / 6e6, _impParts: { outlets: 1 }, _members: m || [a] });
  const run = (items, arts, may = () => true) => drain(joinRows({ rows: items.map(a => make(a)), items, arts, cat: 'tech', make, may, now }));
  const one = A(ARTEX, 'Bloomberg', 17), two = [A('Orlando Health hit by cyberattack built with ARTEX', 'CNN', 48, 'general'), A('What we know about ARTEX, the tool behind the Orlando Health attack', 'NBC News', 95, 'general')], lone = LONE.map((t, i) => A(t, ['Wired', 'TechCrunch', 'Simon Willison'][i], 25 + i));
  const r = run([one, ...lone], { general: two });
  ok(r.length === 4 && r.find(x => x.title === ARTEX)._impParts.outlets === 3, `three outlets, two of them in News: ${r.find(x => x.title === ARTEX)._impParts.outlets}`);
  ok(wideFirst([...lone.map(a => make(a)), r.find(x => x.title === ARTEX)], now)[0].title === ARTEX, 'it stands before every one-outlet story');
  ok(run([one, ...lone], { general: two.map(a => ({ ...a, source: 'ZeroHedge' })) }).every(x => x._impParts.outlets < 2), 'an Alt view outlet is not counted');
  ok(run([one, ...lone], { general: two }, () => false).every(x => x._impParts.outlets < 2), 'a story the lane rule keeps out stays out');
  const soft = A('Opinion: The Orlando Health ARTEX attack was inevitable', 'Wired', 10); ok(!run([soft, ...lone], { general: two }).some(x => x.title === soft.title && x._impParts.outlets > 1), 'an opinion piece never leads the joined story');
  const old = A(ARTEX, 'Bloomberg', 13 * 60); ok(run([old, ...lone], { general: two.map(a => ({ ...a, pubDate: old.pubDate })) }).every(x => x._impParts.outlets < 2), 'a story over twelve hours old is left as it was');
  const hq = ['Red Cross board backs sale of national headquarters', 'Red Cross agrees to sell its landmark headquarters', 'Red Cross to sell historic Washington headquarters'].map((t, i) => A(t, ['Reuters', 'CNN', 'NPR'][i], 60 + i, 'general'));
  ok(run([A('Red Cross questions data center power plan', 'Wired', 20), ...lone], { general: hq }).every(x => x._impParts.outlets < 2), 'one shared name ("Red Cross") does not join two stories');
  const rc = ['Red Cross questions data center power plan', 'Red Cross delays school lunch funding', 'Red Cross to sell its landmark headquarters'].map((t, i) => A(t, ['Wired', 'The Verge', 'Bloomberg'][i], 20 + i)); ok(run([...rc, ...lone], {}).every(x => x._impParts.outlets < 2), 'three stories about one name, all on the page: three one-outlet rows');
  const wait = async (f, t = Date.now()) => { await settled(f); return Date.now() - t; };
  ok(await wait(() => ({ others: 9 })) < 20 && await wait(() => ({ scan: true })) < 20, 'coming from another page, or with the scan in, nothing waits'); const w = await wait(() => ({ feeds: 1 })); ok(w >= 1500 && w < 1700, `no scan: drawn after ${w} ms`);
  ok(run(lone, { general: two }).length === 3, 'a story no tech outlet tells does not come in from another section');
}
// ── the page. Its header row is counted apart: "1 source unavailable" appearing beside Listen scores up to 0.006 on the live
// build too (Round 18 lists it); every other element has to stay at 0.
const b = await chromium.launch();
const wide = [['Orlando Health says hackers used ARTEX to get in', 'Reuters', 60], ['Hospital system Orlando Health recovering after ARTEX attack', 'NPR', 80]].map(([title, source, m], i) => ({ title, source, link: `https://wide.example/${i}`, pubDate: new Date(Date.now() - m * 6e4).toISOString(), desc: '', img: '' }));
async function load(w, how, opt = {}) {
  const ctx = await b.newContext({ viewport: { width: w, height: w === 393 ? 852 : 900 }, isMobile: w === 393, hasTouch: w === 393 }); await installRealFixtures(ctx, {}); await installPool(ctx, techPool(), opt);
  const p = await ctx.newPage(); if (SLOW > 1) await (await ctx.newCDPSession(p)).send('Emulation.setCPUThrottlingRate', { rate: SLOW });
  await p.addInitScript(() => { window.__cls = 0; window.__set = []; new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) { const src = e.sources || []; if (src.length && src.every(s => s.node && s.node.closest && s.node.closest('.page-header-row'))) { window.__head = (window.__head || 0) + e.value; continue; } window.__cls += e.value; (window.__what ||= []).push(`${e.value.toFixed(4)} ${(e.sources || []).map(s => `${(s.node && (s.node.className || s.node.nodeName)) || '?'} y${Math.round(s.previousRect.y)}→${Math.round(s.currentRect.y)}`).join(', ')}`); } }).observe({ type: 'layout-shift', buffered: true });
    const f = () => { if (/tech/.test(location.pathname)) { const t = [...document.querySelectorAll('.toh-title,.toh-text-title,.toh-compact-title')].map(e => e.textContent).join('|'); if (t && t !== window.__set.at(-1)) window.__set.push(t); if (t && !window.__first) window.__first = performance.now(); } requestAnimationFrame(f); }; requestAnimationFrame(f); });
  const reqs = []; p.on('request', r => { if (/\/api\//.test(r.url())) reqs.push(r.url()); });
  await p.goto(`${BASE}${how === 'direct' ? '/tech' : '/'}?debug=1`, { waitUntil: 'commit' });
  let tap = 0; if (how !== 'direct') { await p.waitForSelector('.home-latest', { timeout: 20000 }); await p.waitForTimeout(1500 * SLOW); tap = await p.evaluate(() => { window.__cls = 0; window.__head = 0; window.__what = []; const a = [...document.querySelectorAll('button')].find(e => e.textContent === 'AI & Tech' && e.tabIndex >= 0 && e.getClientRects().length); const t = performance.now(); a.click(); return t; }); }
  await p.waitForFunction(() => window.__first, null, { timeout: 25000 }).catch(() => {}); await p.waitForTimeout(1500 * SLOW); // a busy machine may need longer to draw
  const r = await p.evaluate(() => ({ cls: +window.__cls.toFixed(4), head: +(window.__head || 0).toFixed(4), what: (window.__what || []).join(' | '), set: window.__set, first: Math.round(window.__first), rows: [...document.querySelectorAll('.toh-strip [data-outlets]')].map(e => [e.dataset.outlets, e.textContent]), trend: [...document.querySelectorAll('.tv2-row')].map(e => e.textContent), jumps: (window.__dbg || {}).scrollJumps }));
  r.wait = Math.round(r.first - tap); r.reqs = reqs.length; r.p = p; r.ctx = ctx; return r;
}
const jobs = [393, 500, 1280].flatMap(w => ['home', 'direct'].flatMap(how => Array.from({ length: w > 500 ? Math.max(6, LOADS) : LOADS }, (_, i) => [w, how, i]))), still = {};
await Promise.all([0, 1, 2].map(async () => { for (let j; (j = jobs.shift());) { const [w, how, i] = j;
  // direct: AI & Tech answers last, as slow feeds do, so the other sections are there when it is ranked
  const r = await load(w, how, how === 'direct' ? { ms: c => c === 'tech' ? 2600 : 150 } : {});
  const top = (r.set.at(-1) || '').split('|'), tag = `[${w} ${how} ${i + 1}]`;
  if (i === 0) { const at = top.indexOf(ARTEX); ok(at >= 0 && at < 2 && (r.rows[at] || [])[0] === '3', `${tag} ARTEX is number ${at + 1} with ${(r.rows[at] || []).join(' ')} (top: "${top[0].slice(0, 50)}")`);
    ok(top.slice(0, 2).some(t => /chip export/.test(t)) && !LONE.some(t => top.slice(0, 2).includes(t)), `${tag} the two widely covered stories stand before the one-outlet pieces (${r.rows.map(x => x[0]).join()})`);
    const tr = r.trend.filter(t => /chip export controls/i.test(t))[0] || '', row = r.rows[top.findIndex(t => /chip export/.test(t))] || []; ok(!tr || new RegExp(`\\b${row[0]} outlets`).test(tr), `${tag} the row and Trending say the same number (${row[0]}; "${tr.slice(0, 60)}")`); }
  ok(r.set.length === 1 && r.cls <= (w > 500 ? 0.02 : 0) && !r.jumps, `${tag} drawn once (${r.set.length}), movement ${r.cls}, jumps ${r.jumps}, headlines after ${r.wait} ms${r.cls > 0.005 || r.cls && w < 501 ? ' — ' + r.what : ''}`); const c = still[`${w} ${how}`] ||= { loads: 0, moved: 0, max: 0, head: 0, waits: [] }; c.loads++; c.moved += r.cls > 0; c.max = Math.max(c.max, r.cls); c.head = Math.max(c.head, r.head); c.waits.push(r.wait); await r.ctx.close();
} }));
for (const [k, c] of Object.entries(still)) console.log(`    ${k}: ${c.moved} of ${c.loads} loads moved, largest ${c.max}, header row ${c.head}, headlines after ${c.waits.sort((x, y) => x - y)[c.waits.length >> 1]} ms (median)`);
{ // the wide scan answers after the page is drawn: the rows stay, a refresh brings the count
  const r = await load(393, 'direct', { ms: () => 100, wide, scan: 6000 }); await r.p.waitForTimeout(2500); ok(r.set.length === 1 && r.cls === 0, `a later count swaps nothing (${r.set.length} set, movement ${r.cls})`);
  await r.p.evaluate(() => window.__loadCat('tech')); await r.p.waitForTimeout(2500 * SLOW); const s = await r.p.evaluate(() => window.__set.at(-1).split('|')[0]); ok(/ARTEX/.test(s) || /chip export/.test(s) && /ARTEX/.test(await r.p.evaluate(() => window.__set.at(-1).split('|')[1])), `after a refresh the story is in the first two ("${s.slice(0, 40)}")`); await r.ctx.close(); }
{ // the wide scan answers a second after the feeds: the page waits for it, and draws once
  const r = await load(500, 'direct', { ms: () => 100, wide, scan: 1100 }), top = (r.set[0] || '').split('|'); ok(r.set.length === 1 && r.cls === 0 && top.slice(0, 2).some(t => /ARTEX/.test(t)), `opened straight on AI & Tech: the scan's outlets are counted in the first drawing (after ${r.wait} ms, movement ${r.cls})`); await r.ctx.close(); }
await b.close(); console.log(fail ? `\nFAIL (${fail})` : '\nTECH WIDE R136: ALL PASS'); process.exit(fail ? 1 : 0);
