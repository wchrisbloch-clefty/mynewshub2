// W3 (AV): the Sports rail renders, its interactive rows are ≥44px, and no module exceeds 280px.
// The scoreboard store has no ESPN egress in the sandbox, so My-Teams/Scores populate only on device
// (NEEDS-DEVICE); here we assert the rail mounts and the feed-derived modules + layout rules hold.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';

const BASE = (process.env.BASE || 'http://localhost:8137') + '/?debug=1';
const browser = await chromium.launch();
let fail = 0;
const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };

const ctx = await browser.newContext({ viewport: { width: 1366, height: 892 }, deviceScaleFactor: 1 });
const p = await ctx.newPage();
await installRealFixtures(p, { distinctImages: true });
await p.goto(BASE, { waitUntil: 'domcontentloaded' });
await p.evaluate(() => window.__nav && window.__nav('sports')).catch(() => {});
await p.waitForTimeout(2000);
const r = await p.evaluate(() => {
  const rail = document.querySelector('.srail');
  if (!rail) return { rail: false };
  const mods = [...rail.querySelectorAll('.srail-mod')];
  const tallMods = mods.filter(m => m.getBoundingClientRect().height > 280).length;
  const rows = [...rail.querySelectorAll('.srail-team, .srail-game, .srail-move, .trend-ent-row')];
  const small = rows.filter(x => x.getBoundingClientRect().height > 0 && x.getBoundingClientRect().height < 44).length;
  const sticky = getComputedStyle(rail).position;
  return { rail: true, mods: mods.length, tallMods, rows: rows.length, small, sticky };
});
await ctx.close();
await browser.close();

ok(r.rail, 'the SportsRail (.srail) mounts on the Sports page');
if (r.rail) {
  ok(r.sticky === 'sticky', `the rail is sticky (${r.sticky})`);
  ok(r.tallMods === 0, `no rail module exceeds 280px (${r.tallMods} over)`);
  ok(r.small === 0, `every interactive rail row is ≥44px (${r.small} under, of ${r.rows})`);
  ok(r.mods >= 1, `at least one module renders from sandbox data (${r.mods}); ≥3 populated is NEEDS-DEVICE (live ESPN scores)`);
}

console.log(`\nSPORTS-RAIL-DOM-W3 — ${fail ? fail + ' FAIL' : 'ALL PASS'} (scores/My-Teams NEEDS-DEVICE)`);
process.exit(fail ? 1 : 0);
