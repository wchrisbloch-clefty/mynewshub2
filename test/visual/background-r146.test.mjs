// R146 — a piece on how it came to this stands below the news itself. Headlines from the live page of Dec 29. Pure.
import { dec29, US, YEAR } from './dec29fix.mjs';
const root = process.env.ROOT ? `file://${process.env.ROOT}/src/modules/` : new URL('../../src/modules/', import.meta.url).href, get = p => import(root + p);
let fail = 0; const ok = (c, m) => { if (!c) fail++; console.log((c ? 'PASS ' : 'FAIL ') + m); };
const NOW = Date.parse('2026-12-29T18:35:00Z'); Date.now = () => NOW;
const X = await get('subject/index.js'), { homeRowsGen, newsRowsGen, fullDay } = await get('briefing/home-news.js'), { drain } = await get('perf/sliced.js');
for (const t of [YEAR, 'What led to the US strike on Cuba', 'The US strike on Cuba was years in the making', 'How we got here: US attack on Cuba', 'A timeline of the US attack on Cuba', 'US attack on Cuba caps months of threats']) ok(!X.saysWhat(t), `background: ${t}`);
for (const t of [US, 'US strikes Cuba after months of threats', 'US strikes Cuba']) ok(X.saysWhat(t), `says what happened: ${t}`);
const NEWS = ['The New York Times', 'CNN', 'BBC News', 'NPR', 'CBS News', 'Politico', 'The Hill', 'Axios'];
let bad = 0, runs = 0, eg = ''; const base = dec29(NOW).filter(a => a.title !== US && a.title !== YEAR); let k = 0;
const mk = (t, srcs, min) => srcs.map((source, i) => ({ cat: 'general', source, title: t, desc: '', link: 'https://b.test/' + ++k, pubDate: new Date(NOW - (min + i) * 6e4).toISOString() }));
for (const nUs of [1, 2, 4]) for (const nYear of [1, 3, 6]) for (const [mu, my] of [[60, 5], [5, 60], [300, 5], [30, 30]]) for (const flip of [0, 1]) { const a = mk(US, ['AP News', 'Reuters', 'NBC News', 'USA Today'].slice(0, nUs), mu), b = mk(YEAR, NEWS.slice(0, nYear), my), arts = { general: flip ? [...b, ...a, ...base] : [...base, ...a, ...b] }, o = { now: NOW, mkt: {} };
  for (const rs of [drain(homeRowsGen(arts, o)).slice(0, 6), fullDay(drain(newsRowsGen(arts, o)))]) { runs++; const t = rs.map(r => r.item.title), i = t.indexOf(US), j = t.indexOf(YEAR); if (j >= 0 && (i < 0 || i > j)) { bad++; eg = eg || `${nUs}/${nYear} ${mu}/${my}: ${t.slice(0, 3).join(' | ')}`; } } }
ok(!bad, `the strike stands above the background piece in ${runs - bad} of ${runs} ${eg}`);
console.log(`\nBACKGROUND-R146 — ${fail} failure(s)`); process.exit(fail ? 1 : 0);
