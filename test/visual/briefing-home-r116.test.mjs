// R116 — the Morning five are Home's own top News; opinion never qualifies; Full day is ranked. Node only, invented names,
// shaped like Dec 25 (docs/batch-BH-report.md).
import { buildBrief, topRanked } from '../../src/modules/briefing/types.js';
import { homeRowsGen, sectionOf } from '../../src/modules/briefing/home-news.js';
import { drain } from '../../src/modules/perf/sliced.js';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const now = new Date(); now.setHours(10, 25, 0, 0); let k = 0;
const st = (title, source, min, path = 'news') => ({ title, source, desc: '', link: `https://ex.test/${path}/${++k}`, pubDate: new Date(+now - min * 6e4).toISOString() });
const OUT = ['BBC', 'Reuters', 'CNN', 'NPR', 'The New York Times', 'NBC News', 'CBS News', 'Politico', 'The Hill', 'Axios'];
const many = (titles, n, min, from = 0, path) => Array.from({ length: n }, (_, i) => st(titles[i % titles.length], OUT[(from + i) % OUT.length], min + i * 6, path));
export const arts = {
  general: [
    ...many(['Pope Aurelio urges peace in first Christmas blessing', 'Pope Aurelio calls for peace in Christmas blessing', 'In first Christmas blessing, Pope Aurelio pleads for peace'], 9, 40),
    ...many(['Marlowe says he will sign chip export bill', 'President Marlowe will sign chip export bill, he says', 'Marlowe to sign chip export bill after House vote'], 7, 60, 2),
    ...many(['King Osric warns AI must not eclipse humanity in Christmas speech', 'King Osric uses Christmas speech to warn on AI', 'AI must not eclipse humanity, King Osric warns in Christmas speech'], 6, 70, 1),
    ...many(['Norvania says downed object was likely a Kelland cruise missile', 'Downed object was likely Kelland cruise missile, Norvania says', 'Norvania: object shot down likely Kelland cruise missile'], 6, 50, 3),
    ...many(['Tolland and Selby truce holds on first day as talks resume', 'Truce between Tolland and Selby holds as talks resume', 'Tolland, Selby truce holds through first day'], 7, 60, 4),
    ...many(['Christmas storm dumps snow across Midwest, snarling travel', 'Snow storm snarls Christmas travel across Midwest', 'Midwest storm: heavy snow snarls Christmas travel'], 5, 80, 5),
    // sports that came through general feeds
    ...many(['Tate Renwick denied franchise catch record in Hawks win', 'Hawks win but Tate Renwick denied franchise catch record', 'Renwick denied Hawks franchise catch record on final play'], 3, 30, 6),
    ...many(['Harwick Knicks sign Lund to four-year contract before Christmas game', 'Lund, Knicks agree to four-year contract', 'Knicks sign guard Lund to four-year contract'], 3, 35, 2),
    ...many(["Pellham: Coach Dorn's Tate Renwick Oversight Could Be His Downfall With Hawks"], 2, 25, 6),
    ...many(['The chip bill is a gift to Kelland'], 4, 20, 5, 'opinion')],
  finance: [st('Is it fair to ask a family member for a loan right before Christmas?', 'MarketWatch', 30), st('The most popular Moneyist column of 2026 is about a will', 'MarketWatch', 35), ...many(['Quantel shares jump after chip bill news', 'Quantel stock jumps on chip bill'], 3, 45, 1)],
  sports: [st('The Gift That Keeps on Giving For the Harwick Astros', 'Harbor Fan Blog', 20), ...many(['Harwick Texans clinch division with win over Bears', 'Texans clinch division, beat Bears'], 5, 100, 1)],
  bloom: [st('Tolland Power opens new 400MW substation near port', 'Utility Dive', 60), st('Kelland grid operator approves winter reserve plan', 'E&E News', 90)],
  tech: [...many(['Zephyrchip warns of new flaw in office software', 'New flaw found in office software, Zephyrchip warns'], 1, 55, 7)],
  comedy: [st('Area man still wrapping gifts', 'The Daily Jest', 15)],
};
const T = b => b.items.map(a => a.title), am = buildBrief('morning', arts, { now: +now, exclude: ['comedy'] }), five = T(am);
const home = drain(homeRowsGen(arts, { now: +now })).filter(r => sectionOf(r) === 'general').slice(0, 6).map(r => r.item.title);
console.log('  HOME NEWS\n   ' + home.join('\n   ') + '\n  FIVE\n   ' + five.join('\n   ')); for (const m of am.missed) console.log(`  missed: ${m.title} — ${m.why}`);
for (const [re, n] of [[/Pope/, 'the Pope'], [/chip export bill/, 'the chip bill'], [/cruise missile/, 'the missile'], [/truce/i, 'the truce'], [/storm|King Osric/i, 'the storm or the King']]) ok(five.filter(t => re.test(t)).length === 1 || (/storm/.test(re.source) && five.some(t => re.test(t))), `the five have ${n}`);
ok(five.length === 5, 'five rows'); const four = home.slice(0, 4); ok(four.every(t => five.includes(t) || am.missed.some(m => t.startsWith(m.title))), "Home's top four News entries are in the five, or the debug report says why not");
const SPORT = /Renwick|Knicks|Texans|Astros/; ok(five.filter(t => SPORT.test(t)).length <= 1, `at most one Sports story, whatever feed it came through (${five.filter(t => SPORT.test(t)).length})`);
// both sports stories wide enough to qualify, and little else: exactly one gets in
const two = { general: [...arts.general.slice(0, 22), ...many(['Tate Renwick denied franchise catch record in Hawks win', 'Renwick denied Hawks franchise catch record'], 9, 5), ...many(['Harwick Knicks sign Lund to four-year contract', 'Lund, Knicks agree to four-year contract'], 9, 8)] };
ok(T(buildBrief('morning', two, { now: +now })).filter(t => SPORT.test(t)).length === 1, 'two wide sports stories from general feeds give one');
const full = buildBrief('full', arts, { now: +now, exclude: ['comedy'] }); for (const g of full.groups) console.log(`  FULL ${g.cat}: ${g.items.map(a => `#${a.rank + 1} ${a.title}`).join(' | ')}`);
const ALL = [...five, ...T(full), ...['finance', 'sports', 'general'].flatMap(c => T(buildBrief('industry', arts, { now: +now, picks: [c] })))];
ok(!ALL.some(t => /Moneyist|family member|Gift That Keeps|Oversight|gift to Kelland/.test(t)), 'no advice column, fan piece or opinion in any type');
const per = Object.fromEntries(full.groups.map(g => [g.cat, g.items.length])); ok(full.items.length <= 12 && per.general <= 6 && Object.entries(per).every(([c, n]) => c === 'general' || n <= 3), `Full day: ${JSON.stringify(per)}, 12 at most`);
ok(full.groups[0].cat === 'general' && full.groups.slice(1).every((g, i, a) => !i || a[i - 1].items[0].rank < g.items[0].rank), 'News first, then the sections in the order of their best story');
ok(full.groups.some(g => g.cat === 'bloom') && !full.groups.some(g => g.cat === 'sports' && g.items.some(a => /Astros/.test(a.title))), 'one-outlet hard news counts in Energy, not in Sports');
ok(!buildBrief('full', { ...arts, tech: [] }, { now: +now }).groups.some(g => g.cat === 'tech'), 'a section with nothing worth showing is left out');
const top = topRanked(full.items); ok(top.length === 5 && top.every((a, i) => a.rank === i) && topRanked(am.items).map(a => a.title).join() === five.join(), `Home's box after noon: the five highest-ranked (${top.map(a => a.cat).join(', ')})`);
console.log(`\nBRIEFING-HOME-R116 — ${fail} failure(s)`); process.exit(fail ? 1 : 0);
