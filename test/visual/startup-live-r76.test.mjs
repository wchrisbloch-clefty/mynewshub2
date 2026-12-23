// R76 — the startup freeze, on a pool shaped like the LIVE one, at 6× CPU throttle (an iPad is 4–6× slower than a
// desktop), with Safari's yield path (no scheduler.postTask). A tap on More every 250 ms from the first paint.
// p95 is taken over LOADS page loads per size: one load has 36 taps, so its p95 is just its second-slowest tap.
// Gates (every load): no slice > 50 ms, no frame gap > 250 ms in the first 8 s, p95 tap → feedback ≤ 100 ms.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';
import { installLivePool, livePool } from './livepool.mjs';
const BASE = process.env.BASE || 'http://localhost:4173', THR = +(process.env.THROTTLE || 6), ONLY = process.env.ONLY, LOADS = +(process.env.LOADS || 3);
let fail = 0; const ok = (c, m) => { if (!c) fail++; console.log((c ? 'PASS ' : 'FAIL ') + m); };
// How fast this machine is right now: fixed neutral work (split, count, lay out) at the same throttle, in its own browser.
// "6x slower" only means something on a machine at its normal speed, and a shared build machine drifts to half of it. So a
// load COUNTS only when this reads <= HOST_OK before and after it (165-205 is normal here); otherwise it is logged, voided
// and repeated. The rule looks at the machine, never at the result, and the limits do not move.
const HOST_OK = +(process.env.HOST_OK || 220), MAX_LOADS = 12;
async function hostMs() { const hb = await chromium.launch(), hp = await hb.newPage(); await (await hp.context().newCDPSession(hp)).send('Emulation.setCPUThrottlingRate', { rate: THR }); // its own browser: in the app's tab its garbage was collected during startup
  const host = await hp.evaluate(() => { const r = []; for (let k = 0; k < 9; k++) { const t = performance.now(), w = [], m = new Map(); for (let i = 0; i < 30000; i++) w.push(('story ' + (i * 7919 % 9973) + ' Iran chip').toLowerCase().split(/\W+/)); for (const a of w) for (const x of a) m.set(x, (m.get(x) || 0) + 1); document.body.innerHTML = w.slice(0, 1500).map(a => `<p>${a.join(' ')}</p>`).join(''); document.body.offsetHeight; r.push(performance.now() - t); } document.body.innerHTML = ''; return Math.round(r.sort((a, z) => a - z)[4]); }); await hb.close(); return host; }
const b = await chromium.launch(); const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="270"><rect width="480" height="270" fill="#456"/></svg>';
for (const [name, w, h] of [['iPad', 1366, 1024], ['phone', 390, 844]]) {
  if (ONLY && ONLY !== name) continue;
  const allTaps = []; let good = 0; for (let load = 1; good < LOADS && load <= MAX_LOADS; load++) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: w < 768, hasTouch: true });
  await installRealFixtures(ctx, {}); await installLivePool(ctx); await ctx.route(/img\.example\.com/, r => r.fulfill({ contentType: 'image/svg+xml', body: svg }));
  const pool = livePool({ now: Date.now() }); // a daily reader's profile: 300 read links, 40 saved, follows and searches
  await ctx.addInitScript(({ read, saved }) => { try { if (localStorage.getItem('v26_seeded')) return; const w = (k, v) => localStorage.setItem('v26_' + k, JSON.stringify(v)); w('readLinks', read); w('saved', saved); w('myTopics', ['nvidia', 'fed rate cuts', 'data centers', 'ercot']); w('searchHistory', ['chip export controls', 'permian gas', 'texans injury']); w('seeded', 1); } catch {} },
    { read: pool.slice(0, 300).map(a => a.link), saved: pool.slice(300, 340).map(a => ({ title: a.title, link: a.link, source: a.source, desc: a.desc, pubDate: a.pubDate, cat: a.cat })) });
  const p = await ctx.newPage(); const c = await ctx.newCDPSession(p); if (THR > 1) await c.send('Emulation.setCPUThrottlingRate', { rate: THR });
  const before = await hostMs();
  await p.addInitScript(() => {
    try { delete window.scheduler; Object.defineProperty(window, 'scheduler', { value: undefined, configurable: true }); } catch {}
    window.__taps = []; window.__lf = [];
    addEventListener('pointerdown', e => { const h = performance.now(); requestAnimationFrame(() => { const f = performance.now(), m = new MessageChannel(); m.port1.onmessage = () => window.__taps.push({ at: Math.round(e.timeStamp), ms: Math.round(performance.now() - e.timeStamp), wait: Math.round(h - e.timeStamp), frame: Math.round(f - h), draw: Math.round(performance.now() - f) }); m.port2.postMessage(0); }); }, true);
    try { new PerformanceObserver(l => l.getEntries().forEach(e => window.__lf.push({ at: Math.round(e.startTime), ms: Math.round(e.duration), s: (e.scripts || []).filter(s => s.duration > 15).map(s => `${s.invoker} ${Math.round(s.duration)}ms ${s.sourceFunctionName}`).slice(0, 3) }))).observe({ type: 'long-animation-frame', buffered: true }); } catch {}
  });
  await p.goto(BASE + '/?debug=1', { waitUntil: 'commit' });
  const sel = w < 768 ? '.bottom-tab[aria-label="More"]' : '.nav-more-btn';
  let r = null; for (let i = 0; i < 20 && !r; i++) { r = await p.locator(sel).first().boundingBox({ timeout: 1000 }).catch(() => null); if (!r) await p.waitForTimeout(50); } if (!r) { ok(false, `[${name}] the page never showed its More button`); await ctx.close(); continue; } const t0 = Date.now(); let n = 0;
  // Phone: the open sheet covers the tab bar, so every other tap goes to the dimmed area above it (closes the sheet) — never to a page link.
  while (Date.now() - t0 < 9000) { const next = t0 + (++n) * 250, open = w < 768 && await p.evaluate(() => !!document.querySelector('.menu-sheet-overlay')); await p.mouse.click(open ? w / 2 : r.x + r.width / 2, open ? 60 : r.y + r.height / 2).catch(() => {}); const d = next - Date.now(); if (d > 0) await p.waitForTimeout(d); }
  await p.waitForTimeout(3000); await p.waitForFunction(() => Object.keys(window.__dbg.imagesInFeed || {}).length >= 8 && document.querySelectorAll('.toh-strip').length >= 0, null, { timeout: 15000, polling: 500 }).catch(() => {}); await p.waitForTimeout(3000);
  const m = await p.evaluate(() => ({ taps: window.__taps, lf: window.__lf, d: JSON.parse(JSON.stringify({ s: window.__dbg.startupSlices, ph: window.__dbg.startupPhases, m: window.__dbg.maxSliceMs, g: window.__dbg.maxFrameGapMs, at: window.__dbg.maxFrameGapAtMs, gaps: window.__dbg.frameGaps, tm: window.__dbg.categoryTiming })), n: Object.values(window.__dbg.imagesInFeed || {}).reduce((a, v) => a + v.total, 0), cats: Object.keys(window.__dbg.imagesInFeed || {}).length, top: (window.__dbg.importance || []).length }));
  const after = await hostMs(), valid = Math.max(before, after) <= HOST_OK; if (valid) good++;
  const ms = m.taps.map(t => t.ms).sort((a, z) => a - z), p95 = ms[Math.ceil(ms.length * 0.95) - 1];
  console.log(`[${name} ${THR}x] ${ms.length} taps · median ${ms[ms.length >> 1]} · p95 ${p95} · max ${ms.at(-1)} · maxSlice ${m.d.m} · maxFrameGap ${m.d.g} @${m.d.at} · pool ${m.n} in ${m.cats} · host ${before}/${after}${valid ? '' : ' · VOID (slow machine)'}`);
  console.log('  slices', JSON.stringify(m.d.s)); console.log('  phases', JSON.stringify(m.d.ph)); console.log('  long frames', JSON.stringify(m.lf.filter(f => f.ms > 100).sort((a, z) => z.ms - a.ms).slice(0, +(process.env.LF || 6)))); if (process.env.LF) console.log('  taps', JSON.stringify(m.taps));
  if (!valid) { await ctx.close(); continue; }
  if (!m.top) console.log('  no top stories:', JSON.stringify(await p.evaluate(() => ({ url: location.href, sheet: !!document.querySelector('.menu-sheet-overlay'), strip: document.querySelectorAll('.toh-strip').length, text: (document.querySelector('.hub-main') || document.body).innerText.slice(0, 200), scroll: scrollY }))));
  ok(m.n >= 1700 && m.cats >= 8, `[${name}] live-sized pool: ${m.n} stories in ${m.cats} categories`); ok(m.top >= 5, `[${name}] Top Stories ranked (${m.top})`);
  ok(ms.length >= 15, `[${name}] ${ms.length} taps measured`);
  ok(m.d.m > 0 && m.d.m <= 50, `[${name}] longest slice ${m.d.m} ms <= 50 (${(m.d.s || []).slice().sort((a, z) => z.maxMs - a.maxMs).slice(0, 3).map(x => `${x.cat} ${x.maxMs}`).join(', ')} · ${(m.d.ph || []).slice().sort((a, z) => z.maxMs - a.maxMs).slice(0, 5).map(x => `${x.name} ${Math.round(x.maxMs)}`).join(', ')})`);
  ok(m.d.g > 0 && m.d.g <= 250, `[${name}] longest gap between frames ${m.d.g} ms <= 250`);
  allTaps.push(...ms);
  ok(Array.isArray(m.d.ph) && m.d.ph.length >= 6 && m.d.ph.every(x => x.name && x.n > 0), `[${name}] startupPhases reported (${(m.d.ph || []).length})`);
  await ctx.close(); }
  ok(good === LOADS, `[${name}] ${good} of ${LOADS} loads measured on a machine at normal speed`);
  allTaps.sort((a, z) => a - z); const P95 = allTaps[Math.ceil(allTaps.length * 0.95) - 1];
  console.log(`[${name} ${THR}x] ALL ${allTaps.length} taps: median ${allTaps[allTaps.length >> 1]} · p95 ${P95}`); ok(P95 <= 100, `[${name}] p95 tap to feedback over ${good} loads ${P95} ms <= 100`);
}
await b.close(); console.log(fail ? `\nFAIL (${fail})` : '\nSTARTUP-LIVE R76: ALL PASS'); process.exit(fail ? 1 : 0);
