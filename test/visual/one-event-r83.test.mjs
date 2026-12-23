// R83 — one event, one entry, and the news headline leads. Pure; invented names for the acceptance cases.
import { pickHero, importanceScore } from '../../src/modules/importance/index.js';
import { softForm, sameEntry, joinEntries, bestHeadline, settle } from '../../src/modules/top-stories/entries.js';
import { mergeSameEvent } from '../../src/modules/top-stories/event.js';
import { rankHomeTop } from '../../src/modules/top-stories/select.js';
import { clusterStories } from '../../src/modules/clustering/index.js';
import { familySet } from '../../src/modules/ranking/family.js';
import { evening } from './evening-r83.mjs';
import { livePool, byFeed } from './livepool.mjs';
let fail = 0; const ok = (c, m) => { if (!c) fail++; console.log((c ? 'PASS ' : 'FAIL ') + m); };
const now = Date.now(), at = m => new Date(now - m * 60000).toISOString();
const O = ['CBS News', 'ABC News', 'NBC News', 'BBC News', 'NPR News', 'CNN', 'The Hill', 'NY Post', 'Politico', 'Axios', 'Fox News', 'AP', 'Reuters', 'Time', 'Newsweek', 'Vulture', 'People'];
const E = (heads, n, age = 60, off = 0, more = {}) => ({ title: heads[0], source: O[off], link: `https://e.x/${heads[0].length}-${off}`, pubDate: at(age), cat: 'general', img: 'https://i.e.x/a.jpg', _clusterMembers: Array.from({ length: n }, (_, i) => ({ title: heads[i % heads.length], source: O[(off + i) % O.length], link: `https://e.x/${heads[0].length}-${off}-${i}`, pubDate: at(age + i * 3), cat: 'general' })), ...more });
const ent = e => ({ title: e.title, cat: e.cat, members: e._clusterMembers });
const o = { storyKey: a => a.title.toLowerCase(), usableImage: u => !!u, now }, hero = xs => pickHero(xs, { now, cat: 'general' }, o);

// forms
for (const [t, k] of [["Never forget the time 'SNL' roasted Marlow Quist's 'The Goat'", 'retrospective'], ['Remembering Marlow Quist', 'retrospective'], ['Where to stream every Marlow Quist western', 'service'], ['LIVE CHAT: talk about Marlow Quist', 'reaction'], ['Marlow Quist in photos', 'gallery'], ['Tributes pour in for Marlow Quist', 'reaction'], ['Marlow Quist: What to know', 'service'], ['How Marlow Quist navigated Hollywood', 'service'], ['The Quist rule, explained', 'service'], ['Why Marlow Quist mattered', 'service']]) ok(softForm(t) === k, `${k}: ${t}`);
for (const t of ['Marlow Quist dies at 96', 'Senate passes budget after all-night vote', 'Whole Foods recalls salads', 'Howard University names president', 'Storm knocks out power to thousands', 'Whale found dead on Texas beach']) ok(softForm(t) === null, `news: ${t}`);

// (a) 11-outlet obituary + 6-outlet retrospective about the same person
const obit = E(['Marlow Quist, tough-guy movie star and prize-winning director, dies at 96', 'Marlow Quist, prize-winning director and movie star, dies at 96'], 11, 120), never = E(["Never forget the time 'SNL' roasted Marlow Quist's 'The Goat'"], 6, 10, 11);
let r = hero([never, obit, E(['Senate passes budget after all-night vote'], 4, 30, 3)]);
ok(/dies at 96/.test(r.hero.title) && familySet(r.hero._clusterMembers).size >= 11, `(a) one entry, lead "${r.hero.title}", ${familySet(r.hero._clusterMembers).size} outlets`);
ok(/^\d+ outlets covering/.test(r.why) && parseInt(r.why, 10) >= 11, `(a) hero.why: ${r.why}`);
ok(r.skipped.length === 1 && /^format:retrospective, merged-into:Marlow Quist/.test(r.skipped[0].reason), `(a) hero.skipped: ${JSON.stringify(r.skipped)}`);
r = hero([never, obit]); ok(/dies at 96/.test(r.hero.title), '(a) the order of the two entries does not matter'); r = hero([obit, never]); ok(/dies at 96/.test(r.hero.title), '(a) … either way');
r = hero([never]); ok(r.hero.title === never.title, 'the retrospective alone may still lead');
r = hero([E(['Remembering the Great Tulsa Flood'], 8, 20), E(['Senate passes budget after all-night vote'], 6, 40, 8)]); ok(/Senate/.test(r.hero.title) && /format:retrospective: 8 outlets/.test(r.skipped[0].reason), `an unrelated retrospective does not lead over news nearly as wide (${r.skipped[0].reason})`);

// (b) one event in two wordings: joined, and the omitted list no longer holds the larger one
const mk = (e, i) => ({ key: `k${i}`, title: e.title, cat: e.cat, source: e.source, pubDate: e.pubDate, members: e._clusterMembers, clusterSize: familySet(e._clusterMembers).size, importance: importanceScore({ ...e }, { now }).score });
const mill1 = E(['Velmont foundation is buying the old mill', 'Velmont foundation to buy riverfront mill in Harlan', 'Mill sale: Velmont foundation agrees to buy riverfront site'], 6, 60, 0), mill2 = E(['Mayor calls riverfront purchase a gift to Harlan', 'Velmont foundation to buy riverfront mill in Harlan', 'Velmont foundation agrees to buy riverfront mill site'], 5, 50, 6);
const others = ['Ferry crash kills nine in Osprey Bay', 'Judge blocks Delmar water rule', 'Union strike shuts Kestrel shipyard', 'Wildfire forces evacuations in Pine Hollow', 'Governor Tane signs school funding law', 'Bank of Corwin fails, regulators say'].map((t, i) => E([t], 5, 30 + i, i));
const rank = (rows, join) => { const omitted = []; let es = rows.map(mk).sort((a, b) => b.importance - a.importance); if (join) es = joinEntries(es).map(g => { const xs = g.idx.map(i => es[i]), st = settle(xs); const t = (st.lead || xs[0]).title; return { ...xs[0], title: t, members: st.members, clusterSize: familySet(st.members).size, joined: xs.length, importance: Math.max(importanceScore({ title: t, cat: xs[0].cat, pubDate: xs[0].pubDate, _clusterMembers: st.members, _hard: st.hard }, { now }).score, ...xs.map(x => x.importance)) }; }); const top = rankHomeTop(es, { max: 6, omitted, now }); return { es, top: top.map(k => es.find(e => e.key === k)), omitted }; };
const apart = mergeSameEvent([mill1, mill2].map(mk)); ok(apart.length === 2, '(b) the lead-to-lead test keeps the two wordings apart (this is what Round 10 did)');
ok(sameEntry(ent(mill1), ent(mill2)) !== null, `(b) joined: ${sameEntry(ent(mill1), ent(mill2))}`);
const b0 = rank([mill1, mill2, ...others], false), b1 = rank([mill1, mill2, ...others], true);
ok(b0.omitted.length === 2 && b1.omitted.length === 1, `(b) omitted before ${b0.omitted.length}, after ${b1.omitted.length}`);
ok(b1.es.filter(e => /mill|riverfront/i.test(e.title)).length === 1 && !b1.omitted.some(x => /mill|riverfront/i.test(x.title)), '(b) one entry for the mill, and it is not in the omitted list');
ok(b1.es.find(e => e.joined === 2).clusterSize === 11, '(b) outlets = union of both');

// (c) two stories that share one name stay two
const not = (a, b, why) => ok(sameEntry(ent(a), ent(b)) === null, `(c) not joined: ${why}`);
not(obit, E(['Marlow Quist estate sues studio over unpaid royalties'], 5), 'an obituary and a lawsuit about the same person');
not(E(['Red Falcon Airlines cancels 200 flights'], 5), E(['Red Falcon Airlines names new chief executive'], 5), 'two stories about one company');
not(E(['New York man dies at 40 after fall'], 5), E(['What to know about New York snow'], 5), 'a place is not a person');
not(E(['Marlow Quist dies at 96'], 5), E(['Why traffic at Marlow Quist Park is so bad'], 5), 'a place named after the person');
not(E(['Bill to protect Marlow Quist Dies in Committee'], 5), E(['Remembering Marlow Quist'], 5), 'a bill that dies in committee');
not(E(['Trump signs farm bill'], 5), E(['Trump signs crypto order'], 5), 'two things one president signed');

// lead choice: recency is only a tie-breaker; opinion and Alt view never lead
const L = (title, source, age, more = {}) => ({ title, source, pubDate: at(age), link: title + source, ...more });
ok(bestHeadline([L('Marlow Quist dies at 96', 'AP', 300), L('Remembering Marlow Quist', 'CNN', 1), L('Marlow Quist fans gather', 'People', 2)]).source === 'AP', 'the oldest item leads when it is the news');
ok(bestHeadline([L('Dam fails in Osprey Bay', 'AP', 30), L('Dam fails in Osprey Bay', 'Reuters', 5)]).source === 'Reuters', 'a tie goes to the newer one');
ok(bestHeadline([L('Marlow Quist dies at 96', 'ZeroHedge', 5), L('Marlow Quist, actor, dies at 96', 'AP', 5, { _opinion: true }), L('Marlow Quist dead at 96', 'People', 50)]).source === 'People', 'Alt view and opinion never lead');

// the evening CB reported
const eve = clusterStories(evening({ now })), show = rows => rows.map(x => `${x.clusterSize}× ${x.title.slice(0, 70)}`);
r = hero(eve); ok(/^Clint Eastwood.*dies at 96|^Clint Eastwood dead at 96/.test(r.hero.title), `Dec 23 hero: "${r.hero.title}" — ${r.why}`); console.log('  skipped', JSON.stringify(r.skipped));
const e0 = rank(eve, false), e1 = rank(eve, true); console.log('  before\n   ', show(e0.top).join('\n    '), '\n    omitted:', e0.omitted.map(x => x.title.slice(0, 50)).join(' | ')); console.log('  after\n   ', show(e1.top).join('\n    '), '\n    omitted:', e1.omitted.map(x => x.title.slice(0, 50)).join(' | '));
ok(e1.es.filter(x => /Red Cross/.test(x.title)).length === 1, 'Red Cross: one entry'); ok(e1.es.filter(x => /Eastwood/.test(x.title)).length === 1, 'Eastwood: one entry');

// (d) the Round 9/10 pools: what the new step joins there, listed
const live = livePool({ now }); byFeed(live); const lc = clusterStories(live).map(mk0 => ({ ...mk0, _clusterMembers: mk0._clusterMembers || [mk0] })), rows = lc.map(mk).sort((a, b) => b.importance - a.importance), gs = joinEntries(rows).filter(g => g.idx.length > 1);
for (const g of gs) console.log(`  (d) live pool: "${rows[g.idx[0]].title.slice(0, 60)}" + ${g.idx.slice(1).map((i, j) => `"${rows[i].title.slice(0, 60)}" [${g.via[j]}]`).join(' + ')}`);
ok(gs.every(g => g.via.every(v => /^(thread|death|headlines):/.test(v))), `(d) ${gs.length} joins on the live-shaped pool, each with its reason`);
console.log(fail ? `\nFAIL (${fail})` : '\nONE EVENT R83: ALL PASS'); process.exit(fail ? 1 : 0);
