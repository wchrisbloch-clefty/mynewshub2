// R84 — Trending: one row per event, and a label that is a complete phrase. Node; rows shaped like the Dec 23 report.
import { topicRows, dangles, clipHeadline, nounLabel } from '../../src/modules/threads/topics.js';
let fail = 0; const ok = (c, m) => { if (!c) fail++; console.log((c ? 'PASS ' : 'FAIL ') + m); };
const now = Date.now(), OUT = ['AP', 'Reuters', 'CNN', 'CBS News', 'NBC News', 'ABC News', 'BBC News', 'NPR News', 'Fox News', 'The Hill', 'Axios', 'Politico']; let i = 0;
const T = (n, age, ...titles) => Array.from({ length: n }, (_, k) => ({ title: titles[k % titles.length], source: OUT[(k + age) % OUT.length], cat: 'general', link: `https://x/${++i}`, pubDate: new Date(now - (age + k * 0.2) * 3600e3).toISOString() }));
export const DEC23 = () => [
  ...T(11, 1, 'Clint Eastwood, tough-guy movie star and Oscar-winning director, dies at 96', 'Clint Eastwood, Oscar-winning director and tough-guy star, dies at 96'),
  ...T(8, 1, "Trump says planned purchase of government-owned Red Cross HQ would be 'a donation'", 'Trump says his library foundation is buying Red Cross headquarters'),
  ...T(6, 2, 'Winter storm brings heavy Midwest snow, severe delays', 'Severe delays as heavy snow buries Midwest', 'Heavy snow, severe cold grip Midwest'),
  ...T(5, 2, 'Eisenkot immediate plan leans on hostage envoy', 'Eisenkot immediate plan: hostage envoy first, Trump told', 'Trump gets Eisenkot immediate plan on hostage envoy'),
  ...T(5, 3, 'Blizzard conditions snarl holiday travel', 'Holiday travel snarled by blizzard conditions from Midwest to Texas', 'Blizzard conditions, Texas tornado snarl Midwest holiday travel'),
  ...T(5, 3, 'Russian strikes hit Kyiv power plants, leaving thousands without heat', 'Russian strikes knock out Kyiv power plants'),
  ...T(4, 4, 'Trump-Eisenkot meeting ends without statement', 'Trump, Eisenkot meeting at Mar-a-Lago runs long', 'Trump and Eisenkot meet at Mar-a-Lago'),
  ...T(4, 5, 'High winds, colder temperatures move into North Texas', 'North Texas braces for high winds, colder temperatures'),
  ...T(4, 5, 'Former Kansas mayor who illegally voted receives Trump pardon', 'Kansas mayor who illegally voted gets a Trump pardon'),
  ...T(4, 6, 'DHS sets Feb. 15 deadline for states to share voter data', 'States face Feb. 15 deadline from DHS on voter data'),
];
const rows = topicRows(DEC23(), { now, max: 10 });
for (const r of rows) console.log(`    ${r.outlets} outlets / ${r.stories} stories  "${r.term}"  ← ${r.mergedFrom.join(', ')}`);
ok(rows.length >= 7 && rows.length <= 8, `10 rows before (Round 10 code), ${rows.length} now`);
const once = (re, name) => ok(rows.filter(r => re.test(`${r.term} ${r.lead}`)).length === 1, `${name}: one row`);
once(/Eisenkot/, 'Eisenkot (was 2)'); once(/snow|Blizzard|winds/i, 'the storm (was 3)'); once(/Red Cross/, 'Red Cross'); once(/Eastwood/, 'Eastwood'); once(/Kansas/, 'Kansas mayor pardon'); once(/Russian|Kyiv/, 'Russian strikes'); once(/DHS/, 'DHS deadline');
const storm = rows.find(r => /snow|storm/i.test(r.lead)); ok(storm.mergedFrom.length === 3 && storm.stories === 15, `the storm row holds all three threads (${storm.mergedFrom.join(', ')}; ${storm.stories} stories)`);
ok(rows.find(r => /Eisenkot/.test(r.lead)).mergedFrom.length === 2, 'Eisenkot holds both threads'); ok(rows.every(r => Array.isArray(r.mergedFrom) && r.mergedFrom[0] === r.threadId), 'every row lists where it came from');
ok(rows.every(r => !dangles(r.term) && r.term.split(' ').length >= 2 && r.term.split(' ').length <= 6 && /^[A-Z]/.test(r.term)), 'no label ends on a dangling word; 2–6 words; a capital first');
ok(rows.some(r => r.term === 'Trump-Eisenkot meeting'), 'a merged row takes the thread label over a cut headline ("Eisenkot immediate plan" is gone)');
ok(rows.some(r => r.term === 'Red Cross HQ sale') && rows.some(r => r.term === 'Clint Eastwood dies at 96'), 'the thread label and the name + what happened');
// the five bad labels of the report, by rule
for (const t of ['Trump says planned purchase', 'High winds, colder temperatures move', 'Former Kansas mayor who illegally voted', 'Senate votes to', 'Plans purchase of', 'Oil prices climb higher', 'Navy to move']) ok(dangles(t), `rejected: "${t}"`);
for (const t of ['Oil prices slip', 'Port strike ends', 'Clint Eastwood dies at 96', 'CDC measles plan', 'DHS sets Feb. 15 deadline', 'Russian strikes hit Kyiv power plants', 'Trump says talks will resume Monday']) ok(!dangles(t), `kept: "${t}"`);
ok(clipHeadline('Former Kansas mayor who illegally voted receives Trump pardon') === null, 'no complete cut → no cut');
ok(nounLabel({ q: 'kansas' }, ['Former Kansas mayor who illegally voted receives Trump pardon', 'Kansas mayor who illegally voted gets a Trump pardon']) === 'Kansas mayor pardon', 'then the noun phrase + what happened: "Kansas mayor pardon"');
ok(clipHeadline('Marlow Quist, tough-guy movie star and director, dies at 96') === 'Marlow Quist dies at 96', 'the description between the name and the verb goes');
// different events stay apart
const two = topicRows([...T(4, 1, 'Boeing machinists approve new contract', 'Boeing contract approved by machinists'), ...T(4, 2, 'Boeing 737 door plug lands in Oregon yard', 'Oregon yard finds Boeing 737 door plug'), ...T(4, 2, 'Florida hurricane cleanup starts in Tampa', 'Tampa starts hurricane cleanup'), ...T(4, 2, 'Ohio snow storm shuts Cleveland schools', 'Cleveland schools shut by snow storm')], { now });
ok(two.length === 4 && two.every(r => r.mergedFrom.length === 1), `four events stay four rows (${two.map(r => r.term).join(' · ')})`);
console.log(fail ? `\nFAIL (${fail})` : '\nTRENDING EVENTS R84: ALL PASS'); process.exit(fail ? 1 : 0);
