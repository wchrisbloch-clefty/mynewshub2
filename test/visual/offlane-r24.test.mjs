// R24 — R19(a) did not hold live. Energy "Also Moving" (Dec 20 20:37 CT) still showed the two titles
// below (verbatim; the report truncated the first) under "Your keyword: hydrogen". Root cause: both came
// from WIDE DISCOVERY (keyword web search), which stamps every row with the PAGE's cat (`_wide:true`), so
// R19's item-cat test never fired. Fixture reproduces that shape. MOCKED.
import { selectAlsoMoving } from '../../src/modules/also-moving/select.js';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const KW = { bloom: ['hydrogen', 'pipeline', 'ercot'], business: ['dividend', 'hydrogen'], tech: ['nvidia', 'gemini'] };
const kwMatch = (a, cat) => (KW[cat] || []).filter(k => new RegExp(`\\b${k}\\b`, 'i').test(a.title));
const live = cat => [
  { title: 'Ultrasonically controlled hydrogen therapy of myocardial infarction via heterojunction-enhanced...', source: 'Nature', link: 'n1', cat, _wide: true, _tier: 'reported' },
  { title: 'Gemini Helium replaces Hydrogen: What free and AI Plus users get', source: 'Notebookcheck', link: 'n2', cat, _wide: true, _tier: 'reported' },
];
for (const cat of ['bloom', 'business', 'tech']) {
  const rej = [];
  const rows = selectAlsoMoving(live(cat), { kwMatch, cat, rejected: rej });
  ok(!rows.some(r => /myocardial|Gemini Helium/.test(r.item.title)) || (cat === 'tech' && rows.every(r => !/myocardial/.test(r.item.title))), `${cat}: both live titles kept out (${rows.map(r => r.item.title.slice(0, 20)).join(', ') || 'none'})`);
  if (cat === 'bloom') ok(rej.filter(r => /myocardial|Gemini Helium/.test(r.title)).length === 2, `alsoMovingRejected[] lists both on Energy (${rej.map(r => r.reason).join(',')})`);
}
// still fine: a wide row with two energy terms, an in-lane feed row with one keyword, a journal with 2 terms
const keep = selectAlsoMoving([
  { title: 'Hydrogen pipeline network approved for Gulf Coast hub', source: 'Axios', link: 'k1', cat: 'bloom', _wide: true },
  { title: 'ERCOT issues conservation appeal as demand nears record', source: 'KHOU', link: 'k2', cat: 'bloom' },
  { title: 'Hydrogen storage in salt caverns could stabilise the power grid', source: 'Nature', link: 'k3', cat: 'bloom' },
], { kwMatch, cat: 'bloom' });
ok(keep.length === 3, `in-lane rows still qualify (${keep.length}/3)`);
console.log(fail ? `\n${fail} FAILED` : '\nALL PASS'); process.exit(fail ? 1 : 0);
