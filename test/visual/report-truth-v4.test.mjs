// V4: report truth — the ?debug report the booth audits must carry an importance block it can trust,
// the market-dominance state, the raw-vs-rendered Breaking pools, what images actually rendered up top,
// and per-category enrich-queue timing. Reads window.__dbg (published by FeedPage/loadCat under
// ?debug=1) on Home, mirroring the overlay report fields. Shared fixtures + dist server (:8137).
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
await p.waitForTimeout(3000);
const r = await p.evaluate(() => {
  const W = window.__dbg || {};
  return {
    importance: W.importance || null,
    marketMode: W.marketMode || null,
    breakingRaw: W.breakingRaw || null,
    breakingRendered: W.breakingRendered || null,
    imagesRendered: W.imagesRendered || null,
  };
});
await ctx.close();
await browser.close();

// (1) importance block — the audit core
const imp = r.importance;
ok(Array.isArray(imp) && imp.length >= 2, `importance block populated (${imp ? imp.length : 0} Top Stories)`);
if (Array.isArray(imp) && imp.length) {
  ok(imp.every((e, i) => e.rank === i + 1), 'every entry carries its visual rank (1..n, in order)');
  ok(imp.every(e => typeof e.title === 'string' && e.title.length), 'every entry carries a title');
  ok(imp.every(e => typeof e.score === 'number'), 'every entry carries a numeric score');
  ok(imp.every(e => e.components && typeof e.components === 'object'), 'every entry carries the component breakdown');
  ok(imp.every(e => Array.isArray(e.members)), 'every entry carries its cluster members array');
  ok(imp.every(e => e.rendered === true), 'every entry is flagged rendered (this IS the rendered list)');
  const m0 = imp.find(e => e.members && e.members.length);
  if (m0) ok(m0.members.every(mm => 'source' in mm && 'ageMin' in mm), 'members carry source + ageMin for the breadth audit');
}

// (2) market mode — the dominance state that fed the scores
ok(r.marketMode && typeof r.marketMode.active === 'boolean', `marketMode present (active=${r.marketMode && r.marketMode.active})`);

// (3) breaking: raw pool + rendered strip, distinct keys
ok(Array.isArray(r.breakingRaw), `breakingRaw is the global qualified pool (${r.breakingRaw ? r.breakingRaw.length : 'null'})`);
ok(r.breakingRendered && Array.isArray(r.breakingRendered.rows), 'breakingRendered carries the rows this page showed');
ok(r.breakingRendered && typeof r.breakingRendered.marketActive === 'boolean', 'breakingRendered echoes the market-active trigger');

// (4) images rendered — hero kind + thumb count
ok(r.imagesRendered && ['image', 'text'].includes(r.imagesRendered.heroKind), `imagesRendered.heroKind is image|text ("${r.imagesRendered && r.imagesRendered.heroKind}")`);
ok(r.imagesRendered && typeof r.imagesRendered.thumbs === 'number', `imagesRendered.thumbs is a count (${r.imagesRendered && r.imagesRendered.thumbs})`);

console.log(`\nREPORT-TRUTH-V4 — ${fail ? fail + ' FAIL' : 'ALL PASS'}`);
process.exit(fail ? 1 : 0);
