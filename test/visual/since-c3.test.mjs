// C3 — "Since you last looked" (Playwright, MOCKED fixtures). Seeded last visit → "↑ N new since <time>"
// pill + dots on newer rows; tapping the pill scrolls to the first new row; a dot clears after the row is
// seen; with localStorage BLOCKED the page renders normally (no page error, cards present).
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';
const BASE = (process.env.BASE || 'http://localhost:8137') + '/?debug=1';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const b = await chromium.launch();
{ // seeded last visit
  const ctx = await b.newContext({ viewport: { width: 1366, height: 900 } });
  await installRealFixtures(ctx);
  await ctx.addInitScript(() => { try { localStorage.setItem('v26_lastVisit', String(Date.now() - 3 * 3600e3)); } catch {} });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto(BASE, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => typeof window.__nav === 'function', { timeout: 12000 }).catch(() => {});
  await p.evaluate(() => window.__nav('business')).catch(() => {}); await p.waitForTimeout(4000);
  const r = await p.evaluate(() => { const chip = document.querySelector('.new-since-chip'); return { chip: chip ? chip.textContent.trim() : null, dots: document.querySelectorAll('[data-newsince="1"] .snap-new-dot, [data-newsince="1"].th-row .th-new-dot').length, marked: document.querySelectorAll('[data-newsince="1"]').length }; });
  console.log('  ', JSON.stringify(r));
  ok(r.chip && /^↑ \d+ new since \d{1,2}:\d{2}\s?[AP]M$/i.test(r.chip), `pill "${r.chip}"`);
  const n = Number((r.chip || '').match(/\d+/)?.[0] || 0);
  ok(n > 0 && r.marked > 0 && r.dots > 0, `pill count ${n} > 0 and dots on new rows (${r.dots} dots, ${r.marked} rows)`);
  await p.click('.new-since-chip'); await p.waitForTimeout(900);
  const inView = await p.evaluate(() => { const el = document.querySelector('[data-newsince="1"]'); if (!el) return 'cleared'; const q = el.getBoundingClientRect(); return q.top < innerHeight && q.bottom > 0; });
  ok(inView === true || inView === 'cleared', `tapping the pill scrolls to the first new row (${inView})`);
  const before = await p.evaluate(() => document.querySelectorAll('[data-newsince="1"]').length);
  await p.waitForTimeout(2200);
  const after = await p.evaluate(() => document.querySelectorAll('[data-newsince="1"]').length);
  ok(after < before, `a dot clears once its row has been seen (${before} → ${after})`);
  ok(!errs.length, `no page errors (${errs.slice(0, 2).join(' | ')})`);
  await ctx.close();
}
{ // storage blocked
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await installRealFixtures(ctx);
  await ctx.addInitScript(() => { const thrower = () => { throw new Error('blocked'); }; try { Object.defineProperty(window, 'localStorage', { configurable: true, get: thrower }); } catch {} });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto(BASE, { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(5000);
  const cards = await p.evaluate(() => document.querySelectorAll('.snap-card, .toh-card-lead, .th-row').length);
  ok(cards > 0 && !errs.length, `storage blocked: page renders (${cards} cards, ${errs.length} page errors${errs.length ? ': ' + errs[0].slice(0, 80) : ''})`);
  await ctx.close();
}
await b.close();
console.log(fail ? `\n${fail} FAILED` : '\nALL PASS'); process.exit(fail ? 1 : 0);
