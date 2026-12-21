// R39 — first More tap on Home while the og-enrichment queue is active, under 4x CPU throttle.
// ACCEPTANCE: first More open <= 200 ms and maxEventMs <= 100 (the tap's own events: pointerdown..click).
// HONEST: the mock does NOT reproduce the slowness CB sees on the iPad — main measures the same
// (open 10-23 ms, maxEvent 24-48 ms over 5 runs) — so this is a guard, and the unit is NEEDS-DEVICE. Also asserts enrichment is DEFERRED
// (not cancelled) by the menu tap: og results still land after the menu has opened.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';

const BASE = (process.env.BASE || 'http://localhost:8137') + '/?debug=1';
let fail = 0;
const ok = (c, m) => { if (c) console.log('PASS', m); else { fail++; console.log('FAIL', m); } };
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
await installRealFixtures(ctx, { batchStub: true });
let ogCalls = 0;
// Enrichment queue active: every og lookup is slow (600 ms) and returns an image, so the pool is
// still draining (and committing setArts) when the first More tap lands.
await ctx.route(/\/api\/extract\?og=1/, async (route) => {
  ogCalls++;
  await new Promise((r) => setTimeout(r, 600));
  await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ image: 'https://example.com/og-' + ogCalls + '.jpg' }) });
});
await ctx.route(/example\.com\/og-/, (r) => r.fulfill({ status: 200, contentType: 'image/gif', body: Buffer.from('R0lGODlhAQABAAAAACw=', 'base64') }));
const p = await ctx.newPage();
await p.addInitScript(() => {
  window.__evMax = 0;
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) { if (/^(pointerdown|pointerup|mousedown|mouseup|click)$/.test(e.name)) window.__evMax = Math.max(window.__evMax, Math.round(e.duration)); (window.__evList = window.__evList || []).push({ n: e.name, d: Math.round(e.duration), pr: Math.round(e.processingEnd - e.processingStart), dl: Math.round(e.processingStart - e.startTime), t: Math.round(e.startTime) }); } })
    .observe({ type: 'event', durationThreshold: 16, buffered: true }); } catch {}
});
const cdp = await ctx.newCDPSession(p);
await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
await p.goto(BASE, { waitUntil: 'domcontentloaded' });
await p.waitForFunction(() => typeof window.__nav === 'function', { timeout: 20000 }).catch(() => {});
await p.evaluate(() => window.__nav('general')).catch(() => {});
await p.waitForSelector('.nav-more-btn', { timeout: 20000 });
// wait until the enrichment queue is actually running
const t0 = Date.now();
while (ogCalls === 0 && Date.now() - t0 < 20000) await p.waitForTimeout(100);
ok(ogCalls > 0, `enrichment queue active before the tap (${ogCalls} og calls in flight/done)`);
await p.evaluate(() => { window.__evMax = 0; window.__evList = []; });
const callsAtTap = ogCalls;
const tStart = Date.now();
await p.click('.nav-more-btn');
await p.waitForSelector('#nav-more-menu:not([hidden])', { timeout: 5000 });
const openWall = Date.now() - tStart;
await p.waitForTimeout(400);
const m = await p.evaluate(() => ({ open: window.__dbg && window.__dbg.interaction && window.__dbg.interaction['more.open'], ev: window.__evMax, yieldN: window.__dbg && window.__dbg.menuYield && window.__dbg.menuYield.count, list: window.__evList }));
console.log('measured', JSON.stringify({ ...m, openWall, ogCalls, callsAtTap }));
ok(typeof m.open === 'number' && m.open <= 200, `first More open ${m.open} ms <= 200 (4x CPU, queue active)`);
ok(m.ev <= 100, `maxEventMs ${m.ev} <= 100`);
ok(m.yieldN >= 1, 'enrichment pool was asked to yield for the menu');
// deferred, not cancelled: more og calls happen after the yield window
await p.waitForTimeout(3500);
ok(ogCalls > callsAtTap, `enrichment resumed after the menu opened (${callsAtTap} -> ${ogCalls})`);
console.log(`\nMORE-FIRST-TAP-R39 — ${fail} failure(s)`);
console.log(fail ? 'FAIL' : 'ALL PASS');
await browser.close();
process.exit(fail ? 1 : 0);
