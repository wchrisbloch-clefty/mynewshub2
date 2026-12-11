// V2.6 (AU): Energy hub relevance. On the Energy vertical (bloom), oil & gas / power & utilities /
// data-center stories are in-lane by domain and earn hub weight even without a keyword follow, so a
// market-linked energy story leads over a soft one; and a small single-PROJECT story (a named foreign
// plant/deal, not a commodity macro) needs ≥3 outlets before it can lead.
import { importanceScore } from '../../src/modules/importance/index.js';

let fail = 0; const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };
const now = Date.now(); const iso = h => new Date(now - h * 3600e3).toISOString();
const CORE = ['Reuters', 'Bloomberg', 'CNBC Top News', 'WSJ Business', 'AP News'];
const mems = (title, n, hAgo) => Array.from({ length: n }, (_, i) => ({ source: CORE[i % CORE.length], pubDate: iso(hAgo), cat: 'bloom', title }));
const score = (title, n, hAgo, ctx = {}) => importanceScore({ title, cat: 'bloom', pubDate: iso(hAgo), _clusterMembers: mems(title, n, hAgo) }, { now, cat: 'bloom', ...ctx });

// (1) an oil/gas/power story earns the energy hub even with no keyword follow (empty ctx.keywords)
const oilHub = score('Oil surges as OPEC signals a deeper output cut', 3, 2);
ok(oilHub.parts.hub >= 13, `oil/OPEC story earns energy hub without a follow (hub=${oilHub.parts.hub})`);
const powerHub = score('ERCOT warns the Texas power grid faces a winter supply crunch', 3, 2);
ok(powerHub.parts.hub >= 13, `power-grid story earns energy hub (hub=${powerHub.parts.hub})`);
const dcHub = score('Data center demand drives a new surge in electricity prices', 3, 2);
ok(dcHub.parts.hub >= 13, `data-center energy story earns energy hub (hub=${dcHub.parts.hub})`);

// (2) a soft energy-adjacent story does NOT get the hub
const soft = score('How to cut your home heating bill this winter, explained', 3, 2);
ok(soft.parts.hub === 0, `a soft how-to does not earn the energy hub (hub=${soft.parts.hub})`);

// (3) a market-linked oil story beats the soft story on the Energy page
ok(oilHub.score > soft.score, `the oil/market story outranks the soft one (${oilHub.score} > ${soft.score})`);

// (4) a small single-PROJECT story needs ≥3 outlets to lead — 1 outlet is penalised, 3 is not
const proj1 = score('Acme Co to build a small hydro project in Botswana', 1, 1);
const proj3 = score('Acme Co to build a small hydro project in Botswana', 3, 1);
ok(proj1.parts.pen.includes('energy-single-project'), 'a 1-outlet foreign single-project is penalised');
ok(!proj3.parts.pen.includes('energy-single-project'), 'the same story with 3 outlets is NOT penalised (≥3 may lead)');
ok(proj3.score > proj1.score, `≥3-outlet coverage lifts the project story above its 1-outlet form (${proj3.score} > ${proj1.score})`);

// (5) the single-project penalty never touches a commodity/market macro (oil move is the lane)
const oilMacro = score('Oil prices jump 4% as supply fears mount', 1, 1);
ok(!oilMacro.parts.pen.includes('energy-single-project'), 'an oil/commodity macro is never hit by the single-project penalty');

// (6) non-energy categories are unaffected (general story keeps hub=0 here)
const gen = importanceScore({ title: 'Oil surges as OPEC signals a deeper output cut', cat: 'general', pubDate: iso(2), _clusterMembers: mems('Oil surges as OPEC signals a deeper output cut', 3, 2).map(m => ({ ...m, cat: 'general' })) }, { now, cat: 'general' });
ok(gen.parts.hub === 0, 'the energy hub does not fire on a general-category story (no follow)');

console.log(`\nENERGY-HUB-V2-6 — ${fail ? fail + ' FAIL' : 'ALL PASS'}`);
process.exit(fail ? 1 : 0);
