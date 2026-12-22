// R51 — Trending rendered rejected + junk terms (live, build 2026-12-21T22:18Z). MOCKED with the exact
// live lists. Cause (R38 gap): the guard filtered against a reject Set rebuilt per render inside one
// component; trendingRejected accumulates across renders/instances, and the in-your-world lane never ran
// the context check — so "Going postal" (Wikipedia-only) rendered while another pass had rejected it.
import { trendDropReason, finalStripRows, termKey, notePageReject, pageRejectedKeys, __resetPageRejects, isWikiOnlyNoTie } from '../../src/modules/trending-v2/index.js';
import { topicRows } from '../../src/modules/threads/topics.js'; // R66: the word-count engine is retired
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const going = { term: 'Going postal', why: 'Wikipedia +364%', signals: ['wikipedia'], extCount: 1, cat: 'business' };
for (const page of ['general', 'business', 'bloom']) {
  __resetPageRejects();
  const laneCat = page === 'general' ? null : page;
  // in-your-world lane (strong=false) — the path that used to let it through
  const rIn = trendDropReason(going, { laneCat, strong: false });
  ok(rIn === 'wiki-no-news-tie' || /^off-lane/.test(rIn || ''), `[${page}] "Going postal" rejected in the in-lane pass too (${rIn})`);
  // cross-render / cross-instance: render 1 rejects in Beyond, render 2 has it in-lane with a (fake) context
  notePageReject(page, termKey('Going postal'), 'no-trend-context');
  const render2 = [{ term: 'Going postal', why: 'Wikipedia +364%' }, { term: 'Senate passes defense bill', why: '6 outlets' }];
  const shown = finalStripRows(render2, { rejectedKeys: pageRejectedKeys(page) });
  const rejected = [...pageRejectedKeys(page)];
  ok(!shown.some(t => rejected.includes(termKey(t.term))), `[${page}] rendered ∩ trendingRejected = ∅ (${shown.map(t => t.term).join(', ')})`);
  ok(!shown.some(t => t.term === 'Going postal'), `[${page}] "Going postal" absent`);
}
ok(!isWikiOnlyNoTie({ term: 'Starship', signals: ['wikipedia'], matchedKey: 'starship booster' }), 'a Wikipedia term WITH a news tie is kept');
// readmitted rows still pass
__resetPageRejects(); notePageReject('bloom', termKey('Pipelines'), 'already-on-page');
ok(finalStripRows([{ term: 'Pipelines', why: 'x', readmittedBy: 'lane-topic' }], { rejectedKeys: pageRejectedKeys('bloom') }).length === 1, 'a row with readmittedBy:<rule> still renders');
// Sports entities — exact live sources
const S = (title, source) => ({ title, source, pubDate: new Date().toISOString() });
const sports = [
  S('Arizona Sports Betting: Best AZ Sportsbook Promos & Apps', 'Covers'),
  S('Best AZ sportsbook apps ranked for the playoffs', 'Action Network'),
  S('Apps That Pay Out Fastest This Week', 'SBR'),
  S("What's Next For This Year's Classic Winners?", 'BloodHorse'),
  S("What Kirby Smart Said After Georgia's Loss", 'On3'),
  S('What We Learned From Week 15', 'The Ringer'),
  S('Week 15 NFL betting promos: Get almost $4,000 in bonuses from top books', 'Covers'),
  S('Chiefs odds: best bets for Sunday', 'Action Network'),
  S('Chiefs parlay picks for Week 15', 'Pickswise'),
  S('4-star WR Cayden Lancelin is down to Florida, Kentucky and Tennessee', '247Sports'),
  S('Recruit lists Kentucky, Ohio State and Michigan as finalists', 'On3'),
  S('Kentucky, Florida or Alabama: where the five-star lands', 'Rivals'),
  S('Steelers clinch playoff berth with win over Ravens', 'ESPN'),
  S('Steelers defense dominates in Baltimore', 'CBS Sports'),
  S('How the Steelers turned their season around', 'The Athletic'),
];
const ents = topicRows(sports, { max: 6 }).map(r => r.term);
console.log('  sports entities:', JSON.stringify(ents));
for (const bad of ['Apps', 'What', 'Chiefs', 'Kentucky']) ok(!ents.includes(bad), `Sports: "${bad}" absent`);
ok(!ents.includes('Steelers'), 'Sports: three unrelated Steelers angles are not one topic (R66: incoherent)');
const st = topicRows([S('Steelers clinch playoff berth with win over Ravens', 'ESPN'), S('Steelers clinch playoff berth in Baltimore', 'CBS Sports'), S('Playoff berth: Steelers clinch after beating Ravens', 'The Athletic')], {});
ok(st.length === 1 && /steelers/i.test(st[0].term), `one Steelers event, 3 outlets → a row (${st.map(r => r.term)})`);
const two = topicRows([S('Lakers beat Celtics', 'ESPN'), S('Lakers win again', 'ESPN'), S('Lakers roll', 'ESPN')], {}).map(r => r.term);
ok(!two.length, 'one outlet only → not trending (≥2 outlets)');
console.log(`\nTRENDING-REJECTS-R51 — ${fail} failure(s)`); console.log(fail ? 'FAIL' : 'ALL PASS'); process.exit(fail ? 1 : 0);
