// V2.3 (AU): cluster audit + opinion guard. Opinion items (a /commentisfree/ or /opinion/ URL, an
// OPINION_SOURCES outlet, or a pipe-byline title) must NEVER inflate a cluster's breadth, and a member
// whose title shares <2 significant tokens with the cluster rep is a loose join that must not count as
// coverage. Both guards are purely subtractive: a member with no URL/title is always still counted.
// Pure test over importance + opinion modules.
import { importanceScore, realOutlets } from '../../src/modules/importance/index.js';
import { excludeFromBreadth, hasPipeByline, contentClass } from '../../src/modules/opinion/index.js';

let fail = 0; const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };
const now = Date.now(); const iso = h => new Date(now - h * 3600e3).toISOString();

// (1) opinion detection
ok(contentClass({ link: 'https://www.theguardian.com/commentisfree/2026/dec/10/foo' }) === 'opinion', 'commentisfree URL classes as opinion');
ok(excludeFromBreadth({ title: 'Why the Fed is wrong | Marina Hyde' }) === true, 'pipe-byline title is excluded from breadth');
ok(excludeFromBreadth({ title: 'Fed holds rates steady as inflation cools', source: 'Reuters' }) === false, 'an ordinary wire headline is NOT excluded');
ok(hasPipeByline({ title: 'Markets tumble | Reuters' }) === false, 'a single trailing word (a bare source) is not a byline');

// (2) opinion never counts as breadth — a cluster of 3 reports + 1 opinion piece counts 3 outlets
const title = 'Senate passes the sweeping budget bill after all-night session';
const mk = (source, link, extra = {}) => ({ source, link, pubDate: iso(2), cat: 'general', title, ...extra });
const withOpinion = [
  mk('Reuters', 'https://reuters.com/world/us/senate-budget'),
  mk('AP News', 'https://apnews.com/article/senate-budget'),
  mk('The New York Times', 'https://nytimes.com/2026/12/10/us/senate-budget.html'),
  { source: 'The Guardian US', link: 'https://www.theguardian.com/commentisfree/2026/dec/10/senate-budget-disaster', pubDate: iso(2), cat: 'general', title: 'The Senate budget bill is a disaster | George Monbiot', _opinion: true },
];
const outlets = realOutlets({ title, _clusterMembers: withOpinion }, { category: 'general', repTitle: title });
ok(outlets.size === 3, `opinion member dropped from breadth (counted ${outlets.size} real outlets, expected 3)`);
ok(!outlets.has('The Guardian US'), 'the commentisfree/pipe-byline Guardian piece is not in the outlet set');

// (3) ≥2 shared tokens — a loosely-related member sharing only one token with the rep does not count
const loose = [
  mk('Reuters', 'https://reuters.com/a'),
  mk('AP News', 'https://apnews.com/b'),
  { source: 'CNBC Top News', link: 'https://cnbc.com/c', pubDate: iso(2), cat: 'general', title: 'Senate cafeteria renovation delayed again' }, // shares only "senate"
];
const outlets2 = realOutlets({ title, _clusterMembers: loose }, { category: 'general', repTitle: title });
ok(outlets2.size === 2, `loose single-token join dropped from breadth (counted ${outlets2.size}, expected 2)`);

// (4) purely subtractive — members with NO title/link are always counted (back-compat with the
// app's {source,pubDate,cat} member contract and the pure ranking tests)
const bare = [
  { source: 'Reuters', pubDate: iso(2), cat: 'general' },
  { source: 'AP News', pubDate: iso(2), cat: 'general' },
  { source: 'Bloomberg', pubDate: iso(2), cat: 'general' },
];
const outlets3 = realOutlets({ title, _clusterMembers: bare }, { category: 'general', repTitle: title });
ok(outlets3.size === 3, `title-less members are never gated (counted ${outlets3.size}, expected 3)`);

// (5) the guards actually move the score — the clean 3-outlet cluster outscores the same cluster where
// 2 of 3 are opinion/loose (fewer real outlets → less breadth)
const clean = importanceScore({ title, cat: 'general', pubDate: iso(2), _clusterMembers: withOpinion.slice(0, 3) }, { now });
const polluted = importanceScore({ title, cat: 'general', pubDate: iso(2), _clusterMembers: [withOpinion[0], withOpinion[3], { source: 'CNBC Top News', link: 'x', pubDate: iso(2), cat: 'general', title: 'Senate cafeteria renovation delayed again' }] }, { now });
ok(clean.parts.breadth > polluted.parts.breadth, `clean cluster breadth ${clean.parts.breadth} > polluted ${polluted.parts.breadth}`);

console.log(`\nBREADTH-GUARD-V2-3 — ${fail ? fail + ' FAIL' : 'ALL PASS'}`);
process.exit(fail ? 1 : 0);
