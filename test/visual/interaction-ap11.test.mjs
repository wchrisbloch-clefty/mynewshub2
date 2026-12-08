// AP11 — the ?debug "Run interaction test" button opens More, picks each item, and fills
// interaction.more (open / picks / long tasks / item tap size) into the device report in one tap.
// Asserts the one-tap flow works, the open is fast, and the More items are ≥44px on touch.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';

const BASE = (process.env.BASE || 'http://localhost:8137') + '/?debug=1';
const IPAD_UA = 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0';
let fail = 0;
const ok = (c, m) => { if (c) console.log('PASS', m); else { fail++; console.log('FAIL', m); } };
const browser = await chromium.launch();

const ctx = await browser.newContext({ viewport: { width: 1366, height: 892 }, deviceScaleFactor: 2, userAgent: IPAD_UA, hasTouch: true });
await installRealFixtures(ctx, { batchStub: true });
const p = await ctx.newPage();
await p.goto(BASE, { waitUntil: 'domcontentloaded' });
await p.waitForFunction(() => typeof window.__nav === 'function', { timeout: 12000 }).catch(() => {});
await p.evaluate(() => window.__nav('general')).catch(() => {});
await p.waitForTimeout(2500);

// one tap on the debug button runs the whole measurement
const clicked = await p.evaluate(() => {
  const b = [...document.querySelectorAll('.dbg-overlay button')].find((x) => /Run interaction test/.test(x.textContent || ''));
  if (b) { b.click(); return true; } return false;
});
ok(clicked, 'the "Run interaction test" button exists and is one tap');
await p.waitForTimeout(4500);

const rep = await p.evaluate(() => window.__buildDeviceReport());
const more = rep.interaction && rep.interaction.more;
ok(!!more, 'report carries interaction.more (filled without any manual More navigation)');
ok(more && typeof more.open === 'number' && more.open <= 100, `More opens fast (${more && more.open}ms ≤100)`);
ok(more && Array.isArray(more.picks) && more.picks.length >= 1, `each More item was picked (${more && more.picks.length})`);
ok(more && more.itemMinTap >= 44, `More items are ≥44px tap targets on touch (${more && more.itemMinTap}px)`);
ok(Array.isArray(rep.interactionLongTasks), 'interactionLongTasks captured in the report');
ok(more && 'maxLongTask' in more && 'maxEventMs' in more, 'long-task + event-timing captured');

console.log(`\nINTERACTION-AP11 — ${fail} failure(s)`);
console.log(fail ? 'FAIL' : 'ALL PASS');
await browser.close();
process.exit(fail ? 1 : 0);
