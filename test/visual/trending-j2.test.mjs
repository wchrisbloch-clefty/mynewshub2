// AV.2 J2 (D5 + D6 + B4) — pure: Trending junk rules and Top Headlines' thin-lane fill.
import { buildTrends, termKey, stripSourceSuffix, hnAllowed } from '../../src/modules/trending-v2/index.js';
import { trendMatchesCluster } from '../../src/modules/trending-v2/engine.js';
import { selectTopHeadlines } from '../../src/modules/top-headlines/select.js';
import { isCore } from '../../src/modules/ranking/rank.js';

let fail = 0; const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };
const now = Date.parse('2026-12-13T21:40:00Z');

// D6: "American Pie (song)" must not match an Energy cluster nor wear the Energy label.
const clusters = [
  { key: 'e1', title: 'AMERICAN ENERGY SNAPSHOT: How America Became the World\'s Top LNG Exporter', outlets: 2, cat: 'bloom' },
  { key: 'g1', title: 'Judge blocks Trump\'s DC golf course redo', outlets: 3, cat: 'general' },
];
const built = buildTrends({ now, clusters, signals: {
  wikipedia: [{ term: 'American Pie (song)', spike: 3.45, views: 90000 }],
  gtrends: [{ term: 'Judge blocks Trump\'s DC golf course redo - WTOP News' }, { term: 'The Game Awards 2026' }, { term: 'The Game Awards' }],
} });
const all = [...built.in, ...built.beyond];
const pie = all.find(t => /American Pie/.test(t.term));
ok(!pie || (pie.cat === 'popculture' && pie.matchedKey !== 'e1'), `"American Pie (song)" is Pop Culture, not matched to the Energy cluster (${pie && pie.cat} / ${pie && pie.matchedKey})`);
ok(!trendMatchesCluster('American', clusters[0].title), 'a lone demonym ("American") never matches a cluster');
ok(!all.some(t => / - WTOP News$/.test(t.term)), 'no " - Source" suffix on a term');
ok(stripSourceSuffix('Judge blocks redo - WTOP News') === 'Judge blocks redo', 'stripSourceSuffix');
ok(all.filter(t => termKey(t.term) === 'game awards').length === 1, `"The Game Awards 2026" + "The Game Awards" → one trend (${all.filter(t => termKey(t.term) === 'game awards').length})`);
ok(!hnAllowed({ signals: ['hn'], extCount: 1, outlets: 1 }, null), 'a Hacker News-only item is not on Home with <3 families');
ok(hnAllowed({ signals: ['hn'], extCount: 1, outlets: 1 }, 'tech'), 'a Hacker News item is allowed on AI & Tech');
ok(hnAllowed({ signals: ['hn'], extCount: 1, outlets: 3 }, null), 'a Hacker News item with ≥3 families is allowed anywhere');

// D5: a thin category lane (single-outlet trade press) still fills Top Headlines to 3 rows; Home does not.
const iso = m => new Date(now - m * 60000).toISOString(); let n = 0;
const e = (title, source, ageMin) => ({ title, source, cat: 'bloom', link: `https://ex.com/j2/${++n}`, pubDate: iso(ageMin) });
const energy = [
  e('ERCOT sets winter demand record as cold snap grips Texas', 'Utility Dive', 30),
  e('Permian output climbs to new high as rig count steadies', 'Rigzone', 50),
  e('FERC approves new gas pipeline capacity for Gulf Coast LNG', 'Natural Gas Intelligence', 70),
  e('Data center power demand forecast raised for 2027', 'Utility Dive', 90),
];
const thE = selectTopHeadlines(energy, { now, lane: 'bloom', isCore, keyOf: a => a.link, fillTo: 3 });
ok(thE.length >= 3, `Energy Top Headlines fill to ≥3 rows from single-outlet trade press (${thE.length})`);
ok(selectTopHeadlines(energy.map(a => ({ ...a, cat: 'general' })), { now, lane: 'general', isCore, keyOf: a => a.link, fillTo: 3 }).length === 0, 'Home never fills with single-outlet rows');

console.log(fail ? `\nTRENDING-J2: ${fail} FAIL` : '\nTRENDING-J2: ALL PASS');
process.exit(fail ? 1 : 0);
