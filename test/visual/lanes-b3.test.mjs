// AV.2 B3 (remainder) — hard-news lanes by CONTENT: a celebrity NAME learned from the Pop Culture feeds'
// own recent titles keeps that person's gossip off General / Business / Tech / Energy / Health leads
// (unless ≥5 outlet families carry it — a famous actor's death is news); the "X recalls … plane /
// marriage" memoir framing is celebrity; Pop Culture still allows all of it. Pure.
import { laneVerdict, celebNamesFrom, namePairs, RECALL_RE } from '../../src/modules/lanes/index.js';
import { selectTopHeadlines } from '../../src/modules/top-headlines/select.js';
import { isCore } from '../../src/modules/ranking/rank.js';

let fail = 0; const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };
const pop = [
  'Lacey Turner forced to withdraw from Strictly after injury',
  'Lacey Turner thanks fans after Strictly exit',
  'Pedro Pascal joins new Western series',
  'Pedro Pascal and co-star spotted at premiere',
  'Box office: holiday weekend tops forecasts',
];
const names = celebNamesFrom(pop);
ok(names.has('lacey turner') && names.has('pedro pascal'), `celebrity names learned from Pop Culture titles (${[...names].join(', ')})`);
ok(!names.has('box office'), 'a generic phrase is not a learned name');
// B8: a Title-Case headline's word pairs are NOT names ("Major Explosion" was learned and rejected hard news).
const tc = celebNamesFrom(['Major Explosion And Emergency Evacuation Ordered', 'Major Explosion And Emergency Evacuation Ordered Downtown', 'Pedro Pascal joins Western', 'Pedro Pascal spotted']);
ok(!tc.has('major explosion') && tc.has('pedro pascal'), `Title-Case headlines teach no names (${[...tc].join(', ')})`);
ok(namePairs('Senate passes stopgap bill').length === 0, 'no false name pair in a hard-news headline');
for (const lane of ['general', 'business', 'tech', 'bloom', 'health']) {
  const v = laneVerdict({ title: 'Pedro Pascal spotted house-hunting in Austin', cat: 'general' }, lane, { celebNames: names, families: 2 });
  ok(!v.ok && v.reason === 'celebrity', `${lane}: a learned celebrity's gossip is rejected (${v.reason})`);
}
ok(laneVerdict({ title: 'Pedro Pascal hospitalized after on-set accident', cat: 'general' }, 'general', { celebNames: names, families: 6 }).ok, 'a ≥5-family story about the same person still leads (wide news)');
ok(!laneVerdict({ title: 'Charlie Sheen and Denise Richards recall armed agents boarding their plane', cat: 'general' }, 'general', {}).ok, '"recall … plane" memoir framing is celebrity');
ok(RECALL_RE.test('Star recalls marriage collapse in new memoir') && !RECALL_RE.test('Automaker recalls 200,000 vehicles over brake fault'), 'recall framing ≠ a product recall');
ok(laneVerdict({ title: 'Pedro Pascal spotted house-hunting in Austin', cat: 'popculture' }, 'popculture', { celebNames: names }).ok, 'Pop Culture still allows it');
// Through Top Headlines: a 2-family celebrity item is dropped from General.
const now = Date.now(); const iso = m => new Date(now - m * 60000).toISOString(); let n = 0;
const it = (title, src, m) => ({ title, source: src, cat: 'general', link: `https://ex.com/b3/${++n}`, pubDate: iso(m) });
const th = selectTopHeadlines([it('Pedro Pascal spotted house-hunting in Austin', 'Fox News', 20), it('Pedro Pascal spotted house-hunting in Austin', 'NY Post', 22),
  it('Senate passes stopgap bill as deadline nears', 'NPR News', 30), it('Senate passes stopgap bill as deadline nears', 'Axios', 32)], { now, lane: 'general', isCore, keyOf: a => a.link, celebNames: names });
ok(!th.some(r => /Pascal/.test(r.title)) && th.some(r => /stopgap/.test(r.title)), 'General Top Headlines drop the learned-celebrity item, keep hard news');
console.log(fail ? `\nLANES-B3: ${fail} FAIL` : '\nLANES-B3: ALL PASS');
process.exit(fail ? 1 : 0);
