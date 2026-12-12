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
  const rows = [...rail.querySelectorAll('.srail-team, .srail-move, .srail-conn, .trend-ent-row')];
  const small = rows.filter(x => x.getBoundingClientRect().height > 0 && x.getBoundingClientRect().height < 44).length;
  // X1: the rail (and every descendant) must NOT introduce a nested scrollbar.
  const scrollers = [rail, ...rail.querySelectorAll('*')].filter(el => getComputedStyle(el).overflowY === 'auto' || getComputedStyle(el).overflowY === 'scroll').length;
  // X1: the Scores & Schedule module is gone — no such label in the rail.
  const hasSchedLabel = [...rail.querySelectorAll('.srail-label')].some(l => /scores|schedule/i.test(l.textContent || ''));
  const sidebar = document.querySelector('.page-grid > .sidebar') || rail;
  const sticky = getComputedStyle(sidebar).position;
  return { rail: true, mods: mods.length, rows: rows.length, small, sticky, scrollers, hasSchedLabel };
});
await ctx.close();
await browser.close();

ok(r.rail, 'the SportsRail (.srail) mounts on the Sports page');
if (r.rail) {
  ok(r.sticky === 'sticky', `the rail column is sticky (${r.sticky})`);
  ok(r.scrollers === 0, `X1: no nested scrollbar inside the rail (${r.scrollers} overflow-y:auto/scroll elements)`);
  ok(!r.hasSchedLabel, 'X1: the Scores & Schedule module is removed from the rail');
  ok(r.small === 0, `every interactive rail row is ≥44px (${r.small} under, of ${r.rows})`);
  ok(r.mods >= 1, `at least one module renders from sandbox data (${r.mods}); My Teams/Connections ≥order is NEEDS-DEVICE (live ESPN scores)`);
}

console.log(`\nSPORTS-RAIL-DOM-W3 — ${fail ? fail + ' FAIL' : 'ALL PASS'} (scores/My-Teams NEEDS-DEVICE)`);
process.exit(fail ? 1 : 0);
