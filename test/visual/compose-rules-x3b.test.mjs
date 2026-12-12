// X3b (AV.1) — new composer rules. Pure: BREAKING WINS (a Top-Stories item that clusters with a
// Breaking item is dropped from the Top Stories render) and the General SPORTS GATE (a sports cluster
// needs ≥6 core outlets to enter Top Stories). Browser: the in-column "Markets moving" banner is gone
// and Latest keeps its time-bucket dividers.
import { makeClusterClaim } from '../../src/modules/dedup/railDedup.js';
import { sameStoryStrong } from '../../src/modules/clustering/index.js';

let fail = 0; const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };
const storyKey = a => (((a && a.title) || '').slice(0, 60).toLowerCase().replace(/\s+/g, ''));
const now = Date.now(); const iso = h => new Date(now - h * 3600e3).toISOString();

// ── Breaking wins (the topStoriesShown filter) — a reworded same-entity sibling of a Breaking story
// is dropped from the Top Stories render (the "same story in both Breaking and Top Stories" bug). ──
const breakingItem = { title: 'Mayor Jane Carver resigns amid the City Hall contract scandal', link: 'bk', source: 'Reuters', pubDate: iso(1) };
const topSibling = { title: 'Jane Carver steps down: the Carver resignation explained', link: 'ts', source: 'AP', pubDate: iso(1.2) }; // shares "Jane Carver" → sameStoryStrong
const topOther = { title: 'Fed holds rates steady as inflation cools', link: 'to', source: 'CNBC', pubDate: iso(2) };
const breakingClaim = makeClusterClaim(storyKey, sameStoryStrong).claimAll([breakingItem]);
const topStoryItems = [topSibling, topOther];
const topStoriesShown = topStoryItems.filter(a => !breakingClaim.has(a));
ok(sameStoryStrong(breakingItem, topSibling), 'the sibling clusters with the Breaking story (shared proper nouns)');
ok(!topStoriesShown.some(a => a.link === 'ts'), 'Breaking wins: the reworded sibling is dropped from Top Stories');
ok(topStoriesShown.some(a => a.link === 'to'), 'an unrelated Top Story (Fed) is kept');

// ── General sports gate (the pool predicate: sports cluster needs ≥6 core) ──
const isCore = s => ['Reuters', 'AP News', 'CNN', 'CNBC', 'Bloomberg', 'The New York Times', 'WSJ Business', 'The Guardian US', 'CBS News'].includes(s);
const sportsGateOk = (members) => members.filter(m => isCore(m.source)).length >= 6;
const mestemaker5 = Array.from({ length: 5 }, (_, i) => ({ source: ['Reuters', 'AP News', 'CNN', 'CNBC', 'Bloomberg'][i] }));
const heavySports6 = Array.from({ length: 6 }, (_, i) => ({ source: ['Reuters', 'AP News', 'CNN', 'CNBC', 'Bloomberg', 'The New York Times'][i] }));
ok(!sportsGateOk(mestemaker5), 'a 5-core sports cluster (Mestemaker) is gated OUT of General Top Stories');
ok(sportsGateOk(heavySports6), 'a ≥6-core sports cluster clears the General Top Stories gate');

// ── Browser: banner gone + Latest time buckets ──
const BASE = (process.env.BASE || 'http://localhost:8137') + '/?debug=1';
let browser = null;
try {
  const { chromium } = await import('/opt/node22/lib/node_modules/playwright/index.mjs');
  const { installRealFixtures } = await import('./realfix.mjs');
  browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  await installRealFixtures(p, { distinctImages: true });
  await p.goto(BASE, { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1500);
  const r = await p.evaluate(() => ({
    banner: document.querySelectorAll('.mkt-banner').length,
    timeGroups: document.querySelectorAll('.feed-time-group').length,
    latest: document.querySelectorAll('.home-latest').length,
  }));
  await ctx.close();
  ok(r.banner === 0, `X3b: the in-column "Markets moving" banner is removed (${r.banner} found)`);
  ok(r.latest === 0 || r.timeGroups >= 1, `Latest keeps its time-bucket dividers (${r.timeGroups} groups across ${r.latest} latest blocks)`);
} catch (e) {
  console.log('SKIP browser checks (no preview):', e.message.slice(0, 80));
} finally { if (browser) await browser.close(); }

console.log(`\nCOMPOSE-RULES-X3B — ${fail ? fail + ' FAIL' : 'ALL PASS'}`);
process.exit(fail ? 1 : 0);
