// R32 — off-lane Trending rows on non-Home pages (CB's iPad, Dec 21 14:18Z). Terms VERBATIM; their cats
// reproduce the live shape (a wide-discovery seed carries the PAGE's cat; signal rows carry none or
// another lane). MOCKED.
import { trendDropReason, laneContent } from '../../src/modules/trending-v2/index.js';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const base = { why: 'x', signals: ['velocity'] };
const sports = [
  { ...base, term: 'Congress rushes to tighten AI export controls in aftermath of Nvidia investigations', cat: 'sports', seeded: true, why: '2 outlets · your lanes' },
  { ...base, term: 'openai wedding', cat: 'sports', signals: ['gtrends'] },
  { ...base, term: 'Going postal', cat: null, seeded: true, signals: ['wikipedia'] },
];
for (const t of sports) { const r = trendDropReason(t, { laneCat: 'sports' }); ok(!!r, `Sports rejects "${t.term.slice(0, 40)}" (${r})`); }
const avengers = { ...base, term: 'Avengers: Secret Wars', cat: 'business', signals: ['wikipedia'], why: 'Wikipedia +16%' };
ok(!!trendDropReason(avengers, { laneCat: 'business' }), `Business rejects "Avengers: Secret Wars" (${trendDropReason(avengers, { laneCat: 'business' })})`);
const oil = { ...base, term: 'Oil', cat: 'bloom', seeded: true, why: '3 outlets · your lanes' };
ok(trendDropReason(oil, { laneCat: 'bloom' }) === null, 'Energy keeps "Oil"');
ok(trendDropReason({ ...base, term: 'Texans clinch AFC South', cat: 'sports', seeded: true }, { laneCat: 'sports' }) === null, 'Sports keeps a real sports row');
ok(trendDropReason({ ...base, term: 'Fed holds rates steady', cat: 'business', seeded: true }, { laneCat: 'business' }) === null, 'Business keeps a real markets row');
// Home unchanged: no lane-content gate
for (const t of [...sports, avengers]) ok(laneContent(null, t.term) && !String(trendDropReason({ ...t, cat: t.cat || 'general' }, { laneCat: null }) || '').startsWith('off-lane'), `Home strip unchanged for "${t.term.slice(0, 30)}"`);
console.log(fail ? `\n${fail} FAILED` : '\nALL PASS'); process.exit(fail ? 1 : 0);
