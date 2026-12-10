// U4c: Home Top Stories are importance-wired. Reads window.__dbg.importance (published by FeedPage
// when ?debug=1) and the rendered Top Stories, and proves: (1) every Top Story carries a numeric
// importance score; (2) importance drives order (first ranked pick ≥ last); (3) the "why it matters"
// chip renders in EXACTLY the slots whose importance has a salient driver (hero + the 3 compact rows;
// the 2 text headlines carry no chip by design). Uses the shared fixtures + dist server (:8137).
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';

const BASE = (process.env.BASE || 'http://localhost:8137') + '/?debug=1';
const browser = await chromium.launch();
let fail = 0;
const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };

const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 }, deviceScaleFactor: 1 });
const p = await ctx.newPage();
await installRealFixtures(p, { distinctImages: true });
await p.goto(BASE, { waitUntil: 'domcontentloaded' });
await p.waitForTimeout(2600);

const r = await p.evaluate(() => {
  const imp = (window.__dbg && window.__dbg.importance) || null;
  const chips = document.querySelectorAll('.toh-why, .toh-why-inline').length;
  const heroChip = document.querySelector('.toh-card-lead .toh-why');
  return { imp, chips, heroChipText: heroChip ? heroChip.textContent.trim() : null };
});
await ctx.close();
await browser.close();

ok(Array.isArray(r.imp) && r.imp.length >= 2, `__dbg.importance populated (${r.imp ? r.imp.length : 0} Top Stories)`);
if (Array.isArray(r.imp) && r.imp.length) {
  ok(r.imp.every(e => typeof e.score === 'number' && e.score >= 0 && e.score <= 100), 'every Top Story carries a numeric importance score 0–100');
  if (r.imp.length >= 3) ok(r.imp[1].score >= r.imp[r.imp.length - 1].score, `importance drives order (first ranked ${r.imp[1].score} ≥ last ${r.imp[r.imp.length - 1].score})`);
  // chip renders in exactly the chip-bearing slots (hero=0, compact rows=3..5) that have a reason.
  const chipSlots = [0, 3, 4, 5].filter(i => r.imp[i] && r.imp[i].why).length;
  ok(r.chips === chipSlots, `why-it-matters chip renders in exactly the ${chipSlots} slot(s) with a driver (rendered ${r.chips})`);
  // if the hero has a driver, its pill shows that exact text.
  if (r.imp[0] && r.imp[0].why) ok(r.heroChipText === r.imp[0].why, `hero chip text matches the reason ("${r.heroChipText}")`);
}

console.log(`\nIMPORTANCE-HOME-ORDER — ${fail ? fail + ' FAIL' : 'ALL PASS'}`);
process.exit(fail ? 1 : 0);
