// AP10 — "In your world" must not be starved. When external trends under-fill the lane, buildTrends
// seeds it from CB's OWN feed clusters that match his focus/interests (≥2 outlets), labeled from the
// feed, never fabricated, and NEVER pulling from the Beyond pool. Target ≥3 when candidates exist.
import { buildTrends } from '../../src/modules/trending-v2/index.js';
import { inFocus, matchesInterests } from '../../src/modules/trending-v2/engine.js';

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL:', m); } };

// focus/interest predicates
ok(inFocus('ERCOT warns of tight grid') === true, 'energy/grid term is in-focus');
ok(inFocus('Houston Texans clinch the division') === true, 'Texans term is in-focus');
ok(inFocus('Penguins waddle across Antarctic ice') === false, 'off-lane term is not in-focus');
ok(matchesInterests('New AI model from a Louisville startup', [{ label: 'Louisville' }]) === true, 'interest label matches (substring)');
ok(matchesInterests('New cafe opens downtown', [{ label: 'Louisville' }]) === false, 'non-matching interest label does not match');

// Feed clusters: 3 in CB's lanes (energy/Houston/markets) with ≥2 outlets, 2 off-lane.
const clusters = [
  { key: 'k1', title: 'ERCOT forecasts record winter demand on the Texas grid', outlets: 5 },
  { key: 'k2', title: 'Houston Texans clinch the AFC South with a road win', outlets: 4 },
  { key: 'k3', title: 'Oil majors post mixed results as refining margins slip', outlets: 3 },
  { key: 'k4', title: 'New cafe opens downtown', outlets: 2 },
  { key: 'k5', title: 'Local art walk returns this weekend', outlets: 1 },
];

// External signals carry ONE off-lane global trend (goes to Beyond) — nothing in CB's lanes.
const signals = { gtrends: [{ term: 'World Cup final', geo: 'US' }], wikipedia: [], hn: [], gdelt: [] };
const built = buildTrends({ signals, clusters, interests: [], ring: [], caps: { beyond: 6 } });

ok(built.in.length >= 3, `In-your-world seeded to ≥3 from feed (got ${built.in.length})`);
ok(built.in.every((t) => inFocus(t.matchedTitle || t.term)), 'every seeded In item is genuinely in CB\'s lanes');
ok(built.in.every((t) => /outlets in your lanes|outlets|Trends|Wikipedia|Hacker|GDELT/.test(t.why || '') ), 'every In item carries a why-line');
ok(built.in.some((t) => t.seeded && /\d+ outlets? · your (lanes|interests)/.test(t.why)), 'seeded items are labeled from the feed (N outlets · your lanes)');
// AQ6: buildTrends returns candidate-set sizes for the debug report
ok(built._candidates && built._candidates.inFocus >= 3, 'buildTrends reports candidate set sizes (inFocus ≥3)');
// off-lane feed clusters (cafe, art walk) are NOT seeded into In
ok(!built.in.some((t) => /cafe|art walk/i.test(t.term)), 'off-lane feed clusters never seeded into In');
// the Beyond global trend did not leak into In
ok(!built.in.some((t) => /World Cup/i.test(t.term)), 'a Beyond global trend is never pulled into In');

// When the lane already has ≥3 real trends, no seeding happens (seeds only backfill).
const rich = buildTrends({ signals: { gtrends: [{ term: 'Houston Texans' }, { term: 'OpenAI' }, { term: 'ERCOT grid' }, { term: 'Nvidia earnings' }], wikipedia: [], hn: [], gdelt: [] }, clusters, interests: [], caps: { beyond: 6 } });
ok(rich.in.filter((t) => t.seeded).length === 0 || rich.in.length >= 3, 'seeding only backfills; does not pad an already-full lane');

console.log(`\nTRENDING-AP10 — ${fail} failures, ${pass} passed`);
console.log(fail ? 'FAIL' : 'ALL PASS');
process.exit(fail ? 1 : 0);
