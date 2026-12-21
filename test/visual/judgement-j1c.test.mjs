// AV.2 J1c — D3 (sports on General), B1 (event clustering) and B3 (junk lanes) on Dec-13-shaped
// fixtures, through the real pure pieces: clusterStories, laneVerdict, pickHero, rankHomeTop and
// selectTopHeadlines. Junk is never deleted — it is only kept from LEADING (it stays in Latest).
import { clusterStories } from '../../src/modules/clustering/index.js';
import { laneVerdict } from '../../src/modules/lanes/index.js';
import { pickHero, importanceScore, expandMembers } from '../../src/modules/importance/index.js';
import { rankHomeTop } from '../../src/modules/top-stories/select.js';
import { selectTopHeadlines } from '../../src/modules/top-headlines/select.js';
import { familySet } from '../../src/modules/ranking/family.js';
import { isCore } from '../../src/modules/ranking/rank.js';

let fail = 0; const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };
const now = Date.parse('2026-12-13T21:40:00Z');
const iso = m => new Date(now - m * 60000).toISOString();
let n = 0;
const S = (title, sources, ageMin, cat = 'general') => sources.map((s, i) => ({ title, source: s, cat, link: `https://ex.com/j1c/${++n}`, pubDate: iso(ageMin + i), img: '', desc: '' }));
const one = (title, source, ageMin, cat = 'general') => S(title, [source], ageMin, cat)[0];

// ── B1: event clustering ──
const together = (titles, label, cat = 'general') => {
  const items = titles.map((t, i) => one(t, ['Reuters (Google News)', 'The Guardian US', 'CBS News', 'ESPN', 'Pro Football Talk', 'Bleacher Report'][i % 6], 20 + i * 15, cat));
  const cs = clusterStories(items);
  ok(cs.length === 1, `${label} → ONE cluster (${cs.length})`);
};
const apart = (titles, label, cat = 'general') => {
  const items = titles.map((t, i) => one(t, ['Fox News', 'NPR News', 'Axios'][i % 3], 20 + i * 10, cat));
  const cs = clusterStories(items);
  ok(cs.length === titles.length, `${label} stay apart (${cs.length} clusters)`);
};
together(['Trump urges Zelenskiy to go to Moscow for peace talks',
  'Trump raises voice at Zelenskyy and urges trip to Moscow in tense phone call',
  "Trump says Ukraine war needs to end, presses Zelensky on Moscow trip"], 'the 3 Trump–Zelenskyy titles (aliases, word order)');
together(['Jaguars rule out Parker Washington; J.K. Dobbins to play', 'Jaguars rule Parker Washington out for Monday night'], 'the 2 Jaguars / Parker Washington titles', 'sports');
together(['Lions place Penei Sewell on injured reserve with knee sprain', 'Penei Sewell placed on IR by Lions after knee injury'], 'Penei Sewell IR variants', 'sports');
// R14 (b) supersedes J1c here: a transcript / Sunday-show page never joins a news cluster.
apart(['Transcript: Neel Kashkari on Face the Nation', "Fed's Kashkari says he sees no signs AI is a bubble"], 'the 2 Kashkari pieces (transcript stays out of the news cluster — R14)');
apart(['Trump signs order on federal hiring freeze extension', 'Trump pardons former congressman convicted of fraud'], 'Trump hiring-freeze order vs pardon');
apart(['Trump signs order on federal hiring freeze extension', 'Trump signs tariff order on Mexican imports'], 'two different Trump signings (one shared object word only)');
apart(['Lions place Penei Sewell on injured reserve', 'Lions rule out Amon-Ra St. Brown with ankle injury'], 'two different Lions players\' injuries', 'sports');
together(['Blasts at Serbian arms plant kill 11, injure more than 1,600', 'Explosions at Serbia arms factory kill 11'], 'Serbia (still merges)');

// ── D3 + B3: who may lead Home ──
const followedTeam = a => /\bTexans\b/i.test(a.title || '');
const items = [
  ...S('Blasts at Serbian arms plant kill 11, injure more than 1,600', ['BBC News', 'NPR News', 'Fox News', 'The Guardian US', 'Axios', 'CNN', 'ABC News'], 25),
  ...S('Man United relegation fears grow after another home defeat', ['ESPN NFL', 'ESPN NBA', 'CBS Sports NFL', 'The Guardian US'], 10),
  ...S('WATCH: Houston Texans execute fake punt', ['Fox News', 'CBS News'], 12),
  ...S('Texans star Nico Collins ruled out with torn ACL', ['ESPN NFL', 'NBC Sports', 'CBS Sports NFL', 'Fox Sports', 'Yahoo Sports'], 18),
  ...S('Fort Bend Elkins vs Houston Math Science & Tech Boys Soccer - Dec 13, 2026', ['Chron.com', 'KHOU Houston'], 20),
  ...S('American University vs. Maryland Eastern Shore (Dec 13, 2026) Live Score', ['ESPN CBB', 'CBS Sports CBB'], 15),
  ...S('Gulf States Sportswatch Daily Listings', ['NBC News', 'CBS News'], 30),
  ...S('Photo Of Crowd In Fourth Quarter Of Bears Game Is Embarrassing', ['Fox News', 'NY Post'], 22),
  ...S('Lacey Turner forced to withdraw from Strictly after injury', ['BBC News', 'The Guardian US'], 30),
  ...S('Mamdani unveils first budget as New York mayor with rent freeze', ['NPR News', 'CNN', 'ABC News', 'CBS News', 'Politico', 'The Guardian US'], 50),
  ...S('Trump signs order on federal hiring freeze extension', ['Fox News', 'Axios', 'Politico'], 40),
  ...S('Trump pardons former congressman convicted of fraud', ['NPR News', 'CBS News', 'CNN'], 65),
  ...S('Transcript: Neel Kashkari on Face the Nation', ['CBS News'], 12),
  ...S("Fed's Kashkari says he sees no signs AI is a bubble", ['Reuters (Google News)', 'Bloomberg', 'CNBC Top News'], 30),
];
const reps = clusterStories(items);
// the App's lead path: lane verdict on each cluster (families + ★ My Team breaking), then pickHero / rankHomeTop
const verdict = r => { const mem = expandMembers(r); const fam = familySet(mem).size; const ageMin = (now - Date.parse(r.pubDate)) / 60000; const my = followedTeam(r); return laneVerdict(r, 'general', { families: fam, ageMin, myTeam: my, sportsBreaking: my && fam >= 2 && /ruled out|torn acl|fired|traded/i.test(r.title) }); };
const leaders = reps.filter(r => verdict(r).ok);
const JUNK = /Man United|fake punt|Boys Soccer|Live Score|Daily Listings|Photo Of Crowd|Strictly/;
ok(reps.some(r => JUNK.test(r.title)), 'junk items still exist as clusters (they stay in Latest)');
ok(!leaders.some(r => JUNK.test(r.title)), `no junk / routine sports may lead Home (rejected: ${reps.filter(r => !verdict(r).ok).map(r => verdict(r).reason).join(', ')})`);
ok(leaders.some(r => /Nico Collins/.test(r.title)) && verdict(reps.find(r => /Nico Collins/.test(r.title))).myTeam, 'the followed-team breaking story may lead, flagged ★ My Team');
const pick = pickHero(leaders, { now, cat: 'general' }, { storyKey: a => a.link, usableImage: () => false, now });
ok(pick && !JUNK.test(pick.hero.title), `Home hero is not junk/routine sports ("${pick && pick.hero.title}")`);
const pool = leaders.filter(r => r.title !== pick.hero.title).map(r => { const mem = expandMembers(r); return { key: r.link, cat: 'general', source: r.source, title: r.title, clusterSize: familySet(mem).size, pubDate: r.pubDate, importance: importanceScore({ ...r, _clusterMembers: mem }, { now, cat: 'general' }).score }; });
const keys = rankHomeTop(pool, { max: 5, seedSources: [pick.hero.source], seedTitles: [pick.hero.title] });
const rows = [pick.hero.title, ...keys.map(k => pool.find(p => p.key === k).title)];
console.log('Top Stories:', rows.map(t => t.slice(0, 50)));
ok(!rows.some(t => JUNK.test(t)), 'Top Stories hold none of the junk / routine-sports items');
ok(rows.filter(t => /Kashkari/.test(t)).length <= 1, `Kashkari → one row (${rows.filter(t => /Kashkari/.test(t)).length})`);
ok(rows.filter(t => /\bTrump\b/.test(t)).length <= 2, `≤2 Trump rows (${rows.filter(t => /\bTrump\b/.test(t)).length})`);
const trumpClusters = reps.filter(r => /^Trump (signs order|pardons)/.test(r.title));
ok(trumpClusters.length === 2, `Trump hiring-freeze and pardon are two clusters (${trumpClusters.length})`);

// Top Headlines (General): same rule; followed-team breaking appears with ★ My Team.
const th = selectTopHeadlines(items, { now, lane: 'general', isCore, keyOf: a => a.link, followedTeam });
console.log('Top Headlines:', th.map(r => `${r.title.slice(0, 44)}${r.myTeam ? ' ★' : ''}`));
ok(!th.some(r => JUNK.test(r.title)), 'General Top Headlines hold none of the junk / routine-sports items');
const nico = th.find(r => /Nico Collins/.test(r.title));
ok(!!nico && nico.myTeam, 'followed-team breaking story is in General Top Headlines with ★ My Team');
// Sports lane: game pages / auto pages / listings / memes / betting never lead Sports either.
const sportsTH = selectTopHeadlines(items.map(a => ({ ...a, cat: 'sports' })), { now, lane: 'sports', isCore, keyOf: a => a.link });
ok(!sportsTH.some(r => /Boys Soccer|Live Score|Daily Listings|Photo Of Crowd/.test(r.title)), 'Sports Top Headlines exclude game threads / auto pages / listings / memes');
ok(laneVerdict({ title: 'Lacey Turner forced to withdraw from Strictly after injury', cat: 'popculture' }, 'popculture').ok, 'Pop Culture still allows celebrity');

console.log(fail ? `\nJUDGEMENT-J1C: ${fail} FAIL` : '\nJUDGEMENT-J1C: ALL PASS');
process.exit(fail ? 1 : 0);
