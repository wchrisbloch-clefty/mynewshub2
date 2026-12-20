// R1 — cross-lane false merge (booth live report Dec 20, build 00f2b93). The live cluster
// "Senate approves spy authority while defense bill falls short" (CBS News) reported 8 outlets:
// CBS News, The Athletic, Techmeme, Breitbart, On3 Recruiting, 247Sports, ESPN CFB, ESPN CBB.
// Rep title + the 8 sources are verbatim from the report; the members' own titles were not in the
// report, so they are reconstructed as the Senate stories those outlets ran that day (college sports
// bill, chip bill, defense bill).
import { clusterStories, laneMixCount } from '../../src/modules/clustering/index.js';
import { importanceScore } from '../../src/modules/importance/index.js';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const T = (min) => new Date(Date.parse('2026-12-20T19:00:00Z') - min * 60000).toISOString();
const it = (title, source, cat, min) => ({ title, source, cat, pubDate: T(min), link: 'https://x/' + encodeURIComponent(source + title) });
const items = [
  it('Senate approves spy authority while defense bill falls short', 'CBS News', 'general', 30),
  it('Senate approves spy authority extension as defense bill falls short', 'Breitbart', 'general', 40),
  it('Senate passes college sports bill', 'The Athletic', 'sports', 50),
  it('Senate passes college sports bill in late-night vote', 'On3 Recruiting', 'sports', 55),
  it('Senate approves college sports bill, sending it to the House', '247Sports', 'sports', 60),
  it('Senate passes college sports bill: what it means for the CFP', 'ESPN CFB', 'sports', 65),
  it('Senate passes college sports bill; NCAA reacts', 'ESPN CBB', 'sports', 70),
  it('Senate passes chip bill amid Nvidia fallout', 'Techmeme', 'tech', 45),
];
const clusters = clusterStories(items);
const senate = clusters.find(c => (c._clusterMembers || [c]).some(m => m.source === 'CBS News'));
const srcs = (senate._clusterMembers || [senate]).map(m => m.source).sort();
ok(JSON.stringify(srcs) === JSON.stringify(['Breitbart', 'CBS News']), `Senate spy/defense cluster = only its general members (got ${srcs.join(', ')})`);
ok(laneMixCount(clusters) === 0, `clusterLaneMix = 0 (got ${laneMixCount(clusters)})`);
const sports = clusters.find(c => (c._clusterMembers || [c]).some(m => m.source === 'On3 Recruiting'));
ok(sports && sports._clusterSize >= 4, `college-sports-bill cluster still forms among sports outlets (families ${sports && sports._clusterSize})`);
ok(!(sports._clusterMembers || []).some(m => m.source === 'Techmeme'), 'chip bill not merged into the college sports bill');
// Breadth: even if a polluted member list reaches the scorer, sports outlets do not count on a general story.
const imp = importanceScore({ title: items[0].title, cat: 'general', pubDate: items[0].pubDate, _clusterMembers: items }, { now: Date.parse('2026-12-20T19:00:00Z') });
ok(imp.parts.outlets <= 2, `importance breadth counts same-lane families only (outlets ${imp.parts.outlets})`);
// Not over-tightened: a genuinely identical cross-lane headline still merges (strong title match).
const x = clusterStories([it('Chiefs star Travis Kelce announces retirement from the NFL', 'AP News', 'general', 10), it('Chiefs star Travis Kelce announces retirement from NFL', 'ESPN NFL', 'sports', 12)]);
ok(x.length === 1, 'identical cross-lane headline still merges (bigram path)');
console.log(fail ? `\nFAIL (${fail})` : '\nR1 CLUSTER LANES: ALL PASS'); process.exit(fail ? 1 : 0);
