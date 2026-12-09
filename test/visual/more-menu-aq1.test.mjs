// AQ1 — the More menu must OPEN and be VISIBLE under REAL input (mouse click, touch tap, keyboard),
// not just synthetic React events. Root cause was .nav-tabs{overflow:hidden} clipping the absolute
// dropdown; the fix portals it to <body>, fixed-positioned above the header. Also: the failed-chunk
// path still navigates, and items stay ≥44px on touch. (WebKit binary isn't installed here, so this
// runs on Chromium — the clip is CSS, browser-agnostic; real iPad Safari = NEEDS-DEVICE.)
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';

const BASE = (process.env.BASE || 'http://localhost:8137') + '/?debug=1';
let fail = 0;
const ok = (c, m) => { if (c) console.log('PASS', m); else { fail++; console.log('FAIL', m); } };
const browser = await chromium.launch();

// Is the (portaled) menu visible and on top within `budgetMs`? Returns {ms, visible, inViewport, centerInside, minTap}.
async function openAndMeasure(p, how) {
  const btn = await p.$('.nav-more-btn');
  if (!btn) return { noBtn: true };
  const box = await btn.boundingBox();
  const t0 = Date.now();
  if (how === 'mouse') await p.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  else if (how === 'touch') await p.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  else if (how === 'keyboard') { await btn.focus(); await p.keyboard.press('Enter'); }
  // poll up to 200ms for the menu to become visible
  let res = null;
  for (let i = 0; i < 20; i++) {
    res = await p.evaluate(() => {
      const m = document.querySelector('.nav-more-menu');
      if (!m || m.hasAttribute('hidden')) return { visible: false };
      const r = m.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) return { visible: false };
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const at = document.elementFromPoint(cx, cy);
      const items = [...m.querySelectorAll('.nav-more-item')];
      const minTap = items.length ? Math.min(...items.map(it => { const b = it.getBoundingClientRect(); return Math.min(b.width, b.height); })) : null;
      return { visible: true, inViewport: r.top >= 0 && r.bottom <= innerHeight + 1 && r.left >= 0 && r.right <= innerWidth + 1, centerInside: at ? m.contains(at) : false, minTap: minTap != null ? Math.round(minTap) : null, expanded: document.querySelector('.nav-more-btn')?.getAttribute('aria-expanded') };
    });
    if (res.visible) break;
    await p.waitForTimeout(10);
  }
  return { ...res, ms: Date.now() - t0 };
}

// The PriorityNav dropdown shows at the wide widths; 820/390 use the full-screen sheet instead.
for (const w of [1366, 1194]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: 892 }, deviceScaleFactor: 2, hasTouch: true, isMobile: false });
  await installRealFixtures(ctx, { batchStub: true });
  const p = await ctx.newPage();
  await p.goto(BASE, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => typeof window.__nav === 'function', { timeout: 12000 }).catch(() => {});
  await p.evaluate(() => window.__nav('briefing')).catch(() => {});
  await p.waitForTimeout(1500);
  for (const how of ['mouse', 'touch', 'keyboard']) {
    // close any open menu first (Esc)
    await p.keyboard.press('Escape'); await p.waitForTimeout(100);
    const r = await openAndMeasure(p, how);
    if (r.noBtn) { fail++; console.log('FAIL', w, how, 'no More button'); continue; }
    ok(r.visible && r.ms <= 150, `${w} ${how}: menu visible within 150ms (${r.ms}ms, visible=${r.visible})`);
    ok(r.inViewport, `${w} ${how}: menu rect inside the viewport (not clipped)`);
    ok(r.centerInside, `${w} ${how}: elementFromPoint at menu centre is inside the menu (on top, not covered)`);
    ok(r.expanded === 'true', `${w} ${how}: aria-expanded=true`);
    ok(r.minTap == null || r.minTap >= 44, `${w} ${how}: menu items ≥44px on touch (${r.minTap})`);
  }
  await ctx.close();
}

// 820 + 390: the More trigger opens the full-screen sheet (fixed overlay, never clipped)
for (const [w, h, mob] of [[820, 1180, false], [390, 844, true]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: mob ? 3 : 2, hasTouch: true, isMobile: mob });
  await installRealFixtures(ctx, { batchStub: true });
  const p = await ctx.newPage();
  await p.goto(BASE, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => typeof window.__nav === 'function', { timeout: 12000 }).catch(() => {});
  await p.waitForTimeout(1500);
  // the VISIBLE phone trigger is the .chip-more chip (the desktop .nav-more-btn is display:none here).
  // element.tap() is a real touch tap that scrolls the chip into view first (it can be off-screen in
  // the horizontally-scrolling chip bar).
  const trig = await p.$('.chip-more');
  if (trig) { await trig.tap().catch(() => {}); await p.waitForTimeout(300); }
  const sheet = await p.evaluate(() => { const s = document.querySelector('.more-sheet-overlay, .menu-sheet-overlay'); if (!s) return { open: false }; const r = s.getBoundingClientRect(); return { open: getComputedStyle(s).display !== 'none' && r.height > 10 }; });
  ok(sheet.open, `${w}: More trigger opens the bottom sheet (fixed overlay, not clipped)`);
  await ctx.close();
}

// failed-chunk path: navigateWithChunkRetry retries the import once, then reloads — still navigates.
{
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 892 } });
  await installRealFixtures(ctx, { batchStub: true });
  const p = await ctx.newPage();
  await p.goto(BASE, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => typeof window.__navRetry === 'function', { timeout: 12000 }).catch(() => {});
  const r = await p.evaluate(async () => {
    let tries = 0, reloaded = 0, picked = null;
    await window.__navRetry('sources', (n) => { picked = n; }, { importer: () => { tries++; return Promise.reject(new Error('chunk 404')); }, reload: () => { reloaded++; } });
    return { tries, reloaded, picked };
  });
  ok(r.picked === 'sources', 'failed-chunk: the tab still navigates (onPick called)');
  ok(r.tries === 2, 'failed-chunk: the import is retried once (2 attempts)');
  ok(r.reloaded === 1, 'failed-chunk: a full reload is the final fallback');
  // success path: no reload
  const s = await p.evaluate(async () => { let tries = 0, reloaded = 0; await window.__navRetry('sources', () => {}, { importer: () => { tries++; return Promise.resolve({}); }, reload: () => { reloaded++; } }); return { tries, reloaded }; });
  ok(s.tries === 1 && s.reloaded === 0, 'working-chunk: imported once, no reload');
  await ctx.close();
}

console.log(`\nMORE-MENU-AQ1 — ${fail} failure(s)`);
console.log(fail ? 'FAIL' : 'ALL PASS');
await browser.close();
process.exit(fail ? 1 : 0);
