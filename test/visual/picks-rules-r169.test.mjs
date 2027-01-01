// R169-R172, the rules without a browser: what is news, what never stands, whose subject it is, and where a sentence ends. Fails on 9fa2c04.
import fs from 'node:fs';
import { lateArts, LATE, STOOD, GOOD, FILLERS, OIL, MINES, GAS, LIBYA, STORM } from './dec31late.mjs';
const src = p => new URL('../../src/modules/' + p, import.meta.url), get = p => import(src(p));
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const { newsKind, mainPart, own, lasting } = await get('glance/news.js'), { todayGen, pagesGen, happeningGen, pageTops } = await get('glance/pick.js'), { drain } = await get('perf/sliced.js'), { splitSentences } = await get('listen/text.js'), { filler } = await get('importance/roundup.js'), { newsFirst } = await get('importance/index.js');
const kind = (title, cat = 'general') => newsKind({ title, cat });
for (const t of FILLERS) ok(kind(t, /Burrow/.test(t) ? 'sports' : /Cohen/.test(t) ? 'popculture' : 'tech') === 'never', `never: ${t.slice(0, 70)}`);
for (const [c, l] of Object.entries(GOOD)) for (const t of l) ok(kind(t, c) === (/^Trump Weighs/.test(t) ? 'maybe' : 'news'), `${/^Trump Weighs/.test(t) ? 'waits' : 'news'}: ${t.slice(0, 70)}`);
// other words than section 4's: the rules are general
for (const [t, c] of [['Dividend outlook for 2028: Three trends to watch', 'finance'], ['Hands-on: the new folding tablet', 'tech'], ['Ask Me Anything: Sleep Protocols', 'health'], ['Predictions for 2027 from our editors', 'general'], ['A running list of every merger this year', 'business'], ['Singer Blasts Rival On Stage: “He Never Wrote A Line Of It Himself”', 'popculture'], ['Smart lamp is 25 percent off for today only', 'tech']]) ok(['never', null].includes(kind(t, c)), `no row: ${t}`);
for (const [t, c] of [['Gold posts worst week since March as Fed weighs a cut', 'finance'], ['Regulator Apologizes for Lost Records', 'general'], ['Tiny implant slows a rare eye disease', 'health'], ['Court orders review of offshore wind permits', 'bloom'], ['Opec cuts its demand outlook for 2027', 'bloom'], ['Woodside Ships First LNG From $12.5B Project', 'bloom']]) ok(kind(t, c) === 'news', `news: ${t}`);
for (const t of ['Airline weighs a bid for its rival', 'Quarterback may miss the opener', 'Coach does not rule out a trade']) ok(kind(t, 'sports') === 'maybe', `waits: ${t}`);
ok(mainPart('Oil posts its biggest gain as Trump weighs strikes') === 'Oil posts its biggest gain', 'the first part is the point');
const code = ['glance/news.js', 'glance/pick.js', 'importance/roundup.js'].map(p => fs.readFileSync(src(p), 'utf8')).join('\n').replace(/^const LAND = .*$/m, ''); ok(!/mercedes|huberman|cohen|burrow|spacex|libya|starcloud|billboard|zollers|sutherland/i.test(code), 'no name of section 4 is in the code');

const arts = lateArts({ bare: true }), T = drain(todayGen({ arts, now: LATE })).rows, at = p => (T.find(r => r.page === p).row || { item: {} }).item.title;
for (const p of Object.keys(STOOD)) ok(GOOD[p].includes(at(p)), `Today, ${p}: ${at(p)}`); ok(GOOD.sports.includes(at('sports')) && /tariff/i.test(at('business')), 'Business and Sports keep theirs');
const only = { ...arts, health: arts.health.filter(a => a.title === STOOD.health) }; ok(!drain(todayGen({ arts: only, now: LATE })).rows.find(r => r.page === 'health').row, 'nothing passes: no row ("Quiet today")');
const F = drain(pagesGen({ arts, pages: ['general', 'bloom'], n: 3, said: true, now: LATE })); ok(F[0].rows[0].item.title === STORM && !F[0].rows[0].say && F[0].rows[0].outlets === 6, 'the story of six outlets leads News, with no sentence'); ok(F[0].rows.every((r, i, l) => !i || l[i - 1].outlets >= r.outlets), 'News goes by the number of outlets');
const H = drain(happeningGen({ arts, page: 'bloom', now: LATE })); ok(H[0].text === OIL && H[0].headline && H.slice(0, 3).every(l => [OIL, MINES, GAS].includes(l.row.item.title)), 'Energy: the oil price, the mines, the gas'); ok(!H.some(l => /Libya/.test(l.text)), 'no background line');
// the same background sentence under a headline that IS news: the headline stands in its place
const lib = { ...arts, bloom: [{ ...arts.bloom[0], title: 'Libya signs oil field deal with two drillers', desc: LIBYA, link: 'x1' }] }, L = drain(happeningGen({ arts: lib, page: 'bloom', now: LATE })); ok(lasting(LIBYA) && L.some(l => l.text === 'Libya signs oil field deal with two drillers'), 'a background sentence is replaced by the headline');
ok(!own('bloom', 'Trump hikes Canada auto tariffs to 35%') && own('bloom', OIL) && own('sports', 'anything') && own('tech', 'FTC sues a game maker', 'tech'), "a page's own subject");
ok(drain(pageTops([], LATE)).length === 0, 'no stories, no top');

// R171
for (const t of [STOOD.bloom, STOOD.tech, FILLERS[4], FILLERS[5], "See the photos: New Year's celebrations around the world", 'Hyundai Ioniq 9 review: big and quiet']) ok(filler(t), `waits behind the news: ${t.slice(0, 60)}`);
for (const t of ['Fed cuts its outlook for 2027', 'Court orders review of 400 cases', 'Israel delays offshore wind lease following internal review', 'Three stocks fall as oil jumps', 'Judge reviews photos in the trial']) ok(!filler(t), `does not wait: ${t}`);
const row = (title, i) => ({ title, source: 'S' + i, link: 'n' + i, importance: 50 - i, pubDate: new Date(LATE - i * 6e4).toISOString() }), N = newsFirst([row(STOOD.bloom, 0), row('Refinery restarts after a week of repairs', 1), row('Coal plant closes after 51 years', 2)], LATE); ok(N.length === 3 && N[2].title === STOOD.bloom && newsFirst([row(STOOD.bloom, 0)], LATE).length === 1, 'a page gets no shorter: the filler goes last');

// R172
for (const [s, n] of [['He called them “misbehaving.” “They’re misbehaving,” he said.', 2], ['He called them "misbehaving." "They\'re misbehaving," he said.', 2], ["It was 'over.' Then it began.", 2], ['“We won!” “We did it!”', 2], ['“Are we done?” Smith asked.', 1], ['He works for the U.S. Army. She does not.', 2], ['Mr. Smith left at 5 p.m. Friday.', 1]]) ok(splitSentences(s).length === n && splitSentences(s).join(' ') === s, `${n} sentence(s): ${s}`);
console.log(`\nPICKS-RULES-R169 — ${fail} failure(s)`); process.exit(fail ? 1 : 0);
