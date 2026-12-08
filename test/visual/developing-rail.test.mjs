// AI4.2 + AP7 — developing rail ranks by SIGNIFICANCE (independent sources, category weight, lane,
// recency, breaking), gated at ≥2 sources OR a tier-1/core outlet. Service / ticket-price /
// assistant-coach-hire rows are demoted unless in CB's teams/energy/finance lanes. Fixtures include
// the exact low-value strings from CB's report.
import { developingItems } from '../../src/modules/developing-rail/select.js';

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL:', m); } };
const now = Date.parse('2026-12-08T12:00:00Z');
const ago = (min) => new Date(now - min * 60000).toISOString();
const isCore = (s) => ['Reuters', 'AP News', 'CNN', 'CNBC', 'Bloomberg'].includes(s);

// ── gate + ranking ──────────────────────────────────────────────────────────
const items = [
  // a real multi-outlet energy story (2 core sources, same cluster) — top significance
  { title: 'ERCOT declares a grid emergency as demand sets a winter record', link: 'a1', source: 'Reuters', pubDate: ago(22), cat: 'bloom' },
  { title: 'ERCOT declares a grid emergency as demand sets a winter record', link: 'a2', source: 'Bloomberg', pubDate: ago(25), cat: 'bloom' },
  // a fresh single-core markets story (core → passes gate)
  { title: 'Fed signals a pause as inflation cools further', link: 'b', source: 'CNBC', pubDate: ago(6), cat: 'finance' },
  // a single NON-core story → fails the gate (not ≥2, not core)
  { title: 'A niche blog take on grid policy today', link: 'c', source: 'Random Blog', pubDate: ago(4), cat: 'bloom' },
  // the three low-value shapes from CB's report (sports, not in his strict lanes) → demoted
  { title: "The BMW Dallas Marathon is this weekend. Here's what you need to know before you go.", link: 'd', source: 'CNN', pubDate: ago(10), cat: 'sports' },
  { title: 'Miami vs Texas Tech College Football Playoff ticket prices rise above $200', link: 'e', source: 'AP News', pubDate: ago(14), cat: 'sports' },
  { title: "FSU to hire Houston's Robert Beacham as offensive assistant", link: 'f', source: 'CNN', pubDate: ago(44), cat: 'sports' },
];

const r = developingItems(items, { now, isCore, max: 5 });
ok(!r.some((x) => x.source === 'Random Blog'), 'single non-core story fails the ≥2-sources/core gate');
ok(r[0].link === 'a1' && r[0].outlets === 2, 'the 2-source energy story ranks FIRST, with its source count');
ok(r.findIndex((x) => x.link === 'b') < r.findIndex((x) => x.link === 'd'), 'a real single-core story outranks a demoted service piece');
const marathon = r.find((x) => x.link === 'd');
const tickets = r.find((x) => x.link === 'e');
const hire = r.find((x) => x.link === 'f');
ok(marathon && marathon.demote, 'the "what you need to know / before you go" marathon piece is demoted');
ok(tickets && tickets.demote, 'the ticket-price piece is demoted');
ok(hire && hire.demote, "the assistant-coach-hire piece is demoted (incidental \"Houston's\" is not a team lane)");
// the demoted service pieces sink to the bottom of the (≤5) list
const demotedRanks = r.filter((x) => x.demote).map((x) => r.indexOf(x));
const realRanks = r.filter((x) => !x.demote).map((x) => r.indexOf(x));
ok(Math.min(...demotedRanks) > Math.max(...realRanks), 'every demoted row ranks below every real developing row');

// ── exemption: a Texans coaching hire IS in CB's lane → NOT demoted ──────────
const laneItems = [
  { title: 'Houston Texans to hire a new offensive coordinator, sources say', link: 'g', source: 'Reuters', pubDate: ago(8), cat: 'sports' },
  { title: 'Houston Texans to hire a new offensive coordinator, sources say', link: 'g2', source: 'AP News', pubDate: ago(9), cat: 'sports' },
];
const lr = developingItems(laneItems, { now, isCore, max: 5 });
ok(lr.length === 1 && !lr[0].demote, 'a Texans coaching move is NOT demoted (in CB\'s team lane)');

// why-line present
ok(r.every((x) => typeof x.why === 'string' && x.why.length), 'every row carries a why-line');

console.log(`\nDEVELOPING-RAIL — ${fail} failures, ${pass} passed`);
console.log(fail ? 'FAIL' : 'ALL PASS');
process.exit(fail ? 1 : 0);
