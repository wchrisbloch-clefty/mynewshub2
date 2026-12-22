// W2 (AV): Sports Trending is a ranked ENTITY list, not a keyword cloud. topicRows (R66) groups
// the people/teams/events driving the day and drops the generic sport-word stoplist (league names,
// sport names, college, playoff, betting, season, week, game, team, coach…). Each row carries a
// proportional weight for a thin bar. Pure test over the entities module.
import { topicRows } from '../../src/modules/threads/topics.js'; // R66: the word-count engine is retired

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
items.forEach((x, i) => { x.pubDate = new Date(Date.now() - i * 6e5).toISOString(); if (!x.source) x.source = ['ESPN', 'CBS Sports', 'On3', 'Yahoo Sports'][i % 4]; });
const rows = topicRows(items, { max: 6 });
const keys = rows.map(r => r.key);
console.log('entities:', keys.join(', '));

// Round 9 / R66: a row is a topic — bare "Michigan" / "Kentucky" over unrelated stories are no longer rows.
ok(rows.length > 0 && rows.length <= 6, `1–6 topic rows (${rows.length})`);
ok(rows.some(r => /dickert|wake forest/i.test(r.term)), 'the Dickert firing is a topic row');
ok(!keys.some(k => /^(michigan|kentucky|minnesota)$/.test(k)), 'a bare school / state over unrelated stories is not a row');
const generic = ['football', 'basketball', 'nba', 'nfl', 'college', 'playoff', 'playoffs', 'betting', 'season', 'week', 'game', 'team', 'coach', 'sports'];
const leaked = keys.filter(k => generic.includes(k));
ok(leaked.length === 0, `no generic sport words leak as entities (${leaked.join(', ') || 'none'})`);
ok(rows.every(r => r.stories >= 3 && r.outlets >= 2), 'every row: ≥3 stories from ≥2 outlets');
console.log(`\nTRENDING-ENTITIES-W2 — ${fail ? fail + ' FAIL' : 'ALL PASS'}`);
process.exit(fail ? 1 : 0);
