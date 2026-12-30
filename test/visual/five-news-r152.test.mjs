// R152 — hard news before a bowl-game list in the Morning five; a game is told by its result. Pure.
import { NIGHT, JETS, WACKY, RESULT, TAIWAN, night, load } from './dec29night.mjs';
const { get, ok, end } = await load(), { newsRowsGen, morningFive, fullDay, plainResult = () => null } = await get('briefing/home-news.js'), { drain } = await get('perf/sliced.js');
const run = o => { const arts = {}; for (const a of night(o)) (arts[a.cat] ??= []).push(a); const rows = drain(newsRowsGen(arts, { now: NIGHT, mkt: {} })); return { five: morningFive(rows).five, day: fullDay(rows) }; }, T = rs => rs.map(r => r.item.title), game = t => /Oklahoma State/.test(t);
// at 10:02 pm the court ruling was not among the stories with a place, so it is left out here: five places, four other news stories
const { cuba, rest, jets, bowl } = await import('./dec29night.mjs'), five = (...xs) => { const arts = {}; for (const a of xs.flat()) (arts[a.cat] ??= []).push(a); return T(morningFive(drain(newsRowsGen(arts, { now: NIGHT, mkt: {} }))).five); };
const tonight = five(cuba(), rest(), jets(), bowl(6)); console.log('    ' + tonight.join('\n    ')); ok(tonight.length === 5 && tonight[4] === JETS && !tonight.some(game), 'tonight: the jets are fifth, the bowl list is out');
for (const n of [2, 3]) ok(!five(cuba(), rest(), jets(), bowl(n)).some(game), `${n} outlets on the game: stays out, as before`);
const quiet = five(cuba(), rest(), bowl(6)); ok(quiet.length === 5 && quiet[4] === RESULT, `no such news waiting: the bowl result is there (${quiet[4]})`);
ok(five(cuba(), rest(), jets(3), bowl(6)).some(game), 'three outlets on the jets are not four: the game keeps its place');
const gala = jets().map(a => ({ ...a, title: 'How to keep a houseplant alive through winter' })); ok(five(cuba(), rest(), gala, bowl(6)).some(game), 'a soft story four outlets carry takes nothing from it');
ok(five(cuba(), rest(), bowl(6, false))[4] === WACKY || game(five(cuba(), rest(), bowl(6, false))[4]), "no outlet has a plain result: today's headline stays");
const day = T(run({ games: 6 }).day); ok(day.includes(RESULT) && !day.includes(WACKY), 'Full day: the plain result, not the list'); ok(day.includes(JETS) && day.includes(TAIWAN), 'and the news is there');
for (const t of [RESULT, 'Clemson loses to Oklahoma State, 44-21', 'Pop-Tarts Bowl: Oklahoma State tops Clemson', 'Texans rout Titans 31-7']) ok(plainResult(t) === true, `a plain result: ${t}`);
for (const t of [WACKY, 'Watch: Oklahoma State beats Clemson', 'Oklahoma State vs. Clemson prediction, odds', 'How Oklahoma State beat Clemson', 'Clemson coach fired after season', 'Oklahoma State beats Clemson: highlights', 'Can Clemson beat Oklahoma State?']) ok(plainResult(t) === false, `not one: ${t}`);
end('FIVE-NEWS-R152');
