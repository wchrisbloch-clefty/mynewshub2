// AI4.2 + AP7 + X5.5e — developing rail ranks by SIGNIFICANCE (independent sources, category weight,
// lane, recency, breaking), gated at ≥2 sources OR a tier-1/core outlet. Service / ticket-price rows
// are demoted unless in CB's energy/finance lanes. X5.5e: SPORTS is serious-only now — a sports
// cluster enters ONLY with ≥6 core outlets AND a hard-news headline (team names no longer grant the
// lane bonus), and live-blog/match-thread titles are rejected outright.
import { developingItems } from '../../src/modules/developing-rail/select.js';

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL:', m); } };
const now = Date.parse('2026-12-08T12:00:00Z');
const ago = (min) => new Date(now - min * 60000).toISOString();
const isCore = (s) => ['Reuters', 'AP News', 'CNN', 'CNBC', 'Bloomberg', 'The New York Times', 'WSJ Business', 'The Guardian US'].includes(s);

// ── gate + ranking ──────────────────────────────────────────────────────────
const items = [
  // a real multi-outlet energy story (2 core sources, same cluster) — top significance
  { title: 'ERCOT declares a grid emergency as demand sets a winter record', link: 'a1', source: 'Reuters', pubDate: ago(22), cat: 'bloom' },
  { title: 'ERCOT declares a grid emergency as demand sets a winter record', link: 'a2', source: 'Bloomberg', pubDate: ago(25), cat: 'bloom' },
  // a fresh single-core markets story (core → passes gate)
  { title: 'Fed signals a pause as inflation cools further', link: 'b', source: 'CNBC', pubDate: ago(6), cat: 'finance' },
  // a single NON-core story → fails the gate (not ≥2, not core)
  { title: 'A niche blog take on grid policy today', link: 'c', source: 'Random Blog', pubDate: ago(4), cat: 'bloom' },
  // a NON-sports service piece, out of lane, 2 core → DEMOTED (not dropped)
  { title: "Holiday travel rush: here's what you need to know before you go", link: 'svc', source: 'CNN', pubDate: ago(10), cat: 'general' },
  { title: "Holiday travel rush: here's what you need to know before you go", link: 'svc2', source: 'AP News', pubDate: ago(11), cat: 'general' },
  // X5.5e: sports low-value shapes — now DROPPED entirely (not demoted); need ≥6 core + hard news.
  { title: "The BMW Dallas Marathon is this weekend. Here's what you need to know before you go.", link: 'd', source: 'CNN', pubDate: ago(10), cat: 'sports' },
  { title: 'Miami vs Texas Tech College Football Playoff ticket prices rise above $200', link: 'e', source: 'AP News', pubDate: ago(14), cat: 'sports' },
  { title: 'NFL live updates: Sunday Week 15 scores and highlights', link: 'live', source: 'ESPN', pubDate: ago(5), cat: 'sports' },
];

const r = developingItems(items, { now, isCore, max: 8 });
ok(!r.some((x) => x.source === 'Random Blog'), 'single non-core story fails the ≥2-sources/core gate');
ok(r[0].link === 'a1' && r[0].outlets === 2, 'the 2-source energy story ranks FIRST, with its source count');
// X5.5e: the sports rows are gone from Developing.
ok(!r.some((x) => x.link === 'd' || x.link === 'e'), 'X5.5e: the sports service/ticket rows are DROPPED (not demoted)');
ok(!r.some((x) => x.link === 'live'), 'X5.5e: the live-updates thread is rejected');
// the non-sports service piece is still DEMOTED (and ranks below the real rows).
const svc = r.find((x) => x.link === 'svc');
ok(svc && svc.demote, 'a non-sports out-of-lane service piece is demoted');
ok(r.findIndex((x) => x.link === 'b') < r.findIndex((x) => x.link === 'svc'), 'a real single-core story outranks the demoted service piece');
const demotedRanks = r.filter((x) => x.demote).map((x) => r.indexOf(x));
const realRanks = r.filter((x) => !x.demote).map((x) => r.indexOf(x));
if (demotedRanks.length && realRanks.length) ok(Math.min(...demotedRanks) > Math.max(...realRanks), 'every demoted row ranks below every real developing row');

// ── X5.5e: a Texans coaching move (2 core, sports) is now DROPPED — team names no longer admit a
// sports story to Developing; only ≥6 core + hard news does. ──
const laneItems = [
  { title: 'Houston Texans to hire a new offensive coordinator, sources say', link: 'g', source: 'Reuters', pubDate: ago(8), cat: 'sports' },
  { title: 'Houston Texans to hire a new offensive coordinator, sources say', link: 'g2', source: 'AP News', pubDate: ago(9), cat: 'sports' },
];
const lr = developingItems(laneItems, { now, isCore, max: 5 });
ok(lr.length === 0, 'X5.5e: a 2-core Texans coaching move does NOT enter Developing (needs ≥6 core + hard news)');

// a genuinely heavy sports hard-news story (≥6 core, hard news) still qualifies.
const heavy = Array.from({ length: 6 }, (_, i) => ({ title: 'Star quarterback carted off, out for the season with a torn ACL', link: 'h' + i, source: ['Reuters', 'AP News', 'CNN', 'CNBC', 'Bloomberg', 'The New York Times'][i], pubDate: ago(7), cat: 'sports' }));
const hr = developingItems(heavy, { now, isCore, max: 5 });
ok(hr.length === 1, 'a ≥6-core hard-news sports story DOES qualify for Developing');

// why-line present
ok(r.every((x) => typeof x.why === 'string' && x.why.length), 'every row carries a why-line');

console.log(`\nDEVELOPING-RAIL — ${fail} failures, ${pass} passed`);
console.log(fail ? 'FAIL' : 'ALL PASS');
process.exit(fail ? 1 : 0);
