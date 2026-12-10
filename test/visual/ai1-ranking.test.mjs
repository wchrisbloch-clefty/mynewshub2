// AI1: screenshot-bug fixtures — these reproduce the Dec-1 cases and must FAIL on main, PASS here.
import { scoreStory, strictEligible, defaultEligible, interleaveByPublisher, coverageOf, ensureGeoMix, DOWNRANK } from '../../src/modules/ranking/score.js';
import { contentClass, isOpinionOrLifestyle } from '../../src/modules/opinion/index.js';
import { qualifyBreaking, breakingClusterKey, isHardNewsTitle, isJunkTitle } from '../../src/modules/breaking/index.js';
import { categoryRelevant, filterSopByCategory } from '../../src/modules/state-of-play/select.js';
import { interestBoost } from '../../src/modules/interests/model.js'; // AJ3

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const NOW = Date.UTC(2026, 11, 1, 18, 0, 0);
const hoursAgo = h => new Date(NOW - h * 3600e3).toISOString();
const item = (title, source, agoH, extra = {}) => ({ title, source, pubDate: hoursAgo(agoH), link: `l-${title}-${source}`, ...extra });
// cluster helper: attach members so coverageOf counts multiple outlets
const cluster = (title, sources, agoH) => ({ title, source: sources[0], pubDate: hoursAgo(agoH), link: `c-${title}`, _clusterMembers: sources.map(s => ({ title, source: s, pubDate: hoursAgo(agoH), link: `m-${title}-${s}` })) });

// ── AI1.2: a 6-day-old item never outranks a 3-hour-old one, even with broader coverage ──
{
  const stale = cluster('Energy policy explainer', ['Utility Dive', 'Power Magazine', 'CNBC'], 6 * 24); // 6d, 1 core + 2 spec
  const fresh = item('New grid outage report', 'Utility Dive', 3);                                      // 3h, 1 specialist
  const sStale = scoreStory(stale, { cat: 'energy', now: NOW });
  const sFresh = scoreStory(fresh, { cat: 'energy', now: NOW });
  ok(sFresh > sStale, `AI1.2 fresh (3h) outranks stale (6d): fresh=${sFresh.toFixed(2)} stale=${sStale.toFixed(2)}`);
}

// ── AI1.3: Latest never shows 4 from one publisher in a row (interleave, nothing dropped) ──
{
  const fool = Array.from({ length: 4 }, (_, i) => item(`Fool pick ${i}`, 'Motley Fool', i));
  const others = [item('Bloomberg markets', 'Bloomberg', 1.5), item('WSJ markets', 'WSJ Business', 2.5)];
  const mixed = [fool[0], fool[1], fool[2], fool[3], others[0], others[1]];
  const out = interleaveByPublisher(mixed, 3);
  ok(out.length === 6, 'AI1.3 interleave drops nothing');
  let maxRun = 0, run = 0, last = null;
  for (const a of out) { if (a.source === last) run++; else { run = 1; last = a.source; } maxRun = Math.max(maxRun, run); }
  ok(maxRun <= 3, `AI1.3 no publisher runs >3 in a row (maxRun=${maxRun})`);
}

// ── AI1.1: Sports — a fan hot-take can't lead; needs ≥1 core + ≥2 outlets; followed team may lead ──
{
  const fanOnly = cluster('Hot take: trade him now', ['OutKick'], 1);           // fan only
  const oneCore = cluster('Rockets win thriller', ['ESPN'], 1);                 // 1 core, 1 outlet
  const coreTwo = cluster('Astros sign ace', ['ESPN', 'Yahoo Sports'], 1);      // 2 outlets incl core
  ok(!strictEligible(fanOnly, 0, { cat: 'sports' }), 'AI1.1 fan-only NOT eligible for sports SoP');
  ok(!strictEligible(oneCore, 0, { cat: 'sports' }), 'AI1.1 single-outlet core NOT eligible (needs ≥2)');
  ok(strictEligible(coreTwo, 0, { cat: 'sports' }), 'AI1.1 core + 2 outlets IS eligible');
  ok(strictEligible(oneCore, 0, { cat: 'sports', followBoost: 1 }), 'AI1.1 followed team may lead on one core outlet');
}

// ── AI1.9: two differently-worded Michael Caine items → ONE Breaking row with an outlet count ──
{
  const arts = [
    item('Michael Caine dies at 91', 'CNN', 0.5),
    item('Sir Michael Caine, Oscar-winning actor, dead at 92', 'BBC News', 0.4),
    item('Stocks edge higher as traders weigh data', 'Reuters', 0.6),
  ];
  const brk = qualifyBreaking(arts, { now: NOW });
  const caine = brk.filter(b => /caine/i.test(b.title));
  ok(caine.length === 1, `AI1.9 two Caine items → one Breaking row (got ${caine.length})`);
  ok(caine[0] && caine[0]._breakingOutlets >= 2 && /2 outlets/.test(caine[0]._breakingWhy), 'AI1.9 merged row shows the outlet count');
  ok(breakingClusterKey({ title: 'Michael Caine dies at 91' }) === breakingClusterKey({ title: 'Sir Michael Caine, actor, dead at 92' }), 'AI1.9 entity+verb key matches both Caine headlines');
}

// ── AI1.9: a lone non-core strong-term row is NOT Breaking; a single CORE one is ──
{
  const loneSpec = [item('Explosion reported at warehouse', 'Oilprice.com', 0.3)]; // 1 specialist, strong term
  const loneCore = [item('Explosion rocks downtown district', 'CNN', 0.3)];        // 1 core, strong term
  ok(qualifyBreaking(loneSpec, { now: NOW }).length === 0, 'AI1.9 lone non-core strong-term NOT Breaking');
  ok(qualifyBreaking(loneCore, { now: NOW }).length === 1, 'AI1.9 single CORE strong-term IS Breaking');
}

// ── AI1.10: a major local event (severe weather) outranks a routine local story ──
{
  const weather = cluster('Severe storms could slam Houston with hail and damaging winds', ['Chron.com'], 2);
  const crash = cluster('Harris County deputy critically injured in motorcycle crash', ['KHOU Houston'], 1);
  const sW = scoreStory(weather, { cat: 'general', now: NOW, majorEvent: true });
  const sC = scoreStory(crash, { cat: 'general', now: NOW, majorEvent: false });
  ok(sW > sC, `AI1.10 Houston severe-weather outranks deputy crash: weather=${sW.toFixed(2)} crash=${sC.toFixed(2)}`);
}

// ── AI1.4: off-category items can't lead a page's State of Play ──
{
  const bizKw = ['stocks', 'market', 'earnings', 'economy', 'fed', 'inflation'];
  const enKw = ['oil', 'gas', 'energy', 'grid', 'solar', 'power'];
  const nfl = { title: 'NFL star quarterback signs record deal', desc: 'A blockbuster contract', cat: 'sports', link: 'n1' };
  const robot = { title: 'Humanoid robot walks on two legs in a demo', desc: 'Boston lab shows it off', cat: 'tech', link: 'r1' };
  const bizStory = { title: 'Stocks rally as earnings beat estimates', desc: '', cat: 'general', link: 'b1' };
  const enStory = { title: 'Oil prices climb on supply fears', desc: '', cat: 'general', link: 'e1' };
  ok(!categoryRelevant(nfl, 'business', bizKw), 'AI1.4 NFL story not relevant to Business SoP');
  ok(!categoryRelevant(robot, 'energy', enKw), 'AI1.4 robot story not relevant to Energy SoP');
  ok(categoryRelevant(bizStory, 'business', bizKw), 'AI1.4 earnings story IS relevant to Business (keyword)');
  ok(categoryRelevant(enStory, 'energy', enKw), 'AI1.4 oil story IS relevant to Energy (keyword)');
  ok(categoryRelevant({ title: 'anything', cat: 'business' }, 'business', bizKw), 'AI1.4 feed-category is authoritative');
  const filtered = filterSopByCategory([nfl, robot, bizStory], 'business', bizKw);
  ok(filtered.length === 1 && filtered[0].link === 'b1', 'AI1.4 filterSopByCategory drops off-category items');
}

// ── AI1.5: opinion/lifestyle detection + downrank, and the News geo-mix ──
{
  ok(contentClass({ link: 'https://x.com/opinion/take' }) === 'opinion', 'AI1.5 /opinion/ path → opinion');
  ok(contentClass({ title: 'Analysis: why the vote matters', link: 'https://x.com/a' }) === 'analysis', 'AI1.5 "Analysis:" title → analysis');
  ok(contentClass({ link: 'https://x.com/lifestyle/best-coats' }) === 'lifestyle', 'AI1.5 /lifestyle/ path → lifestyle');
  ok(contentClass({ title: 'Senate passes bill', link: 'https://x.com/news/1' }) === null, 'AI1.5 hard-news → null');
  ok(isOpinionOrLifestyle({ link: 'https://x.com/opinion/x' }) && isOpinionOrLifestyle({ link: 'https://x.com/style/x' }) && !isOpinionOrLifestyle({ title: 'Analysis: x' }), 'AI1.5 opinion+lifestyle excluded; analysis is not hard-excluded');
  // downrank sinks opinion below a same-coverage hard-news item
  const news = cluster('Senate passes funding bill', ['CNN', 'Reuters'], 2);
  const op = cluster('Opinion: the funding fight explained', ['CNN', 'Reuters'], 1);
  ok(scoreStory(news, { cat: 'general', now: NOW }) > scoreStory(op, { cat: 'general', now: NOW, downrank: DOWNRANK.opinion }), 'AI1.5 opinion downranked below hard news');
  // geo-mix: no geo in top 5, but 2 core outlets carry geo → promote one into top 5
  const mk = (title, source) => ({ title, source, link: 'g-' + title + source });
  const ranked = [mk('Local council meets', 'CNN'), mk('Market dips', 'CNBC'), mk('Weather update', 'KHOU'), mk('Sports recap', 'ESPN'), mk('Recipe ideas', 'NYT'), mk('Israel strikes Iran targets', 'CNN'), mk('Israel-Iran latest', 'Reuters')];
  const isGeo = a => /israel|iran/i.test(a.title);
  const isCoreFn = a => ['CNN', 'Reuters', 'CNBC', 'ESPN', 'NYT'].includes(a.source);
  const mixed = ensureGeoMix(ranked, { isGeo, isCore: isCoreFn, topN: 5 });
  ok(mixed.slice(0, 5).some(isGeo), 'AI1.5 geo-mix promotes a geopolitics story into the top 5');
  // but not when only ONE core outlet carries geo
  const one = ensureGeoMix([mk('A', 'CNN'), mk('B', 'CNBC'), mk('C', 'KHOU'), mk('D', 'ESPN'), mk('E', 'NYT'), mk('Israel news', 'CNN')], { isGeo, isCore: isCoreFn, topN: 5 });
  ok(!one.slice(0, 5).some(isGeo), 'AI1.5 geo-mix does NOT fire on a single outlet');
}

// ── ADD-7.3: an advice-column question headline is NOT Breaking even though "dies" matches ──
{
  const advice = item('My husband covers his dad\'s housing costs while his sister lives there rent-free. Can we evict her when their father dies?', 'MarketWatch', 0.5);
  // S4: a "dies at" story is Breaking only when MULTI-outlet — a real major death IS carried by many
  // outlets within minutes, so this is now two distinct publishers (was single-outlet CNN).
  const real = item('Warren Buffett dies at 96', 'CNN', 0.4);
  const real2 = item('Warren Buffett dies at 96', 'Reuters', 0.4);
  const solo = item('Former Local School Board Member Dies At 80', 'KHOU', 0.4); // S4: single-outlet obituary → NOT breaking
  const brk = qualifyBreaking([advice, real, real2, solo], { now: NOW });
  ok(!brk.some(b => /my husband/i.test(b.title)), 'ADD-7.3 advice-column question NOT Breaking');
  ok(brk.some(b => /buffett/i.test(b.title)), 'ADD-7.3 real (multi-outlet) death story IS Breaking');
  ok(!brk.some(b => /school board/i.test(b.title)), 'S4: single-outlet obituary is NOT Breaking');
  ok(!isHardNewsTitle({ title: 'Can we evict her when their father dies?' }) && !isHardNewsTitle({ title: 'My husband and I disagree' }), 'ADD-7.3 question + first-person are not hard news');
  ok(isHardNewsTitle({ title: 'Warren Buffett dies at 96' }), 'ADD-7.3 named-subject news is hard news');
}
// ── ADD-7.5: junk titles ──
ok(isJunkTitle({ title: 'December 2026' }) && isJunkTitle({ title: 'Home' }) && isJunkTitle({ title: 'Live' }) && isJunkTitle({ title: 'Subscribe' }), 'ADD-7.5 month-year + placeholders are junk');
ok(!isJunkTitle({ title: 'US House passes landmark energy permitting bill' }), 'ADD-7.5 real headline is not junk');
ok(isJunkTitle({ title: 'Reuters', source: 'Reuters' }), 'ADD-7.5 title equal to publisher is junk');

// AJ3: interest boost folds into scoreStory via the downrank channel (negative = boost). A followed
// interest lifts a matching story; Love lifts more (capped +2); a muted interest sinks it.
{
  const nowT = NOW;
  const base = (t) => item(t, 'Reuters', 2);
  const interests = [{ id: 'topic:energy', type: 'topic', label: 'energy', weight: 'follow' }, { id: 'topic:lng', type: 'topic', label: 'lng', weight: 'love' }];
  const matchStory = base('Energy and LNG demand surge across the Gulf');
  const plainStory = base('A routine local council meeting is held');
  const sc = (st) => scoreStory(st, { cat: 'business', now: nowT, downrank: -interestBoost(st, interests).boost });
  ok(sc(matchStory) > sc(plainStory), 'AJ3: interest-matched story outranks an unmatched one');
  const muteInterest = [{ id: 'topic:crypto', type: 'topic', label: 'crypto', weight: 'follow', muted: true }];
  const cryptoStory = base('Crypto token jumps after listing');
  ok(scoreStory(cryptoStory, { cat: 'business', now: nowT, downrank: -interestBoost(cryptoStory, muteInterest).boost }) === 0, 'AJ3: muted interest sinks the story to 0');
}

console.log(`\nAI1-RANKING — ${fail} failures, ${pass} passed`);
console.log(fail === 0 ? 'ALL PASS' : 'FAILURES ABOVE');
process.exit(fail ? 1 : 0);
