// R19 — lane relevance. (a) Live Energy "Also Moving" carried a Nature paper "Ultrasonically controlled
// hydrogen therapy of myocardial infarction…" via "Your keyword: hydrogen". (b) Energy Trending said
// "Nothing trending in your lanes right now" while two bloom-lane rows qualified (South Bow / Grand
// Rapids pipeline; US natural gas storage). Reproduced on fixtures: both rows were dropped as
// 'already-on-page' (the page's used set includes Latest), and A3 forbids repeating a story in the
// rail — so the strip now shows their lane TOPICS. Titles RECONSTRUCTED from the booth description.
import { selectAlsoMoving } from '../../src/modules/also-moving/select.js';
import { laneTopicRows, trendDropReason } from '../../src/modules/trending-v2/index.js';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
// (a)
const kw = ['hydrogen', 'pipeline', 'ercot'];
const kwMatch = a => kw.filter(k => new RegExp(`\\b${k}\\b`, 'i').test(a.title));
const rej = [];
const pool = [
  { title: 'Ultrasonically controlled hydrogen therapy of myocardial infarction in a rat model', link: 'n1', source: 'Nature', cat: 'health' },
  { title: 'Hydrogen pipeline network approved for Gulf Coast industrial hub', link: 'n2', source: 'Axios', cat: 'tech' },
  { title: 'ERCOT issues conservation appeal as demand nears record', link: 'n3', source: 'KHOU', cat: 'bloom' },
];
const am = selectAlsoMoving(pool, { kwMatch, cat: 'bloom', rejected: rej });
ok(!am.some(r => /myocardial/.test(r.item.title)), 'Nature hydrogen-therapy paper rejected on Energy');
ok(rej.some(r => /off-lane-keyword|journal-off-lane|source-class-off-lane/.test(r.reason) && /myocardial/.test(r.title)), 'logged in alsoMovingRejected[] (off-lane-keyword)');
ok(am.some(r => /pipeline network/.test(r.item.title)), 'an off-lane item with ≥2 lane terms (hydrogen + pipeline) still qualifies');
ok(am.some(r => /ERCOT/.test(r.item.title)), 'an in-lane keyword item is untouched');
// (b)
const rows = [
  { term: 'South Bow restarts pipeline segment near Grand Rapids after leak', matchedTitle: 'South Bow restarts pipeline segment near Grand Rapids after leak', cat: 'bloom', seeded: true, outlets: 2, why: '2 outlets · your lanes', lane: 'in' },
  { term: 'US natural gas storage draw beats forecasts as cold snap lifts demand', matchedTitle: 'US natural gas storage draw beats forecasts as cold snap lifts demand', cat: 'bloom', seeded: true, outlets: 2, why: '2 outlets · your lanes', lane: 'in' },
];
const used = new Set(rows.map(r => r.term.toLowerCase()));
const keyOf = s => String(s).toLowerCase();
ok(rows.every(r => trendDropReason(r, { exclude: used, keyOf, laneCat: 'bloom' }) === 'already-on-page'), 'reproduced: both bloom rows drop as already-on-page (not off-lane) with laneCat=bloom');
const topics = laneTopicRows(rows, { laneCat: 'bloom' });
console.log('  topic rows:', topics.map(t => `${t.term} — ${t.why}`).join(' | '));
ok(topics.length === 2, `Energy Trending renders 2 rows (${topics.length})`);
ok(topics.every(t => !rows.some(r => r.term.toLowerCase().startsWith(t.term.toLowerCase()) && t.term.split(' ').length > 3)), 'rows are topics, not the on-page headlines (A3)');
ok(laneTopicRows([{ ...rows[0], cat: 'tech' }], { laneCat: 'bloom' }).length === 0, 'an off-lane row never becomes a lane topic');
console.log(fail ? `\n${fail} FAILED` : '\nALL PASS'); process.exit(fail ? 1 : 0);
