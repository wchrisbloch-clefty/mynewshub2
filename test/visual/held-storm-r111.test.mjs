// R111 — two frozen Top Story rows that turn out to be one story become one row, and nothing above the gap moves.
// Fails on b6e4460 (the second row was returned unchanged). Invented names, the three headline shapes of Dec 24. Pure.
import { refreshHeld } from '../../src/modules/stable-list/heldList.js';
import { buildThreads } from '../../src/modules/threads/index.js';
let fail = 0; const ok = (c, m) => { if (!c) fail++; console.log((c ? 'PASS ' : 'FAIL ') + m); };
const now = Date.now(); let n = 0; const key = a => a.title.toLowerCase().slice(0, 60);
const S = (title, source = 'AP News', h = 2) => ({ title, source, cat: 'general', pubDate: new Date(now - h * 36e5).toISOString(), link: 'https://x.test/' + ++n });
const row = (...ms) => ({ ...ms[0], _members: ms });
const others = ['Senate passes farm bill', 'Port strike ends in Kelland', 'Velmar resigns as party leader', 'Court blocks tariff order'].map(t => row(S(t))), next = row(S('Rail merger wins approval'));
const same = (what, a1, a2) => {
  const held = [others[0], row(a1), others[1], row(a2), others[2], others[3]], joined = { ...a1, _members: [a1, a2, S(a1.title + ' again', 'CNN')] }, live = [joined, others[0], others[1], others[2], others[3], next];
  const out = refreshHeld(held, live, key), t = out.map(x => x.title);
  ok(t.filter(x => x === a1.title || x === a2.title).length === 1, `${what}: one row for it`); ok(out.length === 6, `${what}: still 6 rows (${out.length})`);
  ok(t.slice(0, 3).join() === held.slice(0, 3).map(x => x.title).join() && t[3] === others[2].title && t[5] === next.title, `${what}: rows above the gap stay, the new story comes last`);
  ok(out[1]._members.length === 3, `${what}: it has every outlet`);
  ok(refreshHeld(out, live, key) === out, `${what}: a second pass changes nothing`);
  const led = { ...a2, title: 'A third wording leads the live story', link: 'https://x.test/z', _members: [a1, a2] }; ok(refreshHeld(held, [led, ...live.slice(1)], key).filter(x => x.title === a1.title || x.title === a2.title).length === 1, `${what}: found through its members too`);
  ok(refreshHeld([row(a1), row(a2)], [joined], key).length === 1, `${what}: fewer rows only when no story is left`);
  const inside = { ...S('Its own headline is nowhere in the live list'), _members: [a2] }; ok(refreshHeld([row(a1), inside, others[0]], live, key).every(x => x !== inside), `${what}: a row whose members sit in another row's story is that story`);
};
const EVE = S('Christmas Eve storm brings flood threat to East Coast, blizzard conditions in Midwest', 'NBC News', 1), HAZ = S('Hazardous winter storm system disrupts holiday travel', 'CBS News', 6), MAPS = S('Weather Maps and Snow Tracker: Storms Make for a Messy Christmas Travel Week', 'NYT > U.S.', 20);
same('storm', EVE, HAZ); same('not weather', S('Kelland and Norvania extend truce', 'BBC News'), S('Truce between Norvania and Kelland holds for another week', 'Reuters'));
ok(refreshHeld([others[0], others[1]], [others[1], others[0]], key).map(x => x.title).join() === [others[0], others[1]].map(x => x.title).join(), 'two different stories stay two, in order');
// the storm once per page: Top now and Latest leave it out, it is behind the "+N related" of its Top Story
for (const [w, top] of [['joined', { ...EVE, _members: [EVE, HAZ, S('Midwest blizzard snarls holiday travel', 'CNN', 3)] }], ['alone', row(EVE)]]) {
  const county = S('Tornado damages homes in Harlan County', 'WTOP News'), politics = S('Political storm over holiday travel bill grows', 'Politico'), r = buildThreads([others[0], top], [HAZ, MAPS, county, politics], { keyOf: key });
  ok(r.hiddenKeys.has(key(HAZ)) && r.hiddenKeys.has(key(MAPS)) && r.related.get(key(EVE)).length === 2, `${w}: the other two write-ups are behind it (${(r.related.get(key(EVE)) || []).length})`);
  ok(!r.hiddenKeys.has(key(county)) && !r.hiddenKeys.has(key(politics)), `${w}: a county tornado and a political storm stay on the page`);
}
console.log(fail ? `\nFAIL (${fail})` : '\nHELD STORM R111: ALL PASS'); process.exit(fail ? 1 : 0);
