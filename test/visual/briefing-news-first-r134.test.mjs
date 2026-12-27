// R134 — the Briefing leads with news. The booth, Dec 25: "Bronny James defends LeBron …" stood ahead of the strike on Kyiv,
// and four of five sentences were the headline again, one with "(The New York Times)" behind it. Fails on ed457f8. Node only.
import { morningFive, fullDay, sportsLast } from '../../src/modules/briefing/home-news.js';
import { checkLines, saysNoMore } from '../../src/modules/briefing/check.js';
import { boxItems } from '../../src/modules/briefing/types.js';
import { relist } from '../../src/modules/briefing/wait.js';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const now = Date.now(); let n = 0; const row = (title, cat, outlets, score) => ({ item: { title, link: `l${++n}`, source: 'Reuters', cat, pubDate: new Date(now - n * 6e5).toISOString() }, cat, outlets, score, home: n, members: [] });
const BR = 'Bronny James defends LeBron, bests dad in NBA\'s first father-son duel', KY = 'Russia strikes Kyiv minutes after the truce ended';
const five = [row(BR, 'sports', 9, 80), row(KY, 'general', 12, 78), row('King Charles gives Christmas message on unity', 'general', 8, 70), row('Finland boards tanker suspected of cutting cable', 'general', 6, 66), row('Trump signs chip export bill into law', 'general', 5, 60)];
const m = morningFive(five).five; ok(m.length === 5 && m[0].item.title === KY && m[4].item.title === BR, `Morning starts with Kyiv, the game goes last (${m.map(x => x.item.title.split(' ')[0]).join(', ')})`);
const f = fullDay([five[0], row('Texans clinch division with win over Titans', 'sports', 9, 79), ...five.slice(1)]); ok(f[0].item.title === KY && f.slice(-2).every(r => r.cat === 'sports'), 'Full day: the same, its Sports section last');
ok(sportsLast([five[0], row('Kelland mayor resigns', 'general', 2, 50)])[0].cat === 'sports', 'no news story with three outlets on the list → the order stands');
const items = m.map((r, rank) => ({ title: r.item.title, link: r.item.link, cat: r.cat, rank })); ok(boxItems({ body: '', items })[0].title === KY && boxItems({ body: '', items }).at(-1).title === BR, 'Home\'s box follows');
// the paragraph
const S = (title, source, about) => ({ title, source, about, link: title }), L = [
  S(KY, 'The New York Times', 'Air raid sirens sounded across the capital as residents gathered in metro stations before dawn.'), S('King Charles gives Christmas message on unity', 'BBC News', 'The monarch recorded the speech at a chapel near Windsor earlier this month.'), S('Finland boards tanker suspected of cutting cable', 'Reuters', 'Coast guard crews found drag marks on the seabed close to the damaged line.'), S('Trump signs chip export bill into law', 'AP', 'The measure limits sales of advanced processors to China for five years.'), S(BR, 'ESPN', 'The Lakers guard scored 18 points in a Christmas Day game in Cleveland.')];
const echo = checkLines(`[1] Russia strikes Kyiv minutes after truce ended (The New York Times).\n[2] King Charles gives a message on unity at Christmas.\n[3] A tanker suspected of cutting a cable is boarded by Finland.\n[4] The chip export bill is signed into law by Trump.\n[5] The guard scored 18 points in the Christmas Day game in Cleveland.`, L);
ok(echo.headlinesOnly && echo.body === '' && echo.repeats, 'four sentences that are the headline again → no paragraph, the list stands');
ok(echo.sentences.every(x => !/\((?:The New York Times|BBC|AP|ESPN|Reuters)/.test(x.text)), 'no outlet in brackets in any sentence');
const real = checkLines(`[1] Sirens sounded across Kyiv and residents gathered in metro stations as Russia struck.\n[2] King Charles recorded his Christmas message at a chapel near Windsor.\n[3] Finland boards a tanker suspected of cutting the cable, and drag marks were found on the seabed.\n[4] Trump signs chip export bill into law.\n[5] Bronny James bests dad in father-son duel.`, L);
ok(!real.headlinesOnly && real.body.length > 100, `three sentences with facts of their own, two without → the paragraph stands (${real.sentences.filter(x => x.replaced).map(x => x.why).join('; ') || 'none replaced'})`);
ok(saysNoMore('Trump signs the bill into law.', L[3]) && !saysNoMore('The bill limits sales of advanced processors to China.', L[3]), 'only the headline again / a fact from the description');
ok(checkLines('[1] Kelland (pop. 40,000) votes on Sunday.', [S('Kelland (pop. 40,000) votes on Sunday', 'Reuters', '')]).sentences[0].text.includes('(pop. 40,000)'), 'another bracket stays');
const saved = { body: 'x', lines: L.slice(0, 4).map(a => ({ link: a.link, text: `${a.title}.` })), items: L.slice(0, 4) }, re = relist(saved, { items: L.slice(0, 4), groups: [], watch: [], notes: [] }, 'morning'); ok(re.body === '' && re.headlinesOnly, 'a list chosen again follows the same rule');
console.log(`\nBRIEFING-NEWS-FIRST-R134 — ${fail} failure(s)`); process.exit(fail ? 1 : 0);
