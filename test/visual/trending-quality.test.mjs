// AN2 — Trending quality: Wikipedia-only noise is filtered/demoted, Beyond is ranked (not
// alphabetical), list/disambiguation pages dropped.
import { buildTrends, isWikiNoise } from '../../src/modules/trending-v2/index.js';

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL:', m); } };

// isWikiNoise drops non-article titles
ok(isWikiNoise('List of highest-grossing films'), 'List of … dropped');
ok(isWikiNoise('Mercury (disambiguation)'), 'disambiguation dropped');
ok(isWikiNoise('Category:Living people'), 'Category: dropped');
ok(!isWikiNoise('Ansel Adams'), 'a real article is not noise');

// CB's five Beyond terms were Wikipedia-only with no corroboration → must NOT appear (spike<2).
const wikiOnlyLowSpike = [
  { term: 'Ansel Adams', views: 40000, spike: 1.3 },
  { term: 'Avengers: Doomsday', views: 90000, spike: 1.5 },
  { term: 'Bigg Boss season 20', views: 120000, spike: 1.4 },
  { term: 'Blaise Metreweli', views: 30000, spike: 1.2 },
  { term: '2009 Fort Hood shooting', views: 25000, spike: 1.1 },
];
let r = buildTrends({ signals: { wikipedia: wikiOnlyLowSpike }, clusters: [], interests: [] });
ok(r.beyond.length === 0, 'wiki-only low-spike terms are all filtered from Beyond');

// A genuinely spiking wiki-only term (ratio ≥ 2) survives, but wiki-only is capped at 2.
const wikiOnlySpiking = [
  { term: 'Big News Person', views: 500000, spike: 6 },
  { term: 'Second Spiker', views: 300000, spike: 4 },
  { term: 'Third Spiker', views: 200000, spike: 3 },
];
r = buildTrends({ signals: { wikipedia: wikiOnlySpiking }, clusters: [], interests: [] });
ok(r.beyond.length === 2, 'wiki-only spiking terms are capped at 2 in Beyond');
ok(r.beyond[0].term === 'Big News Person', 'Beyond ranked by score (highest views×ratio first), not alphabetical');

// Corroboration beats wiki-only: a GT+cluster term outranks a spiking wiki-only term.
r = buildTrends({
  signals: {
    gtrends: [{ term: 'Hurricane Landfall', geo: 'US' }],
    wikipedia: [{ term: 'Hurricane Landfall', views: 100000, spike: 3 }, { term: 'Random Spiker', views: 400000, spike: 5 }],
    hn: [],
  },
  clusters: [{ key: 'hur', title: 'Hurricane makes landfall on the Gulf coast', outlets: 9 }],
  interests: [],
});
const hur = [...r.in, ...r.beyond].find(t => t.term === 'Hurricane Landfall');
ok(hur && hur.extCount >= 2, 'GT+Wikipedia term has ≥2 independent signals');
ok(hur && (r.in.includes(hur) || r.beyond.indexOf(hur) === 0), 'corroborated term ranks first in its lane');

// Beyond is NOT alphabetical: a lower-alpha high-score term precedes a higher-alpha low-score term.
r = buildTrends({ signals: { wikipedia: [ { term: 'Zebra Spike', views: 900000, spike: 8 }, { term: 'Aardvark Spike', views: 50000, spike: 2 } ] }, clusters: [], interests: [] });
ok(r.beyond[0].term === 'Zebra Spike', 'highest-score term first even though alphabetically last');

console.log(`\nTRENDING-QUALITY — ${fail} failures, ${pass} passed`);
console.log(fail ? 'FAIL' : 'ALL PASS');
process.exit(fail ? 1 : 0);
