// R59 — Home "More" COLD first open (live iPad: 1,732 ms, maxEventMs 1,672; other pages 25-28 ms).
// Cause found in the mock: Home's Top Stories merge pass (O(n²) pair checks, run twice since R53's
// per-event frequency pre-pass) recomputed per-title regex features for every pair — a long task that
// blocks the first tap. MOCKED with a large injected news pool. Fails at >= 150 ms.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';
const BASE = (process.env.BASE || 'http://localhost:8137') + '/?debug=1';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const W = 'Senate House Treasury Pentagon Nvidia Boeing Tesla Exxon Chevron Apple Google Microsoft Amazon Pfizer Moderna Delta United FEMA NASA SpaceX Lakers Astros Texans Rockets Kroger Walmart Target Disney Netflix Spotify'.split(' ');
const V = 'approves delays sues expands cuts raises probes blocks wins loses recalls opens'.split(' ');
const O = 'budget plan merger lawsuit forecast contract tariff policy deal launch recall audit'.split(' ');
const now = Date.now();
const general = Array.from({ length: 150 }, (_, i) => ({ title: `${W[i % W.length]} ${V[(i * 7) % V.length]} ${O[(i * 5) % O.length]} in ${['Ohio', 'Texas', 'Utah', 'Iowa', 'Maine'][i % 5]} ${i}`, link: `https://pool.example/${i}`, pubDate: new Date(now - (5 + i * 3) * 60000).toISOString(), desc: 'x', feeds: [i % 12] }));
const b = await chromium.launch();
const res = {};
for (const [w, h] of [[1366, 900], [390, 844]]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: w < 1024, isMobile: w < 768 });
  await installRealFixtures(ctx, { distinctImages: true, extraItems: { general } });
  const p = await ctx.newPage();
  await p.goto(BASE, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => document.querySelectorAll('.toh-card, .snap-card').length > 3, { timeout: 20000 }).catch(() => {});
  // cold: the very first tap, as soon as Home has content
  const sel = w < 768 ? '.bottom-tab[aria-label="More"]' : '.nav-more-btn';
  const shown = w < 768 ? '.menu-sheet' : '#nav-more-menu:not([hidden])';
  await p.evaluate(({ sel, shown }) => { window.__openMs = null;
    document.addEventListener('pointerdown', (ev) => { if (!(ev.target && ev.target.closest && ev.target.closest(sel))) return; const t0 = performance.now(); const tick = () => { if (document.querySelector(shown)) { requestAnimationFrame(() => { window.__openMs = Math.round(performance.now() - t0); }); } else requestAnimationFrame(tick); }; requestAnimationFrame(tick); }, { capture: true }); }, { sel, shown });
  await p.click(sel); await p.waitForTimeout(800);
  const m = await p.evaluate(() => ({ open: window.__openMs, appOpen: window.__dbg && window.__dbg.interaction && window.__dbg.interaction['more.open'] }));
  res[w] = m;
  console.log(`  [${w}]`, JSON.stringify(m));
  ok(typeof m.open === 'number' && m.open < 150, `[${w}] cold first More open ${m.open} ms (pointerdown → menu painted) < 150 (target < 100)`);
  await ctx.close();
}
await b.close();
console.log(`\nMORE-COLD-R59 — ${fail} failure(s)`); console.log(fail ? 'FAIL' : 'ALL PASS'); process.exit(fail ? 1 : 0);
