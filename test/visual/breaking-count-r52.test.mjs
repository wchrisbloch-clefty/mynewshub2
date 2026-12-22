// R52 — Breaking reads the ONE count authority (live Home: shown 7 / detail 3 / raw 8 for the chip-export
// item; Trump Accounts shown 8 / detail 5 / raw 8). MOCKED.
import { unifyBreakingCounts, registerCount, registeredCount, countOutlets, storyBreadth, __resetCounts } from '../../src/modules/importance/index.js';
import { labelAgreement } from '../../src/modules/debug/label-agree.js';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const M = (src, i, t = 'Trump Accounts reach $13B in deposits') => ({ source: src, title: t, link: `https://ex.com/${src.replace(/\W/g, '')}/${i}` });
__resetCounts();
// importance (Top Stories) registered 8 for this event, on member links the Breaking cluster shares
const tsMembers = ['AP', 'Reuters', 'CNBC', 'Bloomberg', 'NYT', 'WSJ', 'Axios', 'Fox Business'].map((s, i) => M(s, i));
registerCount(tsMembers, 8);
const brk = { title: 'Trump Accounts reach $13B in deposits', link: tsMembers[0].link, source: 'AP', _clusterMembers: tsMembers.slice(0, 5), _clusterSources: ['AP', 'Reuters', 'CNBC', 'Bloomberg', 'NYT', 'WSJ', 'Axios', 'Fox Business'], _breakingWhy: '7 outlets · 12m' };
const before = { shown: Number(/^(\d+)/.exec(brk._breakingWhy)[1]), detail: storyBreadth({ ...brk, _members: brk._clusterMembers }).n, raw: brk._clusterSources.length };
ok(new Set(Object.values(before)).size > 1, `before: three numbers differ (shown ${before.shown}, detail ${before.detail}, raw ${before.raw})`);
const [n] = unifyBreakingCounts([brk]);
ok(n === 8 && brk._breakingOutlets === 8 && /^8 outlets/.test(brk._breakingWhy), `after: shown "${brk._breakingWhy}", _breakingOutlets ${brk._breakingOutlets}, authority ${n}`);
ok(countOutlets({ ...brk, _members: brk._clusterMembers }) === 8, 'detail.outlets (countOutlets) = 8');
// a Breaking-only cluster (no Top Story) registers its count so every later label agrees
const H = 'Iran-Backed Houthi strike hits tanker';
const solo = { title: 'Iran-Backed Houthi strike hits tanker', link: 'https://ex.com/h/0', source: 'BBC', _clusterMembers: [M('BBC', 10, H), M('Reuters', 11, H), M('Al Jazeera', 12, H), M('AP', 13, H)], _clusterSources: ['BBC', 'Reuters', 'Al Jazeera', 'AP', 'CNN'], _breakingWhy: '5 outlets · 3m' };
const [n2] = unifyBreakingCounts([solo]);
ok(n2 === 4 && registeredCount({ ...solo, _members: solo._clusterMembers }) === n2 && solo._breakingWhy.startsWith(`${n2} outlets`), `Breaking-only cluster registered ${n2}, text "${solo._breakingWhy}"`);
// label agreement with Breaking included → 0 disagreements
const agree = labelAgreement({ importance: [{ title: brk.title, components: { outlets: 8 } }], breaking: [{ title: brk.title, detail: { outlets: brk._breakingOutlets } }, { title: solo.title, detail: { outlets: n2 } }], rendered: [{ title: brk.title, outlets: 8 }, { title: solo.title, outlets: n2 }] });
ok(agree && agree.disagreements === 0, `labelCounts.disagreements = ${agree && agree.disagreements} with Breaking included`);
console.log(`\nBREAKING-COUNT-R52 — ${fail} failure(s)`); console.log(fail ? 'FAIL' : 'ALL PASS'); process.exit(fail ? 1 : 0);
