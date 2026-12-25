// R108 — the Morning five are the day's real news; statistics pages, supplements, shows and tips never brief. MOCKED, node only.
import { buildBrief } from '../../src/modules/briefing/types.js';
import { rankBriefing, pickFive, notAStory } from '../../src/modules/briefing/fiveThings.js';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const now = new Date(); now.setHours(9, 0, 0, 0); let k = 0;
const st = (title, source, min, desc = '') => ({ title, source, desc, link: `https://ex.test/${++k}`, pubDate: new Date(+now - min * 6e4).toISOString() });
const many = (titles, sources, min) => sources.map((s, i) => st(titles[i % titles.length], s, min + i * 7));
const OUT = ['Reuters', 'BBC', 'CNN', 'NPR', 'NBC News', 'CBS News', 'Politico', 'The Hill', 'Axios'];
const arts = {
  general: [
    ...many(['Russia and Ukraine begin Christmas truce after talks', 'Christmas truce between Russia and Ukraine takes effect', 'Russia, Ukraine begin Christmas truce as talks continue'], OUT.slice(0, 8), 60),
    ...many(['U.S. and China agree to extend trade truce for a year', 'U.S., China extend trade truce for another year', 'China and U.S. extend trade truce after call'], OUT.slice(0, 7), 90),
    ...many(['Christmas storm hits Midwest with heavy snow, travel delays', 'Heavy snow storm slams Midwest ahead of holiday travel', 'Winter storm brings heavy snow to Midwest, snarls travel'], OUT.slice(1, 7), 50),
    ...many(['Dutch court orders Meta to halt sale of smart glasses', 'Meta must halt smart glasses sale, Dutch court rules'], OUT.slice(0, 4), 120)],
  tech: [...many(['Singapore to bring criminal charges against Megaspeed', 'Singapore to charge Megaspeed over Nvidia chips'], ['Reuters', 'CNBC', 'TechCrunch', 'The Verge', 'Bloomberg'], 100), st('[AINews] Agent Oversight at Scale', 'Latent Space', 20), st('Tiny lab releases open model for farms', 'TechCrunch', 5)],
  sports: many(["Kevin Durant Says There's 'A Lot Of Misinformation' About His Exit From Nike", 'Kevin Durant says misinformation surrounds Nike exit'], ['ESPN', 'CBS Sports', 'Yahoo Sports'], 80),
  popculture: many(["Russell Brand's Production Company On Verge Of Being Shut Down", 'Russell Brand production company faces shutdown'], ['Deadline', 'Variety', 'People'], 70),
  bloom: [st('US natural gas storage', 'EIA', 5), st('Out now: The End of Year Supplement 2026', 'Data Center Dynamics', 8), st('Bloom Energy (BE) Stock Could Be 34% Below Fair Value Despite Rally', 'Simply Wall St', 12),
    st('Tolland Power opens new substation near port', 'Utility Dive', 15), ...many(["PJM's capacity shortfall more than doubles to 16.3GW amid surging data center demand", 'PJM capacity shortfall doubles to 16.3GW on data center demand'], ['Data Center Dynamics', 'Utility Dive'], 400), ...many(['US natural gas storage', 'US natural gas storage'], ['EIA', 'CNBC'], 30)],
};
const T = b => b.items.map(a => a.title), five = T(buildBrief('morning', arts, { now: +now })); console.log('  ' + five.join('\n  '));
for (const [re, n] of [[/Christmas truce/, 'the Ukraine truce'], [/trade truce/, 'the trade truce'], [/Megaspeed/, 'Megaspeed'], [/Meta/, 'the Meta ruling'], [/storm/i, 'the storm']]) ok(five.filter(t => re.test(t)).length === 1, `Morning has ${n}, once`);
ok(!five.some(t => /Durant|Brand|storage/.test(t)), 'no sports quote, no celebrity company, no statistics page');
const big = { ...arts, sports: many(['Tolland Hawks win World Series in Game 7 thriller', 'Hawks win World Series, beat Kelland in Game 7'], ['ESPN', 'CBS Sports', 'Yahoo Sports', 'AP', 'Reuters', 'USA Today', 'NBC News', 'CNN', 'BBC', 'Fox Sports', 'Bleacher Report', 'The Athletic'], 30) };
const b5 = T(buildBrief('morning', big, { now: +now })); ok(b5.filter(t => /World Series/.test(t)).length === 1, `one huge sports story still shows (${b5.length} rows)`);
const en = T(buildBrief('industry', arts, { now: +now, picks: ['bloom'] })); console.log('  energy: ' + en.join(' | '));
ok(/PJM/.test(en[0]), 'Energy leads with the story two outlets carry'); ok(!en.some(t => /Supplement|gas storage|Fair Value/.test(t)), 'no supplement, no statistics page, no stock tip in Energy'); ok(/substation/.test(en[1] || ''), 'then the newest');
for (const type of ['morning', 'full']) ok(!T(buildBrief(type, arts, { now: +now })).some(t => /AINews|Supplement|storage|Fair Value/.test(t)), `${type}: nothing that is not a story`);
// slot rules on scores
const r = (title, cat, score, outlets = 5) => ({ item: { title, source: 'Reuters', link: 'https://ex.test/r' + title, pubDate: now.toISOString() }, cat, score, outlets, members: [] });
const N = ['Kelland budget passes', 'Norvania court frees editor', 'Tolland bridge closes', 'Harwick mayor resigns', 'Quillport port strike ends', 'Selby dam reopens'];
const news = N.map((t, i) => r(t, 'general', 90 - i)), cats = a => pickFive(a).map(x => x.cat).join();
ok(cats([...news, r('Zephyrchip buys rival', 'business', 78)]) === 'general,general,general,general,business', '4 News, and another category within 10 points takes the fifth'); 
ok(cats([...news, r('Zephyrchip buys rival', 'business', 60)]) === 'general,general,general,general,general', '…but not from 26 points below');
ok(pickFive([r('Alpha plant opens', 'tech', 99), r('Bravo chip ships', 'tech', 98), r('Carlo phone sells out', 'tech', 97), ...news]).filter(x => x.cat === 'tech').length === 2, 'at most 2 from any other category');
ok(pickFive([r('Hawks win final', 'sports', 99, 9), r('Bears trade captain', 'sports', 98, 9), ...news]).filter(x => x.cat === 'sports').length === 1, 'at most 1 Sports');
for (const t of ['US natural gas storage', 'Weekly crude inventories', 'Average retail electricity prices by state', 'Best laptops to buy for the holidays', 'Out now: The End of Year Supplement 2026', '5 stocks to buy now']) ok(notAStory(t), `not a story: ${t}`);
for (const t of ['US natural gas storage falls more than expected', 'Fed raises rates', 'Senate passes budget 51-49', 'Oil prices jump 4% after strike', 'Storm kills three in Ohio']) ok(!notAStory(t), `a story: ${t}`);
console.log(`\nBRIEFING-FIVE-R108 — ${fail} failure(s)`); process.exit(fail ? 1 : 0);
