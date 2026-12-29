// R148 — a joined storm counts every outlet that carries it. The six live headlines of Dec 29, 3:50 pm CT, ONE outlet each. Pure, fixed
// clock. ROOT=<checkout> runs it on another build.
import { NOW, storm, STORM, BBC, AP, DARK, BOAT, LIVE, S, page, FOLLOWS } from './dec29pm.mjs';
const root = process.env.ROOT ? `file://${process.env.ROOT}/src/modules/` : new URL('../../src/modules/', import.meta.url).href, get = p => import(root + p);
let fail = 0; const ok = (c, m) => { if (!c) fail++; console.log((c ? 'PASS ' : 'FAIL ') + m); }; Date.now = () => NOW;
const { joinEntries, settle } = await get('top-stories/entries.js'), { realOutlets, storyBreadth, importanceScore } = await get('importance/index.js'), { laneVerdict } = await get('lanes/index.js'), { homeRowsGen, newsRowsGen } = await get('briefing/home-news.js'), { outletsOfRow } = await get('briefing/fiveThings.js'), { topicRows } = await get('threads/topics.js'), { drain } = await get('perf/sliced.js');
const perms = xs => xs.length < 2 ? [xs] : xs.flatMap((x, i) => perms([...xs.slice(0, i), ...xs.slice(i + 1)]).map(p => [x, ...p])), FIVE = 'AP,BBC,Bloomberg,Boston 25,KHOU';
const fams = m => [...m.keys()].map(x => x.replace(/ (?:News|Houston).*/, '')).sort().join(), E = m => ({ title: m.title, cat: 'general', members: [m] });
// 1. every arrival order: one entry, five families
{ const st = storm(), seen = new Set(); let split = 0, bad = 0, n = 0;
  for (const o of perms([0, 1, 2, 3, 4, 5])) { n++; const es = o.map(i => E(st[i])), gs = joinEntries(es); if (gs.length !== 1) { split++; continue; } const s = settle(gs[0].idx.map(i => es[i])), f = fams(realOutlets({ title: s.lead.title, _clusterMembers: s.members }, { category: 'general', repTitle: s.lead.title })); seen.add(f); if (f !== FIVE) bad++; }
  ok(n === 720 && !split && !bad, `720 orders: ${split} split, ${bad} with another count (${[...seen].join(' / ')})`); }
{ const st = storm(), cl = { ...st[0], _clusterMembers: st }; ok(storyBreadth(cl).n === 5, `the "N outlets" label: ${storyBreadth(cl).n}`); const p = importanceScore(cl, { now: NOW }); console.log(`     score ${p.score}, ${p.parts.outlets} outlets`); ok(p.parts.outlets === 5, 'the score reads the same count'); }
// 2. the other checks still stand
const count = xs => realOutlets({ title: BBC, _clusterMembers: xs }, { category: 'general', repTitle: BBC }).size, more = (t, s, o) => [...storm(), S(t, s, '13:00', o)];
for (const [why, t, s, o] of [['only the word "storm"', 'Political storm grows in New York over budget', 'CNN'], ['a storm somewhere else', 'Tornado watch issued as storms rake Oklahoma', 'CNN'], ['a hard word and no weather', 'Boston mayor names new police chief', 'CNN'], ['an opinion piece', "Nor'easter shows why we must bury power lines", 'CNN', { _opinion: true }], ['an aggregator with no outlet', "Nor'easter floods streets", 'Google News — Top stories'], ['the same outlet again', "Nor'easter floods streets", 'AP News']]) ok(count(more(t, s, o)) === 5, `not counted: ${why} (${count(more(t, s, o))})`);
ok(count(more("Nor'easter floods streets", 'CNN')) === 6, 'counted: one more outlet on the storm'); ok(count(more("Nor'easter postpones the game", 'ESPN', { cat: 'sports' })) === 5, 'not counted: a sports page about it');
{ const cuba = [S('US strikes Cuba in a major escalation', 'CNN', '13:00'), S('Cuba strikes leave Havana in the dark', 'NPR', '13:00'), S(BOAT, 'KHOU Houston', '13:00')]; ok(realOutlets({ title: cuba[0].title, _clusterMembers: cuba }, { category: 'general', repTitle: cuba[0].title }).size === 2, 'a storm headline in an entry that is not about the weather does not count'); }
// 3. "(live updates)"
const lane = (t, more = {}) => laneVerdict({ title: t, cat: 'general', ...more }, 'general', {});
for (const t of [LIVE, 'Live updates: Missile strikes hit Kyiv overnight', 'Senate shutdown vote: live updates', 'Earthquake live blog: rescuers search rubble']) ok(lane(t).ok, `news, not a game thread: ${t}`);
for (const [t, m] of [['Texans vs. Colts live updates: score, highlights'], ['NFL live updates: Week 17 scores'], ['Rockets attack early against Lakers: live updates', { cat: 'sports' }], ['Rose Bowl live updates'], ["Boys' basketball live updates: Trump High storms back"], ['Holiday parade live updates']]) ok(!lane(t, m).ok, `still kept out: ${t}`);
// 4. one count on Home, in the Briefing and in Trending
{ const arts = {}; for (const a of page()) (arts[a.cat] ??= []).push(a); const o = { now: NOW, mkt: {}, kw: FOLLOWS }, at = rs => rs.filter(r => STORM.includes(r.item.title)), h = at(drain(homeRowsGen(arts, o))), b = at(drain(newsRowsGen(arts, o))), t = topicRows([{ ...h[0].item, _members: h[0].members }, ...page().filter(a => !STORM.includes(a.title))], { now: NOW });
  ok(h.length === 1 && h[0].outlets === 5, `Home: one row, ${h.map(r => r.outlets)} outlets, score ${h.map(r => r.score)}`); ok(b.length === 1 && outletsOfRow(b[0]) === 5, `Briefing: ${b.map(outletsOfRow)}`);
  const w = t.filter(r => STORM.includes(r.lead)); ok(w.every(r => r.outlets === 5), `Trending: ${w.map(r => r.outlets).join() || 'no row in this small pool'}`);
  ok([BBC, AP, DARK].includes(h[0].item.title), `the headline: ${h[0].item.title}`); }
console.log(`\nCOUNT-R148 — ${fail} failure(s)`); process.exit(fail ? 1 : 0);
