// R68 — the page must answer taps WHILE it starts up (live iPad: first More open 889 ms, behind ~5 s of serial
// per-category work). ~2,000 extra stories, a tap on More every 250 ms from the first header paint.
// THROTTLE=4 re-runs it on an emulated slow device (reported, not gated: shared CI cores make it noisy).
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';
import { bigPool } from './bigpool.mjs';
const BASE = process.env.BASE || 'http://localhost:4173', THR = +(process.env.THROTTLE || 1), GATE = THR === 1;
let fail = 0; const ok = (c, m) => { if (!c && GATE) fail++; console.log((c ? 'PASS' : GATE ? 'FAIL' : 'INFO') + ' ' + m); };
const b = await chromium.launch();
for (const [w, h] of [[1366, 1024], [390, 844]]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: w < 768, hasTouch: true });
  await installRealFixtures(ctx, { distinctImages: true, delayMax: 120, extraItems: bigPool() });
  const p = await ctx.newPage(); const c = await ctx.newCDPSession(p); if (THR > 1) await c.send('Emulation.setCPUThrottlingRate', { rate: THR });
  await p.addInitScript(() => {
    window.__taps = []; window.__ev = [];
    addEventListener('pointerdown', e => { requestAnimationFrame(() => { const m = new MessageChannel(); m.port1.onmessage = () => window.__taps.push({ at: Math.round(e.timeStamp), ms: Math.round(performance.now() - e.timeStamp) }); m.port2.postMessage(0); }); }, true);
    new PerformanceObserver(l => l.getEntries().forEach(e => window.__ev.push([e.name, Math.round(e.duration)]))).observe({ type: 'event', durationThreshold: 16, buffered: true });
  });
  await p.goto(BASE + '/?debug=1', { waitUntil: 'commit' });
  const sel = w < 768 ? '.bottom-tab[aria-label="More"]' : '.nav-more-btn';
  let r = null; for (let i = 0; i < 100 && !r; i++) { r = await p.locator(sel).first().boundingBox({ timeout: 5000 }).catch(() => null); if (!r) await p.waitForTimeout(50); } const t0 = Date.now(); let n = 0;
  while (Date.now() - t0 < 7000) { const next = t0 + (++n) * 250; await p.mouse.click(r.x + r.width / 2, r.y + r.height / 2).catch(() => {}); const d = next - Date.now(); if (d > 0) await p.waitForTimeout(d); }
  await p.waitForTimeout(1500);
  const m = await p.evaluate(() => ({ taps: window.__taps, ev: window.__ev, d: window.__dbg, n: Object.values(window.__dbg.imagesInFeed || {}).reduce((a, v) => a + v.total, 0) }));
  const ms = m.taps.map(t => t.ms).sort((a, z) => a - z), p95 = ms[Math.ceil(ms.length * 0.95) - 1], maxEv = Math.max(0, ...m.ev.filter(e => /pointer|click|mouse/.test(e[0])).map(e => e[1]));
  console.log(`[${w} ${THR}x] ${ms.length} taps · median ${ms[ms.length >> 1]} · p95 ${p95} · max ${ms.at(-1)} · maxEvent ${maxEv} · maxSlice ${m.d.maxSliceMs} · maxFrameGap ${m.d.maxFrameGapMs} · pool ${m.n}`);
  console.log('  slices', JSON.stringify(m.d.startupSlices)); console.log('  slowest taps', JSON.stringify(m.taps.slice().sort((a, z) => z.ms - a.ms).slice(0, 4)));
  ok(ms.length >= 15, `[${w}] ${ms.length} taps measured during startup`);
  ok(m.d.maxSliceMs != null && m.d.maxSliceMs <= 50, `[${w}] longest startup slice ${m.d.maxSliceMs} ms <= 50`);
  ok(p95 <= 100, `[${w}] p95 tap to feedback ${p95} ms <= 100`);
  ok(maxEv <= 150, `[${w}] slowest single event ${maxEv} ms <= 150`);
  ok(m.d.maxFrameGapMs > 0 && Array.isArray(m.d.startupSlices) && m.d.startupSlices.length > 5, `[${w}] report fields present`);
  const feed = await p.evaluate(() => (window.__dbg.layout || {})); ok(feed.latest > 0, `[${w}] the feed below the top sections has rows (${feed.latest})`);
  // opening / closing More never re-renders the page behind it
  await p.waitForTimeout(3000); const rr = () => p.evaluate(() => (window.__dbg.renders || {}).FeedPage || 0);
  const quiet = async () => { let a = await rr(); for (let i = 0; i < 20; i++) { await p.waitForTimeout(700); const z = await rr(); if (z === a) return a; a = z; } return a; };
  const before = await quiet(); const T = Date.now(); for (let i = 0; i < 4; i++) { await p.mouse.click(r.x + r.width / 2, r.y + r.height / 2); await p.waitForTimeout(120); }
  const after = await rr(); ok(after === before, `[${w}] More opened/closed 2x in ${Date.now() - T} ms: ${after - before} FeedPage renders`);
  await ctx.close();
}
await b.close(); console.log(fail ? `\nFAIL (${fail})` : '\nSTARTUP-TAPS R68: ALL PASS'); process.exit(fail ? 1 : 0);
