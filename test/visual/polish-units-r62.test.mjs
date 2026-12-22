// R49 / R62 / R63 — pure rules behind the phone hook, the new spoken modules, the headline label and
// the Sports hero. No browser. Invented names only.
import { buildTodayCards, TODAY_MAX } from '../../src/modules/today/cards.js';
import { weatherItems, scoreItems, expandPayload } from '../../src/modules/listen/modules.js';
import { buildDigest, speakNumbers } from '../../src/modules/listen/text.js';
import { rowLabel } from '../../src/modules/top-headlines/label.js';
import { sportsHero } from '../../src/modules/sports/hero-rule.js';
import { splitSeen, setSessionLastVisit, getSessionLastVisit } from '../../src/modules/since/index.js';
let fail = 0; const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };
const now = Date.now(), ago = m => new Date(now - m * 60e3).toISOString();
const cats = { general: { label: 'News' }, business: { label: 'Business' }, sports: { label: 'Sports' } };
const T = ['Harbor bridge reopens after inspection', 'Grain exports climb on river levels', 'City council passes flood bond', 'Museum returns stolen bronze horse', 'Rail strike ends after nine days', 'Vaccine plant opens in Tulsa', 'Lake ferry sinks, all rescued'];
const OUT = ['BBC', 'Reuters', 'NPR', 'CNN'], catOf = i => (i < 2 ? 'general' : i < 4 ? 'business' : i < 6 ? 'tech' : 'health');
const arts = {}; T.forEach((title, i) => OUT.forEach((source, k) => (arts[catOf(i)] = arts[catOf(i)] || []).push({ title, link: `https://${source}.test/${i}`, source, pubDate: ago(10 + i + k), desc: 'A plain summary sentence about the event itself.', cat: catOf(i) })));
const voices = [1, 2, 3].map(i => ({ title: 'Post ' + i, link: 'https://v.test/' + i, voice: 'Voice ' + i }));
const full = buildTodayCards({ arts, cats, breaking: [{ title: 'Dam gate fails north of Example City', link: 'https://x.test/b', source: 'Outlet 9', pubDate: ago(4), cat: 'general' }], since: { count: 12, label: '9:40 AM', items: [{ title: 'Newest one' }] }, voices, nextAt: now });
console.log('   ', full.map(c => c.kind).join(' → '));
ok(full.length <= TODAY_MAX && full.at(-1).kind === 'end' && full.filter(c => c.kind === 'end').length === 1, `fullest case: ${full.length} cards ≤9, END last`);
ok(full.filter(c => c.kind === 'five').length === 5 && full.filter(c => c.kind === 'voice').length === 1, 'five briefing stories; Voices only fill what is left under the cap');
ok(buildTodayCards({ arts: {}, cats }).map(c => c.kind).join() === 'end', 'nothing loaded → only END, no crash');
ok(!buildTodayCards({ arts, cats, since: null }).some(c => c.kind === 'since'), 'no last visit → no "Since" card');
ok(!buildTodayCards({ arts, cats }).some(c => c.kind === 'voice'), 'no Voices data → no voice card');
// spoken weather + scores
const wx = [{ name: 'Houston', temp: 61.4, desc: 'Cloudy', daily: [{ hi: 70.2, lo: 55 }, { hi: 48, desc: 'Rain' }] }, { name: 'Louisville', temp: null, desc: '' }];
ok(weatherItems(wx).length === 1 && /Houston: 61 degrees, cloudy\. High 70, low 55\. Tomorrow: rain, high 48\./.test(weatherItems(wx)[0].text), 'weather: real numbers only; a city with no reading is skipped');
const g = scoreItems([{ awayName: 'Hawks', homeName: 'Bears', awayScore: '20', homeScore: '24', state: 'in' }, { awayName: 'Hawks', homeName: 'Bears', awayScore: '20', homeScore: '24', state: 'post' }, { awayName: 'Hawks', homeName: 'Bears', awayScore: 0, homeScore: 0, state: 'in' }, { awayName: 'Hawks', homeName: 'Bears', awayScore: '', homeScore: 'x', state: 'in' }]);
ok(/Bears lead Hawks, 24 to 20/.test(g[0].text) && /Bears beat Hawks/.test(g[1].text) && /tied at 0/.test(g[2].text) && g.length === 3, 'scores: lead / beat / tied; an unreadable score is skipped');
for (const [k, p] of [['weather', { wx: wx.concat(Array.from({ length: 9 }, (_, i) => ({ ...wx[0], name: 'City ' + i }))) }], ['scores', { max: 8, games: Array.from({ length: 30 }, (_, i) => ({ id: i, awayName: 'Hawks', homeName: 'Bears', awayScore: i, homeScore: 24, state: 'post' })) }]]) {
  const e = expandPayload(p), d = buildDigest(e, { page: k, label: k, max: e.max }); const items = [].concat(d.items || d || []); const text = items.map(x => x.text || x).join(' ');
  ok(text.length > 40 && text.length <= 1500 && !/\d/.test(text) && !/financial advice/i.test(text), `${k} digest: ${text.length} chars ≤1500, numbers as words, no markets disclaimer`);
}
// R63-2 label rule
const L = (outlets, o) => rowLabel({ outlets, ...o });
ok(!/\d/.test(speakNumbers('Bears lead 24 to 20.')) && speakNumbers('Up 2.5 to 3.') === 'Up two point five to three.', 'a number before a full stop is spoken as words');
ok(L(1, {}) === 'Single source' && L(1, { developing: true }) === 'Single source' && L(1, { breaking: true }) === 'Single source', '1 outlet is never "Developing", however new');
ok(L(3, { developing: true }) === 'Developing' && L(3, {}) === '3 outlets' && L(4, { rung: 'confirmed' }) === 'Confirmed', '≥2 + growing → Developing; ≥2 not growing → "N outlets"; Confirmed unchanged');
// R63-3 hero rule
const A = { title: 'Solo takeaways column', n: 1 }, B = { title: 'Trade agreed', n: 3 }, C = { title: 'Injury report', n: 2 };
const opt = { outletsOf: a => a.n, isMyTeam: a => !!a.mine, rank: p => p.slice().sort((x, y) => y.n - x.n)[0] || null };
let r = sportsHero(A, [A, C, B], opt); ok(r.hero === B && /multi-outlet/.test(r.why), `1-outlet pick loses to a multi-outlet story (${r.why})`);
r = sportsHero({ ...A, mine: true }, [A, B], opt); ok(r.hero.mine && /My Teams/.test(r.why), 'a verified My Teams 1-outlet story may lead');
r = sportsHero(A, [A], opt); ok(r.hero === A && /no multi-outlet/.test(r.why), 'no multi-outlet story anywhere → keeps the pick, says so');
ok(sportsHero(C, [A, B, C], opt).hero === C && sportsHero(null, [], opt).hero === null, 'a ≥2-outlet pick stands; empty pool → no hero');
// R49 H2 boundary
const rows = [5, 20, 90, 200].map(m => ({ link: 'l' + m, pubDate: ago(m) }));
ok(splitSeen(rows) === null, 'no stored last visit → no boundary');
setSessionLastVisit(now - 60 * 60e3); const s = splitSeen(rows);
ok(s && s[0].length === 2 && s[1].length === 2, 'boundary splits at the last visit');
setSessionLastVisit(now); ok(getSessionLastVisit() === now - 60 * 60e3, 'the clock is captured once per app open (a tab change cannot reset it)');
ok(splitSeen(rows.slice(0, 2)) === null, 'nothing older → no divider');
console.log(`\nPOLISH-UNITS — ${fail} failure(s)`); process.exit(fail ? 1 : 0);
