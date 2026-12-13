// X5 (AV.1) — judgment & trust. Pure unit tests from the batch fixtures: market session (5a),
// event clustering (5b), breaking guard (5d), developing serious-only (5e), moves declarative (5f),
// connections stoplist (5i). Trending honesty / cloud retirement (5g/5h) are DOM — see
// trend-hygiene / the rails suites. ESPN shapes irrelevant here.
import { marketMode, marketSession } from '../../src/modules/market/quote-cache.js';
import { importanceScore, pickHero } from '../../src/modules/importance/index.js';
import { clusterStories } from '../../src/modules/clustering/index.js';
import { qualifyBreaking } from '../../src/modules/breaking/index.js';
import { selectTopHeadlines } from '../../src/modules/top-headlines/select.js'; // AV.2 A2: Developing retired → Top Headlines
import { movesInjuries } from '../../src/modules/sports/rail-select.js';
import { findConnections } from '../../src/modules/connections/connections.js';
import { rankOf } from '../../src/modules/ranking/rank.js';

let fail = 0; const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };
const now = Date.now(); const iso = h => new Date(now - h * 3600e3).toISOString();
const storyKey = a => ((a.title || '').slice(0, 60).toLowerCase().replace(/\s+/g, ''));
const CORE = ['Reuters', 'AP News', 'CNBC Top News', 'Bloomberg', 'WSJ Business', 'The New York Times', 'The Guardian US', 'CBS News'];
const clus = (title, n, hAgo, cat = 'general') => Array.from({ length: n }, (_, i) => ({ title, source: CORE[i % CORE.length], pubDate: iso(hAgo), cat, link: `https://ex.com/${encodeURIComponent(title)}/${i}` }));

console.log('\n── 5a market session ──');
const REG = Date.parse('2026-12-09T15:00:00Z'); // Wed 10:00 ET
const SAT = Date.parse('2026-12-12T15:00:00Z'); // Sat → recap
ok(marketSession(REG).regular === true && marketSession(SAT).recap === true, 'session: Wed 10:00 ET regular, Sat recap');
const bigQ = { '^GSPC': { pct: 0.28 }, 'CL=F': { pct: -5.75 } };
ok(marketMode(bigQ, REG).active === true, 'oil −5.75% in-session → dominant');
ok(marketMode(bigQ, SAT).active === false && marketMode(bigQ, SAT).recap === true, 'same move Saturday → recap, not dominant');
// Saturday: a 17h-old AP market recap must NOT outrank a ≥3-outlet hard-news cluster ≤3h old.
const satItems = [
  ...clus('Stocks end mixed as oil slides; S&P 500 inches up 0.3%', 4, 17.85),          // market recap, 17.85h
  ...clus('Blasts at Serbian arms plant kill 11, injure more than 1,600', 4, 2.5),      // hard news, 2.5h
];
const recapCtx = { now, marketTrigger: true, marketDominant: false, marketRecap: true };
const pickSat = pickHero(satItems, recapCtx, { storyKey, usableImage: () => false, now });
ok(pickSat && /Serbian arms plant/.test(pickSat.hero.title), `slot 1 is the fresh hard-news cluster, not the 17h recap (got "${(pickSat && pickSat.hero.title || '').slice(0, 30)}")`);
const mem = clus('Stocks end mixed as oil slides; S&P 500 inches up 0.3%', 4, 17.85).map(a => ({ source: a.source, pubDate: a.pubDate, cat: a.cat }));
const scRecap = importanceScore({ title: 'Stocks end mixed as oil slides; S&P 500 inches up 0.3%', cat: 'general', pubDate: iso(17.85), _clusterMembers: mem }, recapCtx);
ok(scRecap.parts.market <= 5, `recap caps the market boost at +5 (got ${scRecap.parts.market})`);
ok(scRecap.parts.recency < 12, `recap applies no recency floor (${scRecap.parts.recency} < 12)`);

console.log('\n── 5b event clustering ──');
const serbia = [
  { title: 'Blasts at Serbian Arms Plant Kill 11, Injure More Than 1,600', source: 'WSJ Business', pubDate: iso(2.6), cat: 'general', link: 'https://ex.com/s1' },
  { title: 'Eleven dead and 1,600 injured after huge blasts at Serbian explosives factory', source: 'The Guardian US', pubDate: iso(2.2), cat: 'general', link: 'https://ex.com/s2' },
  { title: 'Factory explosion in Serbia wounds hundreds', source: 'CBS News', pubDate: iso(1.8), cat: 'general', link: 'https://ex.com/s3' },
  { title: 'Serbian authorities not ruling out sabotage as cause of explosion', source: 'Reuters', pubDate: iso(1.2), cat: 'general', link: 'https://ex.com/s4' },
];
const other = [
  { title: 'Explosion at Texas chemical plant injures three workers', source: 'AP News', pubDate: iso(2.0), cat: 'general', link: 'https://ex.com/t1' },
];
const cl = clusterStories([...serbia, ...other]);
const serbCluster = cl.find(c => /serbia|serbian|explosion|blast/i.test(c.title) && (c._clusterSize || 1) >= 3);
ok(serbCluster && serbCluster._clusterSize === 4, `the 4 Serbia titles merge into ONE cluster (size ${serbCluster && serbCluster._clusterSize})`);
ok(cl.some(c => /Texas chemical/.test(c.title) && (c._clusterSize || 1) === 1), 'the unrelated Texas explosion does NOT merge into Serbia');
const mest = clusterStories([
  { title: 'Potential No. 1 pick Drew Mestemaker declares for 2027 NFL Draft — and Jets could be in play', source: 'NY Post', pubDate: iso(1.0), cat: 'sports', link: 'https://ex.com/m1' },
  { title: "Oklahoma State's Drew Mestemaker, projected QB1, declaring for NFL draft", source: 'ESPN', pubDate: iso(0.8), cat: 'sports', link: 'https://ex.com/m2' },
]);
ok(mest.length === 1 && mest[0]._clusterSize === 2, `the Mestemaker pair merges (first-pass entity match): ${mest.length} cluster(s)`);

console.log('\n── 5d breaking guard ──');
const brkPool = [
  ...serbia,
  ...clus('US launches airstrikes on Yemen targets, officials say', 3, 1.2, 'general'),
  ...clus('Broadway’s dazzling new musical earns rave reviews', 3, 1.0, 'popculture'),
  ...clus('NFL Week 15 odds, picks and predictions for every game', 3, 1.0, 'general'),
  ...clus('Man charged in subway attack pleads not guilty at trial', 3, 1.0, 'general'),
  ...clus('Drew Mestemaker declares for the NFL draft', 3, 0.9, 'sports'),
];
const brk = qualifyBreaking(brkPool, { now, limit: 10 });
const brkTitles = brk.map(b => b.title).join(' || ');
ok(/Serbia|Serbian|blast|explosion/i.test(brkTitles), 'Breaking contains the Serbia blast');
ok(/Yemen|airstrike/i.test(brkTitles), 'Breaking contains the Yemen strike');
ok(!/Broadway|musical/i.test(brkTitles), 'Breaking EXCLUDES the Broadway feature');
ok(!/odds|picks/i.test(brkTitles), 'Breaking EXCLUDES the NFL-odds listicle');
ok(!/pleads|charged|trial/i.test(brkTitles), 'Breaking EXCLUDES the case follow-up (<5 core)');
ok(!/Mestemaker/i.test(brkTitles), 'Breaking EXCLUDES the sports item (News strip is hard-news cats only)');

console.log('\n── 5e Top Headlines (was Developing) serious-only ──');
const isCore = s => rankOf(s) === 'core';
const devPool = [
  ...clus('Blasts at Serbian arms plant kill 11, injure more than 1,600', 4, 0.5, 'general'),
  ...clus('Texans sign veteran linebacker to bolster defense', 3, 0.4, 'sports'),
  ...clus('Rockets rally past Spurs in overtime thriller', 2, 0.3, 'sports'),
  ...clus('Astros add bullpen depth with trade', 2, 0.6, 'sports'),
  { title: 'NFL live updates: Sunday Week 15 scores and highlights', source: 'ESPN', pubDate: iso(0.2), cat: 'sports', link: 'https://ex.com/live' },
];
const dev = selectTopHeadlines(devPool, { now, lane: 'general', max: 8, isCore, keyOf: storyKey });
const devTitles = dev.map(d => d.title).join(' || ');
ok(/Serbia|blast/i.test(devTitles), 'Developing keeps the Serbia hard-news cluster');
ok(!/Texans|Rockets|Astros/i.test(devTitles), 'Developing drops the routine sports clusters (need ≥6 core + hard news)');
ok(!/live updates/i.test(devTitles), 'Developing rejects the live-updates thread');
ok(dev.length < 3, `fewer than 3 qualify → shows fewer, never pads (${dev.length})`);

console.log('\n── 5f moves & injuries ──');
const movesFeed = [
  { title: 'Art Rooney II has no plan to retire as Steelers president', pubDate: iso(1) },
  { title: '10 transfer portal targets every contender should chase', pubDate: iso(2) },
  { title: '3 NFL teams that should trade for a veteran receiver', pubDate: iso(3) },
  { title: 'What a Pope buyout would cost the franchise', pubDate: iso(4) },
  { title: 'Could the Chargers trade Herbert? One exec weighs in', pubDate: iso(5) },
  { title: 'Texans rule out star receiver for Sunday with a hamstring injury', pubDate: iso(0.5) },
];
const mv = movesInjuries(movesFeed, [], now, { max: 5 });
const mvTitles = mv.map(a => a.title).join(' || ');
ok(/rule out|ruled out/i.test(mvTitles), 'Moves keeps the declarative "ruled out for Sunday" row');
ok(!/no plan to|targets|should trade|would cost|Could the/i.test(mvTitles), 'Moves rejects speculation / modal / listicle / "no plan to retire"');
ok(mv.length === 1, `only the one declarative transaction survives (${mv.length})`);

console.log('\n── 5i connections stoplist ──');
const connItems = [
  { title: 'Lakers win thriller as NBA playoff race tightens', source: 'ESPN', cat: 'sports', pubDate: iso(1), link: 'https://ex.com/c1' },
  { title: 'World Cup buzz builds as the NBA season rolls on', source: 'Reuters', cat: 'general', pubDate: iso(1), link: 'https://ex.com/c2' },
  { title: 'Energy stocks slip as the Times reports new tariffs', source: 'Bloomberg', cat: 'business', pubDate: iso(1), link: 'https://ex.com/c3' },
  { title: 'The Times profiles the energy sector outlook', source: 'WSJ Business', cat: 'general', pubDate: iso(1), link: 'https://ex.com/c4' },
];
const conns = findConnections(connItems, { kw: {}, max: 5, catLabel: c => c });
const bridges = conns.map(c => c.shared.join('+')).join(' || ');
ok(!/\bnba\b|\bcup\b/i.test(bridges), `no "nba"/"cup" bridge (${bridges || 'none'})`);
ok(!/\benergy\b|\btimes\b/i.test(bridges), `no "energy"/"times" bridge (${bridges || 'none'})`);

console.log(`\nJUDGMENT-X5 — ${fail ? fail + ' FAIL' : 'ALL PASS'}`);
process.exit(fail ? 1 : 0);
