// AV.2 J1a (D1) — outlet FAMILIES. One newsroom through several feeds is one outlet; an aggregator is
// never an outlet (only the publisher in its " - Publisher" title suffix counts). Used by clustering
// ("N sources"), importance breadth, the breaking detector, coverage (core counts) and Top Headlines.
import { outletFamily, familySet, titlePublisher } from '../../src/modules/ranking/family.js';
import { clusterStories } from '../../src/modules/clustering/index.js';
import { importanceScore } from '../../src/modules/importance/index.js';
import { coverageOf } from '../../src/modules/ranking/score.js';
import { selectTopHeadlines } from '../../src/modules/top-headlines/select.js';
import { isCore } from '../../src/modules/ranking/rank.js';

let fail = 0; const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };
const eq = (a, b, m) => ok(a === b, `${m} (${JSON.stringify(a)})`);

// The family map (feed names read from DEFAULT_FEEDS in App.jsx).
for (const s of ['ESPN', 'ESPN NFL', 'ESPN NBA', 'ESPN CFB', 'ESPN CBB', 'ESPN Golf']) eq(outletFamily(s), 'ESPN', `${s} → ESPN`);
for (const s of ['CBS Sports NFL', 'CBS Sports NBA', 'CBS Sports CBB']) eq(outletFamily(s), 'CBS Sports', `${s} → CBS Sports`);
eq(outletFamily('CBS News'), 'CBS News', 'CBS News stays its own newsroom');
for (const s of ['CNBC Top News', 'CNBC Energy', 'CNBC Finance', 'CNBC Tech']) eq(outletFamily(s), 'CNBC', `${s} → CNBC`);
for (const s of ['Reuters (Google News)', 'Reuters Business (Google News)', 'Reuters']) eq(outletFamily(s), 'Reuters', `${s} → Reuters`);
for (const s of ['AP (Google News)', 'AP News', 'AP']) eq(outletFamily(s), 'AP', `${s} → AP`);
for (const s of ['NPR News', 'NPR Politics', 'NPR Business']) eq(outletFamily(s), 'NPR', `${s} → NPR`);
eq(outletFamily('Google News — Top stories', 'Fed holds rates steady - Reuters'), 'Reuters', 'Google News item → the publisher in its title suffix');
eq(outletFamily('Google News — Top stories', 'Fed holds rates steady'), null, 'Google News item with no publisher → not an outlet');
eq(outletFamily('Techmeme'), null, 'aggregator → not an outlet');
eq(titlePublisher('Judge blocks redo - WTOP News'), 'WTOP News', 'title suffix publisher parsed');
eq(familySet([{ source: 'CNBC Top News' }, { source: 'CNBC Energy' }, { source: 'Reuters (Google News)' }, { source: 'Reuters Business (Google News)' }]).size, 2, 'CNBC×2 + Reuters×2 = 2 families');

// Man United: one soccer story carried by ESPN/CBS Sports league feeds + Google News → ≤3 families.
const now = Date.now(); const iso = m => new Date(now - m * 60000).toISOString(); let n = 0;
const it = (source, title, m = 30) => ({ source, title, link: `https://ex.com/j1a/${++n}`, pubDate: iso(m), cat: 'sports' });
const MU = 'Man United relegation fears grow after another home defeat';
const mu = ['ESPN NFL', 'ESPN NBA', 'ESPN CFB', 'ESPN CBB', 'CBS Sports NFL', 'CBS Sports NBA', 'Google News — Sports'].map(s => it(s, MU));
const muC = clusterStories(mu).find(c => /Man United/.test(c.title));
ok(muC && muC._clusterSize <= 3, `Man United cluster ≤3 families in "N sources" (${muC && muC._clusterSize})`);
ok(coverageOf(muC).core <= 3, `Man United core families ≤3 (${coverageOf(muC).core})`);
const muImp = importanceScore(muC, { now, cat: 'sports' });
ok(muImp.parts.outlets <= 3, `Man United importance outlets ≤3 (${muImp.parts.outlets})`);
const muTH = selectTopHeadlines(mu, { now, lane: 'sports', isCore, keyOf: a => a.link });
ok(!muTH.length || muTH[0].outlets <= 3, `Man United Top Headlines "N sources" ≤3 (${muTH[0] && muTH[0].outlets})`);
ok(!muTH.length || muTH[0].source === 'ESPN', `Top Headlines shows the outlet, never a feed section name (${muTH[0] && muTH[0].source})`);

// Lee Majors: 13 real newsrooms → still ≥8 families.
const LM = 'Lee Majors, star of The Six Million Dollar Man, dies at 87';
const lm = ['BBC News', 'NPR News', 'Fox News', 'CNN', 'ABC News', 'CBS News', 'NBC News', 'AP (Google News)', 'Reuters (Google News)', 'The Guardian US', 'Variety', 'Deadline', 'The Hollywood Reporter', 'NPR Politics', 'Reuters Business (Google News)']
  .map(s => ({ ...it(s, LM, 40), cat: 'general' }));
const lmC = clusterStories(lm).find(c => /Lee Majors/.test(c.title));
ok(lmC && lmC._clusterSize >= 8, `Lee Majors still ≥8 families (${lmC && lmC._clusterSize})`);
ok(lmC && lmC._clusterSize === 13, `Lee Majors: 15 feeds → 13 families (NPR×2, Reuters×2 collapse) (${lmC && lmC._clusterSize})`);
ok(importanceScore(lmC, { now, cat: 'general' }).parts.outlets >= 8, 'Lee Majors importance outlets ≥8');

console.log(fail ? `\nOUTLET-FAMILY-J1A: ${fail} FAIL` : '\nOUTLET-FAMILY-J1A: ALL PASS');
process.exit(fail ? 1 : 0);
