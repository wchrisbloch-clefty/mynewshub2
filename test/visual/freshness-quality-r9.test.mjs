// R9 — Top Stories freshness floor (+ R2a carry-over) and the Top Headlines quality gate.
// R109: the obscure-outlet rows are worded as news (their old title is a stock tip now, which is rejected first).
// Live titles/sources quoted from the booth report; member spreads RECONSTRUCTED.
import { freshTopStories, rankHomeTop, TOP_FRESH_H } from '../../src/modules/top-stories/select.js';
import { selectTopHeadlines, headlineQuality } from '../../src/modules/top-headlines/select.js';
import { rankOf } from '../../src/modules/ranking/rank.js';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const now = Date.now(); const ago = (min) => new Date(now - min * 60e3).toISOString();
// 1) Freshness floor — Energy Top Stories #2 was American Petroleum Institute at ageMin 8787 (6 days).
const energy = [
  { title: 'Houthis strike Jeddah gas company facility', source: 'CNBC Energy', pubDate: ago(360) },
  { title: 'API: U.S. crude inventories fell 2.1 million barrels', source: 'American Petroleum Institute (Google News)', pubDate: ago(8787) },
  { title: 'ERCOT expects record winter peak', source: 'Houston Chronicle', pubDate: ago(200) },
  { title: 'Oil majors weigh Gulf leases', source: 'Reuters', pubDate: ago(2900) },  // ~2 days
  { title: 'LNG exports set monthly record', source: 'Bloomberg', pubDate: ago(3000) }, // ~2 days
  { title: 'No date at all', source: 'Rigzone' },
];
const dropped = [];
const fresh = freshTopStories(energy, { now, dropped });
ok(fresh.length === 2 && fresh.every(a => now - Date.parse(a.pubDate) <= TOP_FRESH_H * 3600e3), `only ≤24 h items stay (${fresh.length}: ${fresh.map(a => a.source).join(', ')})`);
ok(dropped.some(d => /American Petroleum/.test(energy[1].source) && d.title.startsWith('API') && d.reason === 'older-than-24h' && d.ageH > 140), 'the 6-day API item is reported in topStoriesDropped[]');
ok(dropped.length === 4 && dropped.some(d => d.reason === 'no-date'), `four drops incl. no-date (${dropped.map(d => d.reason).join(', ')})`);
// 2) R2a carry-over: a ≥4-family story outside the old 2 h window is still eligible (no 2 h window).
const pool = [
  ...[1, 2, 3, 4, 5, 6].map(i => ({ key: `hill${i}`, title: `${['Nvidia','Tesla','Apple','Exxon','Pfizer','Boeing'][i-1]} shares move on outlook update`, source: `Outlet${i}`, cat: 'general', pubDate: ago(30), clusterSize: 2, importance: 80 - i })),
  { key: 'hez', title: 'Tens of thousands of Hezbollah supporters stage mass protest in central Beirut', source: 'Reuters', cat: 'general', pubDate: ago(5 * 60), clusterSize: 5, importance: 50 },
];
const picks = rankHomeTop(pool, { max: 6, now });
ok(picks.includes('hez'), `≥4-family story 5 h old is in Top Stories (was cut by the 2 h window)`);
// 3) Quality gate — the live examples.
const bad = ['Bookmarked: News Stories On Our Reading List', '3 Stocks to Buy Before 2027 That Can Power AI Data Centers', "Notre Dame Football Reporter 'Wows' Fans With Tiny Swimsuit Photo", "Russell Wilson Paid Special Tribute To Caleb Williams' Nails"];
for (const t of bad) ok(!!headlineQuality(t), `rejected: "${t.slice(0, 50)}" (${headlineQuality(t)})`);
for (const t of ['Houthis strike Jeddah gas company, CNBC reports', 'Oil Surges as Iran Intensifies Attacks', '3 killed as tornado hits Mississippi town', 'Senate passes defense bill 77-20'])
  ok(!headlineQuality(t), `kept: "${t}"`);
// 4) Through selectTopHeadlines: listicle from Yahoo Finance + The Globe and Mail (2 families) is rejected
//    with a reason; obscure outlets (TIKR.com, Brief IA) need ≥3 families on the Energy lane.
let n = 0; const it = (title, source, min) => ({ title, source, pubDate: ago(min), cat: 'bloom', link: `https://ex.com/${++n}` });
const items = [
  it('3 Stocks to Buy Before 2027 That Can Power AI Data Centers', 'Yahoo Finance', 40), it('3 Stocks to Buy Before 2027 That Can Power AI Data Centers', 'The Globe and Mail', 50),
  it('TIKR says refiner Tolland cuts output after fire', 'TIKR.com', 30), it('TIKR says refiner Tolland cuts output after fire', 'Brief IA', 35),
  it('Oil Surges as Iran Intensifies Attacks', 'Reuters', 20), it('Oil Surges as Iran Intensifies Attacks', 'CNBC Energy', 25), it('Oil Surges as Iran Intensifies Attacks', 'Bloomberg', 28),
];
const known = new Set(['Yahoo Finance', 'Reuters', 'CNBC Energy', 'Bloomberg']);
const rej = [];
const rows = selectTopHeadlines(items, { now, lane: 'bloom', isCore: s => rankOf(s) === 'core', isKnown: s => known.has(s), fillTo: 3, rejected: rej });
const titles = rows.map(r => r.title);
ok(titles.includes('Oil Surges as Iran Intensifies Attacks'), 'hard energy news keeps its slot');
ok(!titles.some(t => /Stocks to Buy/.test(t)) && rej.some(r => r.reason === 'quality:listicle'), 'listicle rejected with reason quality:listicle');
ok(!titles.some(t => /TIKR/.test(t)) && rej.some(r => r.reason === 'obscure-outlet'), 'obscure outlet with 2 families rejected (obscure-outlet)');
const rows3 = selectTopHeadlines([...items, it('TIKR says refiner Tolland cuts output after fire', 'Seeking Alpha', 33)], { now, lane: 'bloom', isCore: s => rankOf(s) === 'core', isKnown: s => known.has(s), fillTo: 3 });
ok(rows3.some(r => /TIKR/.test(r.title)), 'an obscure outlet confirmed by ≥3 families may take a slot');
console.log(fail ? `\nFAIL (${fail})` : '\nR9 FRESHNESS + QUALITY: ALL PASS'); process.exit(fail ? 1 : 0);
