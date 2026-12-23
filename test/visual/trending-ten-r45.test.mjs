// R45 — Trending shows up to TRENDING_MAX (8, was 10), a CAP never a floor; R38 gates still apply.
import { capStripRows, finalStripRows, TRENDING_MAX, TRENDING_PHONE_FIRST, termKey } from '../../src/modules/trending-v2/index.js';
let fail = 0;
const ok = (c, m) => { if (c) console.log('PASS', m); else { fail++; console.log('FAIL', m); } };
ok(TRENDING_MAX === 8 && TRENDING_PHONE_FIRST === 5, 'TRENDING_MAX = 8 (single constant), phone shows 5 first');
// 14 synthetic candidates: 3 fail the R38 gates (rejected term, seeded generic one-word, franchise dup)
const good = ['Senate Farm Bill Vote', 'Lake Ontario Flooding', 'ERCOT Winter Reserve Margin', 'Port of Houston Expansion',
  'Fed Minutes Release', 'Kentucky Wildcats Recruiting', 'Hydrogen Hub Funding', 'Panama Canal Drought',
  'Texas Rail Merger', 'Arctic Blast Forecast', 'Starfall: Second Light'];
const cands = [
  ...good.map((term, i) => ({ term, why: `${i + 2} outlets` })),
  { term: 'Celebrity Feud Rumor', why: '2 outlets' },          // rejected upstream (in trendingRejected)
  { term: 'energy', why: 'Wikipedia' },                         // seeded generic one-word
  { term: 'Starfall: Night Tide', why: 'Wikipedia +9%' }, // franchise dup of 'Starfall: Second Light'
];
ok(cands.length === 14, '14 synthetic candidates');
const rejectedKeys = new Set([termKey('Celebrity Feud Rumor')]);
const passing = finalStripRows(cands, { rejectedKeys });
ok(passing.length === 11, `11 pass the gates (${passing.length})`);
const shown = capStripRows(cands, { rejectedKeys });
ok(shown.length === TRENDING_MAX, `${TRENDING_MAX} rendered (${shown.length})`);
ok(!shown.some(t => t.term === good[10] || t.term === good[8]), 'the 9th and 11th passing candidate is absent (cap, not a floor)');
ok(!shown.some(t => rejectedKeys.has(termKey(t.term))), 'no rendered row is in trendingRejected');
ok(!shown.some(t => t.term === 'energy'), 'no seeded generic one-word term');
const four = capStripRows(cands.slice(0, 4), { rejectedKeys });
ok(four.length === 4, `4 pass → 4 rendered, no padding (${four.length})`);
const none = capStripRows([cands[11], cands[12]], { rejectedKeys });
ok(none.length === 0, `0 pass → 0 rows (strip hidden) (${none.length})`);
console.log(`\nTRENDING-TEN-R45 — ${fail} failure(s)`);
console.log(fail ? 'FAIL' : 'ALL PASS');
process.exit(fail ? 1 : 0);
