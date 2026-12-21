// R16 — clusterLaneMix = 0. Booth (Dec 20): clusterLaneMix 5 while all six importance[] clusters were
// cat general, so the mixed clusters sat in the cross-category Home pool (tech/business/sports).
// clusterLaneMixDetail[] now names them; this fixture is RECONSTRUCTED from the shapes the detail
// exposes: a ≥0.28 bigram match across lanes (business ↔ sports, culture ↔ hard news).
import { clusterStories, laneMixDetail, laneMixCount, isCrossLaneSource } from '../../src/modules/clustering/index.js';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const now = Date.now(); const ago = m => new Date(now - m * 60e3).toISOString();
let n = 0; const M = (source, cat, title, min = 30) => ({ source, cat, title, pubDate: ago(min), link: `https://x.example/${n++}` });
const pool = [
  M('CNBC Top News', 'business', 'Disney and Fox finalize ESPN streaming joint venture deal', 20),
  M('ESPN', 'sports', 'Disney and Fox finalize ESPN streaming joint venture deal terms', 25),
  M('The Verge', 'tech', 'Apple unveils new iPhone camera features at event', 30),
  M('Variety', 'entertainment', 'Apple unveils new iPhone camera features used by filmmakers', 40),
  M('Yahoo Sports', 'sports', 'Chiefs beat Broncos in overtime thriller', 15),
  M('AP News', 'general', 'Chiefs beat Broncos in overtime thriller, clinch division', 18),
  M('Reuters', 'business', 'Oil prices rise as OPEC weighs output cut', 10),
  M('CNBC Top News', 'business', 'Oil prices rise as OPEC weighs deeper output cut', 12),
];
const cl = clusterStories(pool);
const detail = laneMixDetail(cl);
console.log('  clusters:', cl.map(c => `${(c._clusterMembers || [c]).length}× ${c.title.slice(0, 40)}`).join(' | '));
ok(laneMixCount(cl) === 0, `clusterLaneMix = ${laneMixCount(cl)} (detail ${JSON.stringify(detail.map(d => d.cats))})`);
const disney = cl.filter(c => /Disney/.test(c.title));
ok(disney.length === 2, 'business + sports Disney/ESPN rows stay separate (no cross-lane join)');
ok(cl.filter(c => /iPhone/.test(c.title)).length === 2, 'tech + entertainment iPhone rows stay separate');
const chiefs = cl.find(c => /Chiefs/.test(c.title) && (c._clusterMembers || []).length === 2);
ok(!!chiefs, 'a wire (AP) may join a sports cluster — flagged cross-lane');
ok(cl.some(c => /OPEC/.test(c.title) && (c._clusterMembers || []).length === 2), 'same-lane join unaffected');
ok(isCrossLaneSource('AP News') && isCrossLaneSource('Reuters Business (Google News)') && isCrossLaneSource('Google News — Top stories'), 'AP / Reuters / aggregators are the cross-lane flag');
ok(!isCrossLaneSource('ESPN') && !isCrossLaneSource('CNBC Top News') && !isCrossLaneSource('Breitbart'), 'nothing else is inferred cross-lane');
// the detail shape the report carries
const fake = [{ title: 'X', _clusterMembers: [M('CNBC', 'business', 'X a'), M('ESPN', 'sports', 'X b')] }];
const d = laneMixDetail(fake)[0];
ok(d && d.members.length === 2 && d.cats.join() === 'business,sports' && d.title === 'X', 'clusterLaneMixDetail rows carry title, member titles and member cats');
console.log(fail ? `\n${fail} FAILED` : '\nALL PASS'); process.exit(fail ? 1 : 0);
