// R99 — Trending labels finish the thought. The live labels of Dec 23, rebuilt with invented names. Pure.
import { topicRows, clipHeadline, unfinished } from '../../src/modules/threads/topics.js';
import { chipOf } from '../../src/modules/search-chips/index.js';
import { livePool, byFeed } from './livepool.mjs';
import { evening } from './evening-r83.mjs';
import { clusterStories } from '../../src/modules/clustering/index.js';
let fail = 0; const ok = (c, m) => { if (!c) fail++; console.log((c ? 'PASS ' : 'FAIL ') + m); };
const now = Date.now(), F = ['AP News', 'CBS News', 'NBC News', 'BBC News', 'NPR', 'CNN', 'Politico', 'The Hill']; let n = 0;
const rows = titles => topicRows(titles.map((title, i) => ({ title, source: F[i % F.length], cat: 'general', pubDate: new Date(now - (1 + i * 0.3) * 36e5).toISOString(), link: 'https://x.test/' + ++n })), { now });
const label = titles => { const r = rows(titles); return r.length ? r[0].term : null; };
const is = (what, titles, want, never) => { const l = label(titles); ok(!!l && want.test(l) && !(never && never.test(l)) && !unfinished(l, titles), `${what} → ${JSON.stringify(l)}`); return l; };
// evidence 6
is('verb + object is not cut before "at …"', ['Democrats draw a line at the Blue Lantern', 'Democrats draw a line at Blue Lantern building purchase', 'Senate Democrats draw line at Blue Lantern building'], /^(Senate )?Democrats draw a? ?line at/, /line$/);
is('verb + object is not cut before "over …"', ['Trump sparks backlash over library foundation buying Blue Lantern tower for museum', 'Trump sparks backlash over museum foundation deal for Blue Lantern tower', 'Backlash grows as Trump foundation buys Blue Lantern tower'], /Blue Lantern|over/, /backlash$/);
is('never cut inside "Name, After …"', ["Trump, After Meeting With Israel's Oskarin, Warns Iran Against New Attacks", "Trump, After Meeting With Oskarin, Warns Iran on Attacks", "Trump, After Oskarin Meeting, Warns Iran Again"], /Oskarin meeting|Warns Iran/i, /, (After|Before|While)/i);
is('three headlines, no name found: the name keeps its capital', ["Israel's Oskarin has first meeting at White House", "What Israel's Oskarin wants from first White House meeting", "Israel's Oskarin gets first meeting with president"], /Oskarin/, /oskarin/);
is('"Meeting With" is not a name', ["Trump Holds First Meeting With Oskarin at White House", 'After Meeting With Oskarin, Trump Upbeat on Gaza', 'Trump Calls Meeting With Oskarin Very Good', 'Inside the First Meeting With Oskarin'], /Oskarin/, /meeting.*meeting|^(meeting|after|first) /i);
// evidence 9
is('"Fatally shot" says who', ['Woman fatally shot by ICE agent in Marlow Heights', 'ICE agent fatally shot woman in Marlow Heights, police say', 'Protests after woman fatally shot by ICE agent'], /woman|agent/i, /^fatally/i);
is('"A and B" both stay', ['U.S. and China extend trade truce for a year', 'US and China extend trade truce', 'U.S. and China agree to extend trade truce, officials say'], /^U\.?S\.? and China .*(extend trade truce|agree)/i);
is('a stake in what?', ['UAE investors are pulling stake in Corvane chip plant', 'UAE investors pulling stake in Corvane', 'Corvane loses UAE investors’ stake in chip plant'], /Corvane/, /stake$/);
is('"between A" needs its B', ['Two-day Christmas ceasefire between Ukraine and Russia begins', 'Two-day Christmas ceasefire between Ukraine and Russia holds', 'Christmas ceasefire between Ukraine and Russia starts with calm'], /ceasefire/, /between Ukraine$/);
// item 5
{ const t = ['Trump sparks backlash over library foundation buying Red Cross HQ for new museum', 'Trump foundation to buy Red Cross headquarters', 'Backlash over Red Cross headquarters purchase by Trump foundation']; ok(label(t) === 'Red Cross HQ sale', `curated label wins over a cut headline → ${label(t)}`); }
// the main clause of a headline with an opening clause; a label is never re-cased
ok(clipHeadline('Trump, After Meeting With Oskarin, Warns Iran') === 'Trump Warns Iran', `main clause → ${clipHeadline('Trump, After Meeting With Oskarin, Warns Iran')}`);
ok(clipHeadline('Harrow mayor, while on trial, resigns from council') === 'Harrow mayor resigns from council', `… sentence case → ${clipHeadline('Harrow mayor, while on trial, resigns from council')}`);
// item 7
const chip = titles => chipOf(rows(titles)[0]);
{ const c = chip(['U.S. and China extend trade truce for a year', 'US and China extend trade truce', 'China trade truce extended for a year, officials say', 'China trade truce holds for now']); ok(/truce/.test(c) && !/extend/.test(c), `chip: ${c}`); }
ok(chipOf({ term: 'Chip export controls', lead: 'House passes chip export bill', titles: new Set(['house passes chip bill', 'chip stocks fall', 'chip curbs return']) }) !== 'chip', 'a chip is never one common word');
// every label of every recorded pool
const live = livePool({ now }); byFeed(live); const { items: dec12 } = await (async () => { const { GENERAL, SPORTS } = await import('./dec12fix.mjs'); return { items: [...GENERAL.map(a => ({ ...a, cat: 'general' })), ...SPORTS.map(a => ({ ...a, cat: 'sports' }))].map((a, i) => ({ pubDate: new Date(now - i * 3e5).toISOString(), link: `https://d12.example/${i}`, ...a, source: F[i % F.length] })) }; })();
for (const [name, pool, least] of [['live-shaped', live, 4], ['Dec 23 evening', evening({ now }), 4], ['Dec 12', dec12, 0]]) {
  const own = new Map(pool.map(a => [a.title.replace(/\s+[-–|]\s+[^-–|]{2,40}$/, '').replace(/\s+/g, ' ').trim().toLowerCase(), a.title])), rs = topicRows(clusterStories(pool), { now, max: 60 });
  const bad = rs.filter(r => unfinished(r.term, [...r.titles].map(t => own.get(t) || t))); ok(rs.length >= least && !bad.length, `${name}: ${rs.length} labels, none unfinished, none with a repeated word or a lower-case name${bad.length ? ' — ' + bad.map(r => r.term).join(' | ') : ''}`); if (process.env.SHOW) console.log(rs.map(r => '    ' + r.term).join('\n')); }
console.log(fail ? `\nFAIL (${fail})` : '\nTRENDING LABELS R99: ALL PASS'); process.exit(fail ? 1 : 0);
