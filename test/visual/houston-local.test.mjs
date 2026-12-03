// ADD-8: Houston-local relevance gate + CB neighbourhood boost. Real titles: syndicated NATIONAL
// stories a local station re-runs (Epstein files, Alicia Keys) must NOT read as Houston-local; genuine
// local stories do; CB's neighbourhoods boost, with the Bellaire-Ohio / Memorial-Day / Memorial-Hermann
// false positives guarded.
import { houstonLocalSignal, neighbourhoodBoost } from '../../src/modules/houston.js';

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const S = (title, desc = '') => ({ title, desc });

// --- NOT local: national stories carried by a Houston source ---
ok(houstonLocalSignal(S('Epstein files: DOJ releases new documents', 'Federal officials…')) === false, 'Epstein (national) → NOT Houston-local');
ok(houstonLocalSignal(S('Alicia Keys announces 2027 world tour dates', 'The singer…')) === false, 'Alicia Keys (national) → NOT Houston-local');
ok(houstonLocalSignal(S('Supreme Court hears major tariff case', '')) === false, 'SCOTUS national → NOT local');

// --- IS local: metro / county / suburb signal ---
ok(houstonLocalSignal(S('Houston METRO approves light rail extension', '')) === true, 'Houston → local');
ok(houstonLocalSignal(S('Harris County commissioners vote on flood bond', '')) === true, 'Harris County → local');
ok(houstonLocalSignal(S('Sugar Land council debates new development', '')) === true, 'Sugar Land suburb → local');

// --- neighbourhood boost: FOCUS +3 ---
ok(neighbourhoodBoost(S('Bellaire water main break floods streets')).boost === 3, 'Bellaire → +3 (focus)');
ok(neighbourhoodBoost(S('River Oaks mansion sells for record price')).boost === 3, 'River Oaks → +3');
ok(neighbourhoodBoost(S('West University Place raises property tax rate')).boost === 3, 'West University Place → +3');
ok(neighbourhoodBoost(S('Meyerland homes flood again after heavy rain')).boost === 3, 'Meyerland → +3');
ok(houstonLocalSignal(S('Bellaire water main break floods streets')) === true, 'neighbourhood alone makes it local');

// --- neighbourhood boost: SECONDARY +2 ---
ok(neighbourhoodBoost(S('The Heights gets new restaurant row')).boost === 2, 'The Heights → +2');
ok(neighbourhoodBoost(S('Galleria mall unveils renovation', 'Houston Galleria…')).boost === 2, 'Galleria → +2');
ok(neighbourhoodBoost(S('Memorial neighborhood debates zoning')).boost === 2, 'Memorial → +2');

// --- GUARDS: false positives must NOT boost ---
ok(neighbourhoodBoost(S('Bellaire, Ohio approves new budget')).boost === 0, 'Bellaire, Ohio → NO boost (guarded)');
ok(houstonLocalSignal(S('Bellaire, Ohio approves new budget')) === false, 'Bellaire, Ohio → NOT Houston-local');
ok(neighbourhoodBoost(S('Memorial Day weekend travel hits record')).boost === 0, 'Memorial Day → NO boost (holiday)');
ok(neighbourhoodBoost(S('Memorial Hermann opens new clinic')).boost === 0, 'Memorial Hermann → NO Memorial-neighbourhood boost (hospital)');

// --- a FOCUS hit outranks a SECONDARY hit in the same story ---
ok(neighbourhoodBoost(S('River Oaks and Galleria area traffic plan')).boost === 3, 'focus wins over secondary');

console.log(`\nHOUSTON-LOCAL — ${fail} failures, ${pass} passed`);
console.log(fail === 0 ? 'ALL PASS' : 'FAILURES ABOVE');
process.exit(fail ? 1 : 0);
