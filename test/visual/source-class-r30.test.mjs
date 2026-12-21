// R30 — R24 over-corrected: live Energy alsoMovingRejected[] rejected real energy stories as
// off-lane-keyword (hydrogen / microgrid). Rejection is now by SOURCE CLASS (journal / medical / gadget
// away from its home lane) unless ≥2 energy terms. Titles verbatim from CB's Energy report ("..." kept);
// their sources are RECONSTRUCTED (the report omits them). Wide-discovery shape as live. MOCKED.
// DECISION (CB may override): hydrogen and microgrid are IN the Energy lane.
import { selectAlsoMoving, sourceClassOf } from '../../src/modules/also-moving/select.js';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const KW = { bloom: ['hydrogen', 'microgrid'], business: ['hydrogen'], tech: ['gemini'] };
const kwMatch = (a, cat) => (KW[cat] || []).filter(k => new RegExp(`\\b${k}\\b`, 'i').test(a.title));
let n = 0; const W = (title, source, cat = 'bloom') => ({ title, source, link: 'l' + (++n), cat, _wide: true });
const KEEP = [W('Evonik Secures Green Hydrogen Supply for Rheinfelden Plant', 'Hydrogen Insight'), W('Hyundai Motor, Kia shares rally on hydrogen bus launch', 'Reuters'), W('Siemens launches Microgrid Integrated Switchboard...', 'Energy-Storage.News'), W('Hong Kong Backs 43 Hydrogen Trials, Targets Fuel Rules...', 'gasworld')];
const REJECT = [W('Ultrasonically controlled hydrogen therapy of myocardial infarction via heterojunction-enhanced...', 'Nature'), W('Gemini Helium Replaces Hydrogen at Same Price', 'Notebookcheck')];
const rej = [];
const rows = selectAlsoMoving([...KEEP, ...REJECT], { kwMatch, cat: 'bloom', rejected: rej, max: 10 });
for (const k of KEEP) ok(rows.some(r => r.item.title === k.title), `Energy keeps: ${k.title.slice(0, 50)}`);
for (const r of REJECT) ok(!rows.some(x => x.item.title === r.title), `Energy rejects: ${r.title.slice(0, 50)}`);
ok(rej.length === 2 && rej.every(r => /source-class-off-lane|ai-model-not-energy/.test(r.reason) && r.sourceClass) /* R42 may reject the Gemini row first — it still records its source class */, `alsoMovingRejected[] records the source class (${rej.map(r => r.sourceClass).join(',')})`);
ok(sourceClassOf('Nature') === 'journal' && sourceClassOf('Notebookcheck') === 'gadget' && sourceClassOf('Medscape') === 'medical' && sourceClassOf('Reuters') === null, 'source classes');
const techRows = selectAlsoMoving([W('Gemini Helium Replaces Hydrogen at Same Price', 'Notebookcheck', 'tech')], { kwMatch, cat: 'tech' });
ok(techRows.length === 1, 'a gadget site is in-lane on its own Tech page');
const bizRows = selectAlsoMoving(REJECT.map(r => ({ ...r, cat: 'business' })), { kwMatch, cat: 'business' });
ok(bizRows.length === 0, 'the Nature paper and the gadget row stay out of Business too');
console.log(fail ? `\n${fail} FAILED` : '\nALL PASS'); process.exit(fail ? 1 : 0);
