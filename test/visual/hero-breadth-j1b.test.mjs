// AV.2 J1b (D2 / B2) — importance ranks BREADTH, the hero has a breadth floor, Top Stories spreads
// topics. Dec-13-shaped fixture: Lee Majors (13 families), Serbia (7 core), Mamdani (6), a 1-family
// CNBC Iran story (fresh), a 1-outlet DEA item, a lone Kashkari transcript, and four Trump events.
// Runs the REAL pure pieces the app uses: clusterStories → pickHero → importanceScore → rankHomeTop.
import { clusterStories } from '../../src/modules/clustering/index.js';
import { pickHero, importanceScore, expandMembers, coreFamilies } from '../../src/modules/importance/index.js';
import { rankHomeTop } from '../../src/modules/top-stories/select.js';
import { familySet } from '../../src/modules/ranking/family.js';

let fail = 0; const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };
const now = Date.parse('2026-12-13T21:40:00Z');
const iso = m => new Date(now - m * 60000).toISOString();
let n = 0;
const story = (title, sources, ageMin, cat = 'general', img = '') => sources.map((s, i) => ({ title, source: s, cat, link: `https://ex.com/j1b/${++n}`, pubDate: iso(ageMin + i), img: i === 0 ? img : '', desc: '' }));
const CORE13 = ['BBC News', 'NPR News', 'Fox News', 'CNN', 'ABC News', 'CBS News', 'NBC News', 'AP (Google News)', 'Reuters (Google News)', 'The Guardian US', 'Axios', 'Politico', 'Bloomberg'];
const items = [
  ...story('U.S. disputes Iran\'s claim it seized two oil tankers in the Gulf', ['CNBC Top News', 'CNBC Energy'], 8, 'general', 'https://img.example.com/iran.jpg'),
  ...story('Lee Majors, star of The Six Million Dollar Man, dies at 87', CORE13, 70, 'general', 'https://img.example.com/lee.jpg'),
  ...story('Blasts at Serbian arms plant kill 11, injure more than 1,600', ['BBC News', 'NPR News', 'Fox News', 'The Guardian US', 'Axios', 'CNN', 'ABC News'], 25),
  ...story('Mamdani unveils first budget as New York mayor with rent freeze', ['NPR News', 'CNN', 'ABC News', 'CBS News', 'Politico', 'The Guardian US'], 50),
  ...story('DEA warns of pink cocaine spreading through nightlife scene', ['CBS News'], 15),
  ...story('Transcript: Neel Kashkari on Face the Nation', ['CBS News'], 12),
  ...story('Trump signs order on federal hiring freeze extension', ['Fox News', 'Axios', 'Politico'], 40),
  ...story('Trump hosts Saudi crown prince at White House dinner', ['CNN', 'NBC News', 'ABC News'], 55),
  ...story('Trump pardons former congressman convicted of fraud', ['Politico', 'NPR News', 'CBS News'], 65),
  ...story('Trump says tariffs on Mexico will rise in January', ['Bloomberg', 'Reuters (Google News)', 'AP (Google News)'], 75),
];
const ctx = { now, cat: 'general' };
const reps = clusterStories(items);
const key = a => a.link;
const pick = pickHero(reps, ctx, { storyKey: key, usableImage: u => !!u, now });
const hero = pick && pick.hero;
console.log('hero:', hero && hero.title, '| score', pick && pick.score);
ok(hero && /Lee Majors|Serbian/.test(hero.title), `hero = Lee Majors or Serbia (got "${hero && hero.title}")`);
ok(!/Iran/.test(hero && hero.title), 'the 1-family CNBC Iran story is not the hero');

// importance rows: breadth scales with families; the old "breadth:11, outlets:1" on every row is gone.
const scored = reps.map(r => { const mem = expandMembers(r); return { r, mem, imp: importanceScore({ ...r, _clusterMembers: mem }, ctx) }; });
const lee = scored.find(x => /Lee Majors/.test(x.r.title));
const iran = scored.find(x => /Iran/.test(x.r.title));
ok(lee.imp.parts.outlets >= 8 && lee.imp.parts.breadth > iran.imp.parts.breadth, `breadth scales with families (Lee ${lee.imp.parts.outlets} fam / breadth ${lee.imp.parts.breadth} vs Iran ${iran.imp.parts.outlets} / ${iran.imp.parts.breadth})`);
ok(scored.filter(x => x.imp.parts.outlets === 1 && x.imp.parts.breadth === 11).length < scored.length, 'not every row reads breadth:11 outlets:1');
const tr = scored.find(x => /Transcript/.test(x.r.title));
ok(tr.imp.parts.pen.includes('transcript'), `a lone transcript is penalised (${tr.imp.parts.pen.join(',')})`);

// Breadth floor on its own: a fresh 1-family story that out-SCORES a ≥5-core, ≤2h cluster still loses.
const floorItems = [
  ...story('Exclusive: Fed official sees no AI bubble in markets', ['CNBC Top News'], 2, 'general', 'https://img.example.com/x.jpg'),
  ...story('Earthquake of magnitude 6.8 strikes off northern Japan coast', ['BBC News', 'NPR News', 'CNN', 'ABC News', 'Fox News'], 100),
];
const fp = pickHero(clusterStories(floorItems), { ...ctx, marketTrigger: true, marketDominant: true, keywords: ['fed', 'ai', 'bubble', 'markets'] }, { storyKey: key, usableImage: u => !!u, now });
ok(fp && /Earthquake/.test(fp.hero.title), `breadth floor: ≥5 core families ≤2h beats a 1-family story (got "${fp && fp.hero.title}")`);

// Top Stories (hero + 5): ≥3 rows with ≥3 families; transcript and DEA not in; ≤2 Trump rows; rank = score order.
const pool = scored.filter(x => hero && x.r.title !== hero.title).map(x => ({ key: x.r.link, cat: 'general', source: x.r.source, title: x.r.title, clusterSize: familySet(x.mem).size, pubDate: x.r.pubDate, importance: x.imp.score, _fam: familySet(x.mem).size }));
const keys = rankHomeTop(pool, { max: 5, seedSources: [hero.source], seedTitles: [hero.title] });
const rows = [{ title: hero.title, _fam: familySet(expandMembers(hero)).size, importance: pick.score }, ...keys.map(k => pool.find(p => p.key === k))];
console.log('Top Stories:', rows.map(r => `${r.title.slice(0, 40)} [${r._fam}f ${r.importance}]`));
ok(rows.filter(r => r._fam >= 3).length >= 3, `≥3 Top Stories rows carry ≥3 families (${rows.filter(r => r._fam >= 3).length})`);
ok(!rows.some(r => /Transcript/.test(r.title)), 'the Kashkari transcript is not a Top Story');
ok(rows.filter(r => /\bTrump\b/.test(r.title)).length <= 2, `≤2 Trump rows (${rows.filter(r => /\bTrump\b/.test(r.title)).length})`);
const sec = rows.slice(1).map(r => r.importance);
ok(sec.every((v, i) => i === 0 || sec[i - 1] >= v), `secondary rows are in score order (${sec.join(' ≥ ')})`);
ok(coreFamilies(expandMembers(reps.find(r => /Lee Majors/.test(r.title)))) >= 8, 'Lee Majors core families ≥8');

console.log(fail ? `\nHERO-BREADTH-J1B: ${fail} FAIL` : '\nHERO-BREADTH-J1B: ALL PASS');
process.exit(fail ? 1 : 0);
