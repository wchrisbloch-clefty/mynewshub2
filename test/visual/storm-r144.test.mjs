// R144 — a deadly storm told in three ways is one big story. Headlines from the live page of Dec 29; the storm's five outlets are
// ours. Pure. ROOT=<checkout> runs it on another build.
import { dec29, STORM, NOREASTER, FIVE, SEVERAL, US, isStormy } from './dec29fix.mjs';
const root = process.env.ROOT ? `file://${process.env.ROOT}/src/modules/` : new URL('../../src/modules/', import.meta.url).href, get = p => import(root + p);
let fail = 0; const ok = (c, m) => { if (!c) fail++; console.log((c ? 'PASS ' : 'FAIL ') + m); };
const NOW = Date.parse('2026-12-29T18:35:00Z'); Date.now = () => NOW;
const W = await get('weather/words.js'), { joinEntries, settle } = await get('top-stories/entries.js'), { sameSubject, kindOf } = await get('subject/index.js'), { topicRows } = await get('threads/topics.js'), { homeRowsGen, newsRowsGen, morningFive, fullDay } = await get('briefing/home-news.js'), { drain } = await get('perf/sliced.js'), { importanceScore } = await get('importance/index.js');
const deadly = t => !!(W.deadlyStorm && W.deadlyStorm(t));
let n = 0; const S = (title, source, h = 2, cat = 'general') => ({ title, source, cat, desc: '', pubDate: new Date(NOW - h * 36e5).toISOString(), link: 'https://x.test/' + ++n });
const E = (title, sources, h) => { const m = sources.map(s => S(title, s, h)); return { title, cat: 'general', source: m[0].source, pubDate: m[0].pubDate, members: m }; };
const perms = xs => xs.length < 2 ? [xs] : xs.flatMap((x, i) => perms([...xs.slice(0, i), ...xs.slice(i + 1)]).map(p => [x, ...p]));
// 1. the words
for (const t of [...STORM, 'Nor’easter batters the coast', 'Noreaster batters the coast', "Nor' easter batters the coast", 'Flooding kills 6 in Maryland', 'Storm brings flooding to New Jersey']) ok(W.isWeather(t), `weather: ${t}`);
const APART = ['Houston substation fire cuts power to 40,000 in Texas', 'Substation fire leaves 120,000 without power in Houston', 'Flooding in Asia kills 120', 'Floods kill 40 in Indonesia', 'A flood of applications hits New York colleges', 'Political storm grows in New York', 'Grid failure leaves 500,000 without power in Texas', 'Northeast power prices jump as demand climbs', 'Power outages cost New York businesses $5 billion', 'Flooding closes a road in Vermont'];
for (const t of APART) ok(!W.isWeather(t), `not weather: ${t}`);
// 2. one entry, whatever order they come in, each outlet once
const three = () => [E(NOREASTER, ['CBS News', 'USA Today'], 2), E(FIVE, ['ABC News', 'NBC News'], 1), E(SEVERAL, ['The Guardian', 'CBS News'], 1.5)];
{ const bad = perms([0, 1, 2]).filter(o => { const t = three(); return joinEntries(o.map(i => t[i])).length !== 1; }).length; ok(!bad, `the three are one entry in all 6 orders (${bad} split)`);
  const t = three(), s = settle(t); ok(new Set(s.members.map(m => m.source)).size === 5, `its outlets are a union: ${new Set(s.members.map(m => m.source)).size}, CBS once`); ok([FIVE, SEVERAL].includes((s.lead || t[0]).title), `the headline: "${(s.lead || t[0]).title}", with its toll`); }
{ const far = [['a storm in Texas the same day', E('Storm in Texas knocks out power to 200,000', ['CNN', 'Fox News'], 1)], ['the substation fire', E(APART[1], ['KHOU 11', 'CNN'], 1)], ['a flood in Asia', E(APART[2], ['BBC News', 'CNN'], 1)], ['the same storm two days before', E('Storm hits Northeast, killing 2', ['CNN', 'Fox News'], 40)]];
  for (const [what, e] of far) ok(joinEntries([...three(), e]).length === 2, `stays apart: ${what}`); }
{ const older = E('Storm kills 3 in the Northeast', ['CNN'], 6), newer = E('Storm kills 7 in the Northeast', ['CBS News'], 1), s = settle([older, newer]); ok(s.lead && /7/.test(s.lead.title), 'two that say the same: the newest toll is printed'); }
// 3. hard news, a forecast not
ok(deadly(FIVE) && deadly(SEVERAL) && deadly('Storm in Texas knocks out power to 200,000') && deadly('Hundreds of thousands lose power as storm hits New England'), 'deaths, or 100,000 in the dark, is hard news'); ok(!['Snow forecast for New England', 'Winter storm could leave 300,000 without power in Northeast', 'Storm leaves 4,000 without power in Maine', 'Heavy snow expected in the Midwest', 'Potentially deadly storm could hit Northeast'].some(deadly), 'a forecast or a small outage is not');
{ const sc = t => importanceScore({ ...S(t, 'AP News', 1), _members: [S(t, 'AP News', 1), S(t, 'CNN', 1)] }, { now: NOW, cat: 'general' }).parts?.category ?? importanceScore({ ...S(t, 'AP News', 1) }, { now: NOW, cat: 'general' }); console.log('    subject points:', JSON.stringify(sc(FIVE))?.slice(0, 80), '/', JSON.stringify(sc('Snow forecast for New England'))?.slice(0, 80)); }
// 4. one subject, one Trending row
ok(perms(STORM).every(([a, b]) => sameSubject(a, b)) && STORM.every(t => kindOf(t) === 'storm'), 'one subject'); ok(!sameSubject(FIVE, 'Storm in Texas knocks out power to 200,000') && !APART.some(t => sameSubject(t, FIVE)), 'and none of the others is');
{ const sts = [...['CBS News', 'USA Today', 'CNN'].map(s => S(NOREASTER, s)), ...['ABC News', 'NBC News', 'NPR'].map(s => S(FIVE, s, 1)), ...['The Guardian', 'AP News', 'BBC News'].map(s => S(SEVERAL, s, 1.5))], rows = topicRows(sts, { now: NOW }).filter(r => [...r.titles].some(isStormy)); ok(rows.length === 1, `one Trending row (${rows.length}): ${rows.map(r => r.outlets + ' outlets').join(', ')}`); }
// 5. the page of Dec 29
{ const o = { now: NOW, mkt: {}, kw: { sports: ['Clemson'] } }, arts = { general: dec29(NOW) }, six = drain(homeRowsGen(arts, o)).slice(0, 6), ev = drain(newsRowsGen(arts, o)), five = morningFive(ev).five, day = fullDay(ev), at = rs => rs.filter(r => isStormy(r.item.title));
  for (const [k, rs] of [["Home's six", six], ['Morning five', five], ['Full day', day]]) ok(at(rs).length === 1 && at(rs)[0].outlets === 5 && rs[0].item.title === US, `${k}: Cuba first, the storm once, ${at(rs).map(r => r.outlets)} outlets`); }
console.log(`\nSTORM-R144 — ${fail} failure(s)`); process.exit(fail ? 1 : 0);
