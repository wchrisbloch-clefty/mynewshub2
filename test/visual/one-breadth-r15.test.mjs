// R15 — ONE breadth number. Booth (Dec 20): importance[] rank 5 said outlets 2 with members across
// KHOU, ABC, Breitbart, CBS, The Hill, NBC, Google News; rank 6 said outlets 1 with NBC, KHOU,
// Breitbart, AP, Washington Times, Google News; breaking[] called the same doctor story "4 outlets"
// and the card painted no count. Member TITLES are RECONSTRUCTED (the report carries sources only):
// same event, reworded per outlet — which the old rep-only token gate rejected as "loose joins".
import { importanceScore, storyBreadth, clusterBreadth } from '../../src/modules/importance/index.js';
import { qualifyBreaking } from '../../src/modules/breaking/index.js';
import { selectTopHeadlines } from '../../src/modules/top-headlines/select.js';
import { labelAgreement } from '../../src/modules/debug/label-agree.js';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const now = Date.now(); const ago = m => new Date(now - m * 60e3).toISOString();
const M = (source, title, min) => ({ source, title, cat: 'general', pubDate: ago(min), link: `https://${source.replace(/\W/g, '').toLowerCase()}.example/${min}` });
const A = [ // rank 5
  M('KHOU', 'Houston ER doctor shot outside hospital; suspect in custody, police say', 22),
  M('ABC News', 'Doctor shot in Houston hospital parking garage, police say', 30),
  M('Breitbart', 'Houston emergency room doctor gunned down outside hospital', 34),
  M('CBS News', 'Suspect arrested after Houston doctor shot at hospital', 40),
  M('The Hill', 'Houston doctor shot outside hospital, suspect arrested', 45),
  M('NBC News', 'Houston ER physician shot in hospital garage; suspect detained', 50),
  M('Google News — Top stories', 'Doctor shot outside Houston hospital, police say - Houston Chronicle', 55),
];
const B = [ // rank 6
  M('NBC News', 'Texas Medical Center shooting: what we know about the doctor who was shot', 25),
  M('KHOU', 'Texas Medical Center shooting: doctor wounded, man charged', 35),
  M('Breitbart', 'Man charged in Texas Medical Center doctor shooting', 38),
  M('AP News', 'Man charged in shooting of doctor at Texas Medical Center', 44),
  M('Washington Times', 'Doctor shot at Texas Medical Center; man charged with attempted murder', 52),
  M('Google News — Top stories', 'Man charged after doctor shot at Texas Medical Center - FOX 26 Houston', 58),
];
for (const [name, mem, min] of [['rank5', A, 6], ['rank6', B, 5]]) {
  const rep = mem[0];
  const one = clusterBreadth(mem, { category: 'general', repTitle: rep.title });
  const imp = importanceScore({ title: rep.title, cat: 'general', pubDate: rep.pubDate, _clusterMembers: mem }, { now });
  const card = storyBreadth({ ...rep, _members: mem });
  const th = selectTopHeadlines([{ ...rep, _clusterMembers: mem }], { now, lane: 'general', keyOf: a => a.title.toLowerCase().slice(0, 60), max: 8, isCore: () => true });
  const thRow = th.find(r => mem.some(m => m.title === r.title)) || {};
  console.log(`  ${name}: families=${one.families.join(', ')} | importance=${imp.parts.outlets} card=${card.n} topHeadlines=${thRow.outlets}`);
  ok(one.n >= min, `${name}: outlets ${one.n} >= ${min}`);
  ok(imp.parts.outlets === one.n && card.n === one.n, `${name}: importance components.outlets = card label = clusterBreadth (${imp.parts.outlets}/${card.n}/${one.n})`);
  ok(thRow.outlets === undefined || thRow.outlets === one.n, `${name}: Top Headlines row count agrees (${thRow.outlets})`);
  ok(!one.families.some(f => /google news/i.test(f)), `${name}: Google News counts as its underlying outlet, never itself`);
}
ok(clusterBreadth(A, { category: 'general', repTitle: A[0].title }).families.includes('Houston Chronicle'), 'Google News "- Houston Chronicle" suffix → Houston Chronicle');
// breaking[]: the same members, through the detector's own path
const pre = [{ ...A[0], _clusterMembers: A, _clusterSources: A.map(m => m.source), isAlert: true }];
const br = qualifyBreaking(pre, { now, limit: 5 });
const brOut = br[0] && br[0]._breakingWhyDetail && br[0]._breakingWhyDetail.outlets;
console.log('  breaking detail.outlets =', brOut, br.length ? '' : '(not breaking — checked via rejected below)');
const rej = []; qualifyBreaking(pre, { now, limit: 5, rejected: rej });
const brN = brOut != null ? brOut : (rej[0] && rej[0].outlets);
ok(brN === clusterBreadth(A, { category: 'general', repTitle: A[0].title }).n, `breaking outlets = clusterBreadth (${brN})`);
// the report audit
const nA = clusterBreadth(A, { category: 'general', repTitle: A[0].title }).n;
const agree = labelAgreement({ importance: [{ title: A[0].title, components: { outlets: nA } }], breaking: [{ title: A[0].title, detail: { outlets: brN } }], rendered: [{ title: A[0].title, numbers: [nA] }] });
ok(agree.disagreements === 0, `labelCounts.disagreements = ${agree.disagreements}`);
const bad = labelAgreement({ importance: [{ title: 'X story', components: { outlets: 2 } }], breaking: [{ title: 'X story', detail: { outlets: 4 } }] });
ok(bad.disagreements === 1, 'the old 2-vs-4 split is caught as a disagreement');
// still guarded: a loose single-token join is not breadth
const loose = clusterBreadth([M('Reuters', 'Fed holds rates steady as inflation cools', 5), M('CNN', 'Fed holds rates steady, signals patience on inflation', 9), M('ESPN', 'Steady rain delays Fed Cup final', 12)], { category: 'general', repTitle: 'Fed holds rates steady as inflation cools' });
ok(loose.n === 2, `a loosely-joined cross-lane item is not counted (${loose.n})`);
console.log(fail ? `\n${fail} FAILED` : '\nALL PASS'); process.exit(fail ? 1 : 0);
