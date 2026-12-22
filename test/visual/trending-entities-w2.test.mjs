// W2 (AV): Sports Trending is a ranked ENTITY list, not a keyword cloud. rankTrendingEntities extracts
// the people/teams/events driving the day and drops the generic sport-word stoplist (league names,
// sport names, college, playoff, betting, season, week, game, team, coach…). Each row carries a
// proportional weight for a thin bar. Pure test over the entities module.
import { rankTrendingEntities } from '../../src/modules/trending-v2/entities.js';

let fail = 0; const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };

// Titles echoing CB's report day: Dickert, Michigan, Vikings, Kentucky recur; generic sport words
// (football/NBA/college/NFL/playoff/betting) are everywhere but must never become entity rows.
const items = [
  { title: 'Wake Forest fires Jake Dickert after a losing college football season' },
  { title: 'Jake Dickert out: Wake Forest moves on from the coach' },
  { title: 'Jake Dickert era ends at Wake Forest' },
  { title: 'Michigan upsets Ohio State in a Big Ten football classic' },
  { title: 'Michigan rallies past Penn State; college football playoff hopes alive' },
  { title: 'Michigan basketball cracks the NBA mock draft conversation' },
  { title: 'Minnesota Vikings clinch a playoff berth in the NFL' },
  { title: 'Minnesota Vikings sign a veteran for the playoff push' },
  { title: 'Kentucky routs Duke in college basketball' },
  { title: 'Kentucky bracketology: Pope’s squad a 3-seed' },
  { title: 'College football playoff betting odds and NFL week 14 lines' },
  { title: 'NBA betting promo: best sportsbook apps for the NBA season' },
  // R51 (c): ≥3 distinct stories from ≥2 outlets — a third Vikings / Kentucky story, and real outlets
  { title: 'Minnesota Vikings defense ranks first in sacks' },
  { title: 'Kentucky climbs to No. 5 in the AP poll' },
];
items.forEach((x, i) => { if (!x.source) x.source = ['ESPN', 'CBS Sports', 'On3', 'Yahoo Sports'][i % 4]; });
const rows = rankTrendingEntities(items, { max: 6 });
const keys = rows.map(r => r.key);
console.log('entities:', keys.join(', '));

ok(rows.length > 0 && rows.length <= 6, `≤6 entity rows (${rows.length})`);
ok(keys.includes('jake dickert') || keys.includes('dickert'), 'Dickert is an entity row');
ok(keys.some(k => k.includes('michigan')), 'Michigan is an entity row');
ok(keys.some(k => k.includes('vikings') || k.includes('minnesota')), 'the Vikings are an entity row');
ok(keys.some(k => k.includes('kentucky')), 'Kentucky is an entity row');
const generic = ['football', 'basketball', 'nba', 'nfl', 'college', 'playoff', 'playoffs', 'betting', 'season', 'week', 'game', 'team', 'coach', 'sports'];
const leaked = keys.filter(k => generic.includes(k));
ok(leaked.length === 0, `no generic sport words leak as entities (${leaked.join(', ') || 'none'})`);
ok(rows.every(r => typeof r.weight === 'number' && r.weight > 0 && r.weight <= 1), 'every row carries a 0–1 proportional weight for the bar');
ok(rows[0].weight === 1 || rows[0].count >= (rows[rows.length - 1].count || 0), 'rows are ranked by frequency (top first)');

console.log(`\nTRENDING-ENTITIES-W2 — ${fail ? fail + ' FAIL' : 'ALL PASS'}`);
process.exit(fail ? 1 : 0);
