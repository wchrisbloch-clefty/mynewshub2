// R76 → R93 → R97 — the startup race: the build this branch started from (BASE_OLD) against the new one (BASE_NEW), on a
// pool shaped like the LIVE one, at 6× CPU throttle, with Safari's yield path. A tap on More every 250 ms from the first
// paint. Same machine, ONE run of 14 counted loads a side, alternating. The rule is in startup-rule.mjs; its false-alarm
// and catch rates come from startup-prove-r97.mjs. Round 10 (BASE_R10, 5 loads) is printed beside it and never fails the run.
//   BASE_OLD=http://localhost:8100 BASE_NEW=http://localhost:8137 BASE_R10=http://localhost:8110 node test/visual/startup-live-r76.test.mjs
// RECORD=1 reads one build only (BASE_OLD), 28 loads a device, no verdict: the input of startup-prove-r97.mjs (OUT=file).
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';
import { installLivePool, livePool } from './livepool.mjs';
import { summary, verdict, drift, KEYS, LOADS as WANT, mid, p95 as p95of } from './startup-rule.mjs';
import { appendFileSync } from 'node:fs';
const SIDES = [['old', process.env.BASE_OLD || 'http://localhost:8100'], ['new', process.env.BASE_NEW || process.env.BASE || 'http://localhost:8137'], ['r10', process.env.BASE_R10 || '']].filter(x => x[1] && (!process.env.RECORD || x[0] === 'old')), OUT = process.env.OUT, THR = +(process.env.THROTTLE || 6), ONLY = process.env.ONLY, LOADS = +(process.env.LOADS || (process.env.RECORD ? 28 : WANT));
let fail = 0; const ok = (c, m) => { if (!c) fail++; console.log((c ? 'PASS ' : 'FAIL ') + m); };
// How fast this machine is right now: fixed neutral work (split, count, lay out) at the same throttle, in its own browser.
// "6x slower" only means something on a machine at its normal speed, and a shared build machine drifts to half of it. So a
// load COUNTS only when this reads <= HOST_OK before and after it (165-205 is normal here; R97: 220 → 300, set from base loads alone, because a slow hour on the shared machine voided 6 of 10; the false-alarm and catch rates were measured WITH it); otherwise it is logged, voided
// and repeated. The rule looks at the machine, never at the result, and the limits do not move.
const HOST_OK = +(process.env.HOST_OK || 300);
async function hostMs() { const hb = await chromium.launch(), hp = await hb.newPage(); await (await hp.context().newCDPSession(hp)).send('Emulation.setCPUThrottlingRate', { rate: THR }); // its own browser: in the app's tab its garbage was collected during startup
  const host = await hp.evaluate(() => { const r = []; for (let k = 0; k < 9; k++) { const t = performance.now(), w = [], m = new Map(); for (let i = 0; i < 30000; i++) w.push(('story ' + (i * 7919 % 9973) + ' Iran chip').toLowerCase().split(/\W+/)); for (const a of w) for (const x of a) m.set(x, (m.get(x) || 0) + 1); document.body.innerHTML = w.slice(0, 1500).map(a => `<p>${a.join(' ')}</p>`).join(''); document.body.offsetHeight; r.push(performance.now() - t); } document.body.innerHTML = ''; return Math.round(r.sort((a, z) => a - z)[4]); }); await hb.close(); return host; }
const b = await chromium.launch({ args: ['--enable-precise-memory-info'] }); const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="270"><rect width="480" height="270" fill="#456"/></svg>';
const MAX = { r10: 5 }, want = side => Math.min(LOADS, MAX[side] || LOADS);
for (const [name, w, h] of [['iPad', 1366, 1024], ['phone', 390, 844]]) {
  if (ONLY && ONLY !== name) continue;
  const got = { old: [], new: [], r10: [] }, voided = { old: 0, new: 0, r10: 0 }, short = { old: 0, new: 0, r10: 0 };
  for (let round = 0; round < LOADS * 3 && SIDES.some(([s]) => got[s].length < want(s)); round++) for (const [side, BASE] of SIDES) {
  if (got[side].length >= want(side)) continue;
  const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: w < 768, hasTouch: true });
  await installRealFixtures(ctx, {}); await installLivePool(ctx); await ctx.route(/img\.example\.com/, r => r.fulfill({ contentType: 'image/svg+xml', body: svg }));
  const pool = livePool({ now: Date.now() }); // a daily reader's profile: 300 read links, 40 saved, follows and searches
  await ctx.addInitScript(({ read, saved }) => { try { if (localStorage.getItem('v26_seeded')) return; const w = (k, v) => localStorage.setItem('v26_' + k, JSON.stringify(v)); w('readLinks', read); w('saved', saved); w('myTopics', ['nvidia', 'fed rate cuts', 'data centers', 'ercot']); w('searchHistory', ['chip export controls', 'permian gas', 'texans injury']); w('seeded', 1); } catch {} },
    { read: pool.slice(0, 300).map(a => a.link), saved: pool.slice(300, 340).map(a => ({ title: a.title, link: a.link, source: a.source, desc: a.desc, pubDate: a.pubDate, cat: a.cat })) });
  const p = await ctx.newPage(); const c = await ctx.newCDPSession(p); if (THR > 1) await c.send('Emulation.setCPUThrottlingRate', { rate: THR });
  const before = await hostMs();
  await p.addInitScript(() => {
    try { delete window.scheduler; Object.defineProperty(window, 'scheduler', { value: undefined, configurable: true }); } catch {}
    window.__taps = []; window.__lf = []; window.__gaps = [];
    { let last = 0, heap = 0; const f = t => { const h = performance.memory ? performance.memory.usedJSHeapSize : 0; if (last && t - last > 200) window.__gaps.push({ at: Math.round(last), ms: Math.round(t - last), freedMB: Math.round((heap - h) / 1e5) / 10 }); last = t; heap = h; if (t < 15000) requestAnimationFrame(f); }; requestAnimationFrame(f); } // R97: every gap over 200 ms; memory given back across it = the browser collected garbage in it
    addEventListener('pointerdown', e => { const h = performance.now(); requestAnimationFrame(() => { const f = performance.now(), m = new MessageChannel(); m.port1.onmessage = () => window.__taps.push({ at: Math.round(e.timeStamp), ms: Math.round(performance.now() - e.timeStamp), wait: Math.round(h - e.timeStamp), frame: Math.round(f - h), draw: Math.round(performance.now() - f) }); m.port2.postMessage(0); }); }, true);
    try { new PerformanceObserver(l => l.getEntries().forEach(e => window.__lf.push({ at: Math.round(e.startTime), ms: Math.round(e.duration), layoutMs: e.styleAndLayoutStart ? Math.round(e.startTime + e.duration - e.styleAndLayoutStart) : 0, s: (e.scripts || []).filter(s => s.duration > 5).sort((a, z) => z.duration - a.duration).map(s => `${s.invoker} ${Math.round(s.duration)}ms ${s.sourceFunctionName}`).slice(0, 5) }))).observe({ type: 'long-animation-frame', buffered: true }); } catch {}
  });
  await p.goto(BASE + '/?debug=1', { waitUntil: 'commit' });
  const sel = w < 768 ? '.bottom-tab[aria-label="More"]' : '.nav-more-btn';
  let r = null; for (let i = 0; i < 20 && !r; i++) { r = await p.locator(sel).first().boundingBox({ timeout: 1000 }).catch(() => null); if (!r) await p.waitForTimeout(50); } if (!r) { ok(false, `[${name} ${side}] the page never showed its More button`); await ctx.close(); continue; } const t0 = Date.now(); let n = 0;
  // Phone: the open sheet covers the tab bar, so every other tap goes to the dimmed area above it (closes the sheet) — never to a page link.
  while (Date.now() - t0 < 9000) { const next = t0 + (++n) * 250, open = w < 768 && await p.evaluate(() => !!document.querySelector('.menu-sheet-overlay')); await p.mouse.click(open ? w / 2 : r.x + r.width / 2, open ? 60 : r.y + r.height / 2).catch(() => {}); const d = next - Date.now(); if (d > 0) await p.waitForTimeout(d); }
  await p.waitForTimeout(3000); await p.waitForFunction(() => Object.keys(window.__dbg.imagesInFeed || {}).length >= 8 && document.querySelectorAll('.toh-strip').length >= 0, null, { timeout: 15000, polling: 500 }).catch(() => {}); await p.waitForTimeout(3000);
  const m = await p.evaluate(() => ({ taps: window.__taps, lf: window.__lf, gaps: window.__gaps, d: JSON.parse(JSON.stringify({ s: window.__dbg.startupSlices, ph: window.__dbg.startupPhases, m: window.__dbg.maxSliceMs, g: window.__dbg.maxFrameGapMs, at: window.__dbg.maxFrameGapAtMs, gaps: window.__dbg.frameGaps, tm: window.__dbg.categoryTiming })), n: Object.values(window.__dbg.imagesInFeed || {}).reduce((a, v) => a + v.total, 0), cats: Object.keys(window.__dbg.imagesInFeed || {}).length, top: (window.__dbg.importance || []).length }));
  const after = await hostMs(), valid = Math.max(before, after) <= HOST_OK;
  const ms = m.taps.map(t => t.ms).sort((a, z) => a - z), p95 = p95of(ms);
  console.log(`[${name} ${side} ${got[side].length + (valid ? 1 : 0)}] ${ms.length} taps · median ${mid(ms)} · p95 ${p95} · max ${ms.at(-1)} · maxSlice ${m.d.m} · maxFrameGap ${m.d.g} @${m.d.at} · pool ${m.n} in ${m.cats} · host ${before}/${after}${valid ? '' : ' · VOID (slow machine)'}`);
  if (process.env.LF) { console.log('  slices', JSON.stringify(m.d.s)); console.log('  phases', JSON.stringify(m.d.ph)); console.log('  long frames', JSON.stringify(m.lf.filter(f => f.ms > 100).sort((a, z) => z.ms - a.ms).slice(0, 6))); }
  for (const g of m.gaps) { const in_ = m.lf.filter(f => f.at < g.at + g.ms && f.at + f.ms > g.at), js = in_.reduce((t, f) => t + f.ms, 0); // R97: what ran in it
    console.log(`  GAP ${g.ms} ms @${g.at} · long frames in it: ${in_.length ? in_.map(f => `${f.ms}ms@${f.at} (layout+paint ${f.layoutMs}) [${f.s.join(' ; ') || 'no script over 5 ms'}]`).join(' | ') : 'none'} · unaccounted ${Math.max(0, g.ms - js)} ms · ${g.freedMB > 1 ? `garbage collection: ${g.freedMB} MB freed` : 'no garbage collection seen'} · slowest phases ${(m.d.ph || []).slice().sort((a, z) => z.maxMs - a.maxMs).slice(0, 3).map(x => `${x.name} ${x.maxMs}`).join(', ')}`); }
  await ctx.close(); if (!valid) { voided[side]++; continue; }
  if (m.n < 1700 || m.cats < 8) short[side]++; // the other categories wait for a quiet moment; a constant tapper can hold them past the reading
  ok(m.top >= 5 && ms.length >= 15 && m.d.m > 0 && m.d.g > 0 && Array.isArray(m.d.ph) && m.d.ph.length >= 6, `[${name} ${side}] load is complete: ${m.top} top stories, ${ms.length} taps, ${(m.d.ph || []).length} phases`);
  const rec = { taps: ms, slice: m.d.m, gap: m.d.g }; got[side].push(rec); if (OUT) appendFileSync(OUT, JSON.stringify({ name, side, ...rec, long: m.gaps }) + '\n'); }
  for (const [s] of SIDES) ok(got[s].length === want(s), `[${name} ${s}] ${got[s].length} of ${want(s)} loads counted · ${voided[s]} voided (slow machine) · ${short[s]} with a short pool`);
  const S = Object.fromEntries(SIDES.map(([s]) => [s, summary(got[s])])); console.log(`\n[${name}] ${KEYS.map(k => k.name).join(' | ')}`); for (const [s] of SIDES) console.log(`  ${s.padEnd(4)} ${KEYS.map(k => S[s][k.id]).join(' | ')} · loads over 250 ms: ${S[s].stutters} · worst load: slice ${S[s].worst.slice}, gap ${S[s].worst.gap}`);
  if (process.env.RECORD) continue;
  for (const v of verdict(S.old, S.new)) ok(v.pass, `[${name}] ${v.name}: old ${v.old} → new ${v.now}${v.pct == null ? '' : ` ms (${v.pct >= 0 ? '+' : ''}${v.pct}%, limit +${v.limit}%)`}`);
  if (S.r10) for (const d of drift(S.r10, S.new)) console.log(`FLAG [${name}] ${d.name}: ${d.now} ms is ${d.pct}% above Round 10 (${d.r10} ms), report only`);
}
await b.close(); console.log(fail ? `\nFAIL (${fail})` : '\nSTARTUP RACE R97: ALL PASS'); process.exit(fail ? 1 : 0);
