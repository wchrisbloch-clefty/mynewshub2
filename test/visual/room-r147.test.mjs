// R147 — room in the first load: what App worked out on every page and nobody saw is gone, and what shows only after a tap, a search
// or a filter loads with it. The browser side is in dec29-page-r145. Pure. ROOT=<checkout> runs it on another build.
import { readFileSync } from 'node:fs';
const root = process.env.ROOT || new URL('../../', import.meta.url).pathname, read = f => readFileSync(`${root}/src/${f}`, 'utf8');
let fail = 0; const ok = (c, m) => { if (!c) fail++; console.log((c ? 'PASS ' : 'FAIL ') + m); };
const app = read('App.jsx'), foot = read('modules/page-footer/index.jsx'), side = read('modules/side-pages/index.jsx'), pm = read('modules/prediction/PredictionMarkets.jsx');
for (const w of ['recommended', 'readingStats', 'getRelated', 'alsoMovingKeys', 'trendingTopicsGen']) ok(!new RegExp(`\\b${w}\\b`).test(app), `App no longer works out ${w}`);
ok(/const readingStats = useMemo/.test(side), 'the Saved page counts for itself'); ok(/function\* trendingTopicsGen/.test(pm), 'the Prediction Markets box finds its own words');
for (const c of ['WebResults', 'RailFiltered', 'RailSources']) ok(new RegExp(`export function ${c}\\b`).test(foot) && new RegExp(`${c} = later\\('${c}'\\)`).test(app), `${c} loads when it is needed`);
ok(!/className="web-fallback"/.test(app) && !/className="src-pills"/.test(app), 'their markup is not in the first load');
// a hook or an icon a moved part uses must be imported where it now lives (a build does not notice)
for (const [f, t] of [['page-footer', foot], ['prediction', pm], ['side-pages', side]]) { const got = (t.match(/^import .*$/gm) || []).join(' '); for (const h of ['useState', 'useEffect', 'useMemo', 'ChevronDown']) if (new RegExp(`(?:\\b${h}\\(|<${h}\\b)`).test(t.replace(/^import .*$/gm, ''))) ok(got.includes(h), `${f} imports ${h}`); }
console.log(`\nROOM-R147 — ${fail} failure(s)`); process.exit(fail ? 1 : 0);
