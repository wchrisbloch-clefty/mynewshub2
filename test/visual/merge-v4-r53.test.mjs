// R53 — event merging v4 (live Home, build 2026-12-21T22:18Z). MOCKED. M1..M7 (chip-export bill) → ONE
// event; N1 (two different anchors) and N2 (Venezuela + "help") → not linked; Rival Delta uses the same
// matcher (Buffalo shooter ≠ NY adult-daycare); merged outlets = the union. R35's 13/11 run in their own test.
import { linkVia, mergeSameEvent, frequentWordsByEvent } from '../../src/modules/top-stories/event.js';
import { rivalDelta, RIVAL_REF } from '../../src/modules/rival-delta/index.js';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const now = Date.parse('2026-12-21T22:00:00Z'); let k = 0;
const R = (title, srcs = null) => { k++; const ss = srcs || ['S' + k]; return { key: 'k' + k, title, cat: 'general', source: ss[0], pubDate: new Date(now - (5 + k) * 60000).toISOString(), members: ss.map((s, j) => ({ source: s, title, link: `https://x/${k}/${j}` })) }; };
const MT = ["Congress targets China's AI ambitions with sweeping bipartisan chip crackdown headed to Trump", 'US Congress passes AI chip export restrictions in wake of Nvidia scandal', 'US House unanimously passes export-control bill in emphatic rebuke to Trump', 'Congress Passes New Export Restrictions on A.I. Chips', 'House unanimously passes chip export control package after Senate does the same', 'House passes AI export control bills, sending them to Trump amid Nvidia scandal fallout', "House sends China chip sales crackdown to Trump's desk"];
const OUT = [['Politico', 'Axios'], ['Reuters'], ['The Guardian'], ['NYT'], ['AP'], ['CNBC'], ['The Hill']];
const M = MT.map((t, i) => R(t, OUT[i]));
const res = mergeSameEvent(M);
const groups = (Array.isArray(res) ? res : res.kept || []);
const grp = groups.find(g => (g.rows || [g]).some(r => r.title === MT[0]));
const inOne = grp && MT.every(t => (grp.rows || []).some(r => r.title === t));
ok(inOne, `M1..M7 → ONE event (${groups.length} group(s))`);
const fam = new Set(((grp && grp.members) || []).map(m => m.source));
ok(fam.size >= 8, `merged event outlets = union (${fam.size} ≥ 8)`);
// same, inside a 60-row pool where the frequency rule runs (story vocabulary must not turn "generic")
const SUBJ = ['Fed', 'Lakers', 'Louvre', 'Boeing', 'Tesla', 'Pentagon', 'NASA', 'Harvard', 'Amazon', 'Kroger', 'Disney', 'FEMA', 'Exxon', 'Spotify', 'Delta', 'Walmart', 'Uber', 'Pfizer', 'Nike', 'Netflix'];
const VERB = ['delays', 'opens', 'reviews', 'records', 'faces protest over', 'auctions', 'expands', 'recalls', 'hires', 'sues'];
const OBJ = ['museum wing', 'flight schedule', 'quarterly forecast', 'stadium lease', 'drug trial', 'holiday menu', 'rocket test', 'union contract', 'theme park', 'warehouse plan'];
const filler = Array.from({ length: 60 }, (_, i) => R(`${SUBJ[i % 20]} ${VERB[(i * 3) % 10]} ${OBJ[(i * 7) % 10]} in ${['Ohio', 'Maine', 'Utah', 'Idaho', 'Iowa'][i % 5]}`));
const big = [...M.map(r => ({ ...r })), ...filler];
const fq = frequentWordsByEvent(big);
ok(!['chip', 'export', 'control'].some(w => fq.has(w)), `per-event frequency: chip/export/control not "generic" (frequent: ${[...fq].slice(0, 6).join(',') || 'none'})`);
const res2 = mergeSameEvent(big); const g2 = (Array.isArray(res2) ? res2 : res2.kept || []).find(g => (g.rows || [g]).some(r => r.title === MT[0]));
ok(g2 && MT.every(t => (g2.rows || []).some(r => r.title === t)), 'M1..M7 still ONE event in a 67-row pool');
// N1, N2
const N1 = linkVia(R('Longtime Houston TV anchor delivers heartfelt farewell to KPRC 2'), R('Longtime Texas TV anchor Katy Blakey leaving NBC 5 after 12 years'));
ok(!N1, `N1 (two anchors) not linked${N1 ? ' — via ' + N1.via : ''}`);
const N2 = linkVia(R("An Emirati firm with Trump family ties wanted a Venezuela gold mine. The White House's help sparked a fight"), R("Can NABEP's Oil Expansion Help Revive Venezuela?"));
ok(!N2, `N2 (Venezuela + help) not linked${N2 ? ' — via ' + N2.via : ''}`);
// Rival Delta: Buffalo shooter vs our NY adult-daycare cluster (polluted with unrelated members)
const refName = (RIVAL_REF.general || [])[0];
const refItem = { title: 'Buffalo supermarket shooter convicted of federal hate crimes and could get death sentence', _feedName: refName, _feedPos: 1, link: 'https://ref/1', pubDate: new Date(now - 30 * 60e3).toISOString(), cat: 'general', source: refName };
const daycare = { title: 'Feds shut down New York adult daycare program, citing fraud', link: 'https://ours/1', source: 'NY Post', cat: 'general', pubDate: new Date(now - 40 * 60e3).toISOString(),
  _members: [{ title: 'Feds shut down New York adult daycare program, citing fraud', source: 'NY Post', link: 'https://ours/1' }, { title: 'Buffalo shooter case: federal jury reaches verdict', source: 'ZeroHedge', link: 'https://zh/1' }, { title: 'Techmeme: chip roundup', source: 'Techmeme', link: 'https://tm/1' }] };
const buffaloOurs = { title: 'Buffalo mass shooter convicted of hate crimes, could get death sentence', link: 'https://ours/2', source: 'AP', cat: 'general', pubDate: new Date(now - 35 * 60e3).toISOString() };
const rd1 = rivalDelta({ cat: 'general', items: [refItem], ours: [daycare], now });
ok(rd1 && rd1.top[0] && rd1.top[0].onPage === false, `Buffalo vs adult-daycare → not matched (onPage ${rd1 && rd1.top[0] && rd1.top[0].onPage}, ourTitle ${rd1 && rd1.top[0] && rd1.top[0].ourTitle})`);
const rd2 = rivalDelta({ cat: 'general', items: [refItem], ours: [daycare, buffaloOurs], now });
ok(rd2 && rd2.top[0].onPage && /Buffalo/.test(rd2.top[0].ourTitle || ''), `the real Buffalo story matches (${rd2 && rd2.top[0].ourTitle})`);
console.log(`\nMERGE-V4-R53 — ${fail} failure(s)`); console.log(fail ? 'FAIL' : 'ALL PASS'); process.exit(fail ? 1 : 0);
