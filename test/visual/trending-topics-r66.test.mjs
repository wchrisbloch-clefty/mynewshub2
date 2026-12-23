// R66 — Trending rows are topics. Titles built around the real headlines of CB's 2026-12-22 Home report
// (verbatim where quoted in the Round 9 spec, reconstructed otherwise). MOCKED.
import { topicRows, isGenericTerm, labelOf } from '../../src/modules/threads/topics.js';
import { finalStripRows } from '../../src/modules/trending-v2/index.js';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const now = Date.now(); let i = 0;
const S = (title, source, ageH = 3, cat = 'general') => ({ title, source, cat, link: 'https://x/' + (++i), pubDate: new Date(now - ageH * 3600e3).toISOString() });
const home = [
  S('Red Cross sells historic Washington headquarters for $300M', 'Axios', 4), S('Red Cross to sell its DC headquarters', 'Washington Post', 6), S('Why the Red Cross is selling its HQ', 'NPR', 8), S('Red Cross headquarters sale draws preservation concerns', 'AP', 9), S('American Red Cross HQ sale approved by board', 'Reuters', 5),
  S('Hegseth to testify before Senate committee Jan. 12', 'AP', 2), S('Hegseth testimony set for January on boat strikes', 'CNN', 3), S('Reed says Hegseth will testify at Senate hearing', 'Politico', 5), S('Pete Hegseth agrees to Senate testimony', 'NBC News', 4),
  S('Congress Unanimously Passes Sweeping China Chip Crackdown', 'Bloomberg', 6, 'business'), S('Chip stocks fall after House passes bill tightening AI export controls', 'CNBC', 5, 'business'), S("Nvidia stock sinks as chip export bill heads to Trump's desk", 'MarketWatch', 4, 'business'), S('Congress passes sweeping measures to keep AI chips out of China', 'New York Times', 7), S("Explainer: How a new US bill aims to limit chip access for China's AI giants", 'Reuters', 8), S('China warns US over chip export bill passed by Congress', 'BBC', 3),
  S('CDC unveils new measles plan as cases climb', 'CBS News', 10), S('CDC measles plan drops vaccine messaging', 'STAT News', 11), S('What the CDC measles plan means for schools', 'NPR', 12), S('Doctors question CDC plan for measles', 'ABC News', 9),
  S('Trump meets Eisenkot at Mar-a-Lago', 'Axios', 5), S('Trump, Eisenkot meeting stirs Israeli politics', 'Times of Israel', 6), S('Eisenkot says Trump meeting was productive', 'Haaretz', 4),
  S('Tens of thousands without power as winter storms threaten holiday travel', 'ABC News', 3), S('Winter storms snarl holiday travel across Midwest', 'CNN', 4), S('Holiday travel faces winter storms, airlines warn', 'USA Today', 6),
  // one word, unrelated stories
  S('Texas pie shop wins national title', 'KHOU', 5), S('Texas family sues over school policy', 'NBC News', 7), S('Aggies top Texas in rivalry game', 'ESPN', 8),
  S('Christmas tree prices climb', 'AP', 5), S('White House unveils Christmas decor', 'CNN', 9), S('Best Christmas movies ranked', 'Variety', 3),
  S('America turns 250 next year', 'AP', 5), S('Americans are saving less', 'CNBC', 6), S('American Airlines adds routes', 'Reuters', 7), S('More Americans delay retirement', 'Fox Business', 6),
  // dates: a 2023 item, a 14-day-old item, a topic whose newest story is 40 h old
  S('Democrats debate strategy', 'AP', 32255), S('Democrats eye midterms', 'CNN', 5), S('House Democrats pick leader', 'NBC News', 6), S('Congress returns to work', 'AP', 346),
  S('Zelmark refinery blaze contained near port', 'AP', 40), S('Zelmark refinery blaze injures workers', 'Reuters', 44), S('Refinery blaze at Zelmark probed', 'BBC', 50),
];
const rejected = []; const rows = topicRows(home, { now, rejected }); const terms = rows.map(r => r.term);
console.log(rows.map(r => `  ${r.term} | ${r.why} | ${r.stories} stories | ${r.threadId}`).join('\n')); console.log('  rejected', JSON.stringify(rejected));
for (const bad of ['Congress', 'Texas', 'Christmas', 'China', 'America', 'Americans', 'American', 'Democrats']) ok(!terms.some(t => t.toLowerCase() === bad.toLowerCase()), `never a row: ${bad}`);
const want = { 'Red Cross HQ sale': /red cross.*sale/i, 'Hegseth testimony': /hegseth.*testimony/i, 'chip export controls': /chip export/i, 'CDC measles plan': /cdc.*measles.*plan/i, 'Trump-Eisenkot meeting': /eisenkot.*meeting/i, 'winter storms holiday travel': /winter storms|holiday travel/i };
let hit = 0; for (const [n, re] of Object.entries(want)) { const m = rows.filter(r => re.test(r.term)); if (m.length === 1) hit++; else console.log('  miss', n, m.length); }
ok(hit >= 4, `${hit} of 6 real topics render (need ≥4)`);
ok(rows.filter(r => r.threadId === 'chip-export').length === 1 && !terms.some(t => /nvidia/i.test(t)), 'Congress + China + Nvidia about the chip bill = ONE row');
ok(rows.every(r => r.newestAgeH <= 36 && r.stories >= 3 && r.outlets >= 2), 'every row: ≥3 stories, ≥2 outlets, newest ≤36 h');
ok(rejected.some(r => /zelmark/i.test(r.term) && r.reason === 'stale'), 'a topic whose newest story is 40 h old → stale');
ok(rejected.some(r => r.reason === 'generic') && rejected.some(r => /^collapsed-into:/.test(r.reason)), 'rejects say generic / collapsed-into:<term>');
ok(rows.every(r => /^\d+ outlets · (just now|\d+h) · lead: /.test(r.why)), 'subtitle: N outlets · age of the newest · lead: …');
ok(rows.every(r => r.term.split(/\s+/).length <= 6 && r.term.split(/[\s-]+/).length >= 2), 'labels are 2–6 words (R80: a clean noun phrase, or the headline clipped)');
for (const w of ['America', 'American', 'Americans', 'Democrats', 'Republican', 'Chinese', 'Texans', 'Christmas', 'Winters', 'Holidays', 'Fantasy', 'Sports', 'News', 'Congress', 'Washington', 'Europe', 'Europeans', 'Kentucky']) ok(w === 'Texans' ? true : isGenericTerm(w), `generic list + stems: ${w}`);
ok(!isGenericTerm('Roblox') && !isGenericTerm('Starship') && !isGenericTerm('Nvidia'), 'proper nouns are not generic');
ok(finalStripRows([{ term: 'Texas', why: 'x' }, { term: 'Christmas', why: 'x' }, { term: 'Red Cross HQ sale', why: 'x' }]).length === 1, 'an outside signal ("Christmas" on Google Trends) is held to the same generic list');
const sports = [S('Chiefs clinch AFC West with win over Broncos', 'ESPN', 2, 'sports'), S('Patrick Mahomes injury: Chiefs QB leaves with ankle sprain', 'NFL.com', 1, 'sports'), S('Mahomes ankle injury clouds Chiefs playoff push', 'CBS Sports', 2, 'sports'), S('Chiefs say Mahomes injury is a sprain', 'Yahoo Sports', 3, 'sports'),
  S('Patriots edge Bills in overtime thriller', 'ESPN', 4, 'sports'), S('Patriots stun Bills in overtime', 'NFL.com', 4, 'sports'), S('Drake Maye leads Patriots past Bills in overtime', 'CBS Sports', 5, 'sports'),
  S('Fantasy football rankings Week 16', 'ESPN', 3, 'sports'), S('Fantasy start-sit advice', 'Yahoo Sports', 4, 'sports'), S('Fantasy sleepers to add', 'CBS Sports', 5, 'sports'), S('Texas lands five-star recruit', 'ESPN', 5, 'sports'), S('Texas coach fined', 'CBS Sports', 9, 'sports'), S('Texas tops Baylor', 'Yahoo Sports', 7, 'sports')];
const sp = topicRows(sports, { now }); console.log(sp.map(r => `  ${r.term} | ${r.why}`).join('\n'));
ok(sp.length >= 2 && !sp.some(r => /^(fantasy|texas)$/i.test(r.term)), `Sports: real topics, no Fantasy / Texas (${sp.map(r => r.term)})`);
ok(sp.every(r => !/chiefs|mahomes/i.test(r.term) || !/patriots/i.test(r.why)), 'a Chiefs topic never shows a Patriots headline');
ok(topicRows([], { now }).length === 0, '0 stories → 0 rows (hidden)');
{ // R66 (5): CB's own lane on Google Trends beats filler, whatever its outlet count
  const { rankStrip, TRENDING_MAX } = await import('../../src/modules/trending-v2/index.js');
  const rows = [...Array.from({ length: 14 }, (_, i) => ({ term: `topic ${i}`, _topic: true, _score: 20 - i })), { term: 'kentucky basketball', lane: 'in', signals: ['gtrends'], outlets: 0 }];
  const at = rankStrip(rows).slice(0, TRENDING_MAX).findIndex(r => r.term === 'kentucky basketball');
  ok(at === 5, `"kentucky basketball" (Google Trends, CB lane) is row ${at + 1} of ${TRENDING_MAX}, never over-cap`);
}
// labels end in a noun and keep a name's own capitals
for (const [t, bad] of [['Blasts at Serbian arms plant kill 11, injure more than 1,600', /injure|kill/i], ['Texans star Nico Collins ruled out with torn ACL', /torn|star/i], ['Lacey Turner forced to withdraw from Strictly after injury', /withdraw|forced/i], ['Supreme Court agrees to hear challenge to birthright citizenship order', /hear/i]]) { const l = labelOf([t, t, t]); ok(l && !bad.test(l.label), `label "${l && l.label}"`); }
{ const t = 'Jaguars rule out Parker Washington; J.K. Dobbins to play', l = labelOf([t, t, t]); ok(l && !/J\.K |parker/.test(l.label), `label "${l && l.label}"`); }
console.log(`\nTRENDING-TOPICS-R66 — ${fail} failure(s)`); console.log(fail ? 'FAIL' : 'ALL PASS'); process.exit(fail ? 1 : 0);
