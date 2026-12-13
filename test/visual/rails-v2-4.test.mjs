// V2.4 (AU): rails that mean something.
//  - Developing is SERIOUS-ONLY: soft verticals (pop culture/comedy/entertainment/lifestyle) and
//    opinion pieces never appear, whatever their outlet count; serious clusters still do.
//  - Trending carries its CATEGORY LANE: a trend matched to a feed cluster adopts that cluster's cat.
//  - Connections already means CROSS-CATEGORY + ≥2 shared entities + ≥2 outlets — asserted here so a
//    same-category or single-entity set never bridges.
import { selectTopHeadlines } from '../../src/modules/top-headlines/select.js'; // AV.2 A2: Developing retired → Top Headlines
import { buildTrends } from '../../src/modules/trending-v2/index.js';
import { findConnections } from '../../src/modules/connections/connections.js';

let fail = 0; const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };
const now = Date.now(); const ago = m => new Date(now - m * 60000).toISOString();

// ── Developing serious-only ───────────────────────────────────────────────────────────────────
const devItems = [
  { title: 'Senate passes the sweeping budget bill after an all-night session', link: 's1', source: 'Reuters', pubDate: ago(20), cat: 'general' },
  { title: 'Senate passes the sweeping budget bill after an all-night session', link: 's2', source: 'AP News', pubDate: ago(22), cat: 'general' },
  { title: 'Taylor Swift and Travis Kelce spotted at a cozy weekend getaway', link: 'p1', source: 'People', pubDate: ago(15), cat: 'popculture' },
  { title: 'Taylor Swift and Travis Kelce spotted at a cozy weekend getaway', link: 'p2', source: 'E! News', pubDate: ago(16), cat: 'popculture' },
  { title: 'Why the budget deal is a betrayal | George Monbiot', link: 'o1', source: 'The Guardian US', pubDate: ago(10), cat: 'general', url: 'https://www.theguardian.com/commentisfree/2026/dec/10/budget-betrayal' },
  { title: 'Why the budget deal is a betrayal | George Monbiot', link: 'o2', source: 'The Nation', pubDate: ago(11), cat: 'general' },
];
const dev = selectTopHeadlines(devItems, { now, lane: 'general', isCore: () => false, keyOf: a => (a.title || '').slice(0, 60).toLowerCase().replace(/\s+/g, ''), max: 8 });
ok(dev.some(r => /Senate passes/.test(r.title)), 'serious hard-news cluster appears in Developing');
ok(!dev.some(r => /Taylor Swift/.test(r.title)), 'pop-culture cluster is excluded (serious-only)');
ok(!dev.some(r => /betrayal/.test(r.title)), 'opinion/pipe-byline cluster is excluded (serious-only)');

// ── Trending category lane ────────────────────────────────────────────────────────────────────
const clusters = [
  { key: 'k-nvidia', title: 'Nvidia earnings blow past estimates on AI demand', outlets: 4, cat: 'tech' },
  { key: 'k-opec', title: 'OPEC signals a deeper oil output cut into spring', outlets: 3, cat: 'bloom' },
];
const built = buildTrends({ signals: { gtrends: [{ term: 'Nvidia earnings' }, { term: 'OPEC oil cut' }] }, clusters, interests: [], ring: [], now, caps: { beyond: 6 } });
const allTrends = [...built.in, ...built.beyond];
const nv = allTrends.find(t => /nvidia/i.test(t.term));
const op = allTrends.find(t => /opec/i.test(t.term));
ok(nv && nv.cat === 'tech', `a trend matched to a tech cluster carries cat='tech' (got ${nv && nv.cat})`);
ok(op && op.cat === 'bloom', `a trend matched to an energy cluster carries cat='bloom' (got ${op && op.cat})`);

// ── Connections: cross-category + ≥2 shared entities + ≥2 outlets ───────────────────────────────
const kw = { tech: ['data center'], bloom: ['data center'] };
const connValid = [
  { title: 'Microsoft Azure expands its data center footprint', link: 'c1', source: 'Reuters', pubDate: ago(30), cat: 'tech', desc: 'Microsoft Azure opens a new data center' },
  { title: 'Grid strains as a new Microsoft Azure data center comes online', link: 'c2', source: 'Bloomberg', pubDate: ago(40), cat: 'bloom', desc: 'Microsoft Azure data center power demand' },
];
const cValid = findConnections(connValid, { kw, max: 3 });
ok(cValid.length >= 1 && cValid[0].categories.length >= 2 && cValid[0].shared.length >= 2, `a cross-category ≥2-entity set bridges (bridge: ${cValid[0] && cValid[0].bridge})`);

const connSameCat = connValid.map(a => ({ ...a, cat: 'tech' }));
ok(findConnections(connSameCat, { kw, max: 3 }).length === 0, 'a same-category set never bridges (cross-category required)');

const connOneEntity = [
  { title: 'Microsoft reports record cloud revenue', link: 'd1', source: 'Reuters', pubDate: ago(30), cat: 'tech', desc: 'Microsoft cloud revenue' },
  { title: 'Microsoft opens a new campus in Atlanta', link: 'd2', source: 'AP News', pubDate: ago(40), cat: 'business', desc: 'Microsoft Atlanta campus' },
];
ok(findConnections(connOneEntity, { kw: {}, max: 3 }).length === 0, 'a single-shared-entity set never bridges (≥2 entities required)');

console.log(`\nRAILS-V2-4 — ${fail ? fail + ' FAIL' : 'ALL PASS'}`);
process.exit(fail ? 1 : 0);
