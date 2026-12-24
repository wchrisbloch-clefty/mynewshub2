// R58 — Breaking's why text / detail.outlets / breakingRaw.outlets agree on pages that never register Top
// Stories counts (Briefing, Sports). Live: Red Cross "4" vs 5/5; Eisenkot "3" vs 4/3; Judge/ICE "3" vs raw 4.
import { unifyBreakingCounts, countOutlets, __resetCounts } from '../../src/modules/importance/index.js';
import { readFileSync } from 'node:fs';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const M = (t, srcs, base) => srcs.map((s, i) => ({ source: s, title: t, link: `https://x/${base}/${i}` }));
const cases = [
  { t: 'Red Cross sells Washington headquarters', srcs: ['Axios', 'Washington Post', 'NPR', 'AP', 'Reuters'], why: '4 outlets · 30m', raw: 5 },
  { t: 'Eisenkot meets opposition leaders on coalition', srcs: ['Times of Israel', 'Haaretz', 'Reuters', 'Ynet'], why: '3 outlets · 12m', raw: 3 },
  { t: 'Judge blocks ICE courthouse arrests', srcs: ['AP', 'CNN', 'NYT', 'Politico'], why: '3 outlets · 40m', raw: 4 },
];
__resetCounts(); // Briefing / Sports: nothing registered
cases.forEach((c, i) => {
  const b = { title: c.t, link: `https://x/${i}/0`, source: c.srcs[0], _clusterMembers: M(c.t, c.srcs, i), _clusterSources: c.srcs.slice(0, c.raw), _breakingWhy: c.why };
  unifyBreakingCounts([b]);
  const shown = Number(/^(\d+)/.exec(b._breakingWhy)[1]); const detail = countOutlets({ ...b, _members: b._clusterMembers }); const raw = b._breakingOutlets;
  ok(shown === detail && detail === raw, `${c.t.slice(0, 26)}: shown ${shown} = detail ${detail} = raw ${raw}`);
});
const app = ['App.jsx', 'modules/debug/app-log.js'].map(f => readFileSync(new URL('../../src/' + f, import.meta.url), 'utf8')).join('\n'); // R101: the report's writers moved to app-log.js
ok(/const q = yield\* qualifyBreakingGen\(rest, \{ now: Date\.now\(\), rejected: _rej \}\);\s*unifyBreakingCounts\(q\);/.test(app), 'unified where Breaking is qualified (app root → every page, Briefing and Sports included)');
ok(/breakingRaw = q\.map\(b => \(\{[^}]*outlets: Number\.isFinite\(b\._breakingOutlets\)/.test(app), 'breakingRaw.outlets reads the same authority');
console.log(`\nBREAKING-PAGES-R58 — ${fail} failure(s)`); console.log(fail ? 'FAIL' : 'ALL PASS'); process.exit(fail ? 1 : 0);
