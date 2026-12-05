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
ok(neighbourhoodBoost(S('Bellaire city council')).boost === 3, 'Bellaire city council (no other state) → +3');
ok(neighbourhoodBoost(S('River Oaks mansion sells for record price')).boost === 3, 'River Oaks → +3');
ok(neighbourhoodBoost(S('West University Place raises property tax rate')).boost === 3, 'West University Place → +3');
ok(neighbourhoodBoost(S('Meyerland homes flood again after heavy rain')).boost === 3, 'Meyerland (unique) → +3');
ok(neighbourhoodBoost(S('Brays Bayou flood warning for Meyerland')).boost === 3, 'Brays Bayou / Meyerland → +3');
ok(houstonLocalSignal(S('Brays Bayou flood warning for Meyerland')) === true, 'Brays Bayou / Meyerland → local');
ok(houstonLocalSignal(S('Bellaire city council')) === true, 'Bellaire city council → local');

// --- SECONDARY +2 only WITH a Houston/TX context signal (ambiguous words) ---
ok(neighbourhoodBoost(S('Galleria mall unveils renovation', 'Houston Galleria…')).boost === 2, 'Galleria + Houston → +2');
ok(neighbourhoodBoost(S('The Heights restaurant row grows', 'A new block in the Houston Heights…')).boost === 2, 'Houston Heights → +2');
ok(neighbourhoodBoost(S('Flooding hits the Memorial area of Houston')).boost === 2, 'Memorial + Houston → +2');

// --- AMBIGUOUS bare words must NOT count (no Houston context) ---
ok(neighbourhoodBoost(S('Lincoln Memorial protest draws thousands')).boost === 0, 'Lincoln Memorial → 0');
ok(houstonLocalSignal(S('Lincoln Memorial protest draws thousands')) === false, 'Lincoln Memorial → NOT local');
ok(neighbourhoodBoost(S('Memorial service in Ohio honors veterans')).boost === 0, 'Memorial service in Ohio → 0');
ok(houstonLocalSignal(S('Memorial service in Ohio honors veterans')) === false, 'Memorial/Ohio → NOT local');
ok(neighbourhoodBoost(S('Galleria mall in Milan reopens')).boost === 0, 'Galleria in Milan → 0');
ok(houstonLocalSignal(S('Galleria mall in Milan reopens')) === false, 'Galleria/Milan → NOT local');
ok(neighbourhoodBoost(S('War memorial in Arkansas rededicated')).boost === 0, 'War memorial in Arkansas → 0');
ok(houstonLocalSignal(S('War memorial in Arkansas rededicated')) === false, 'War memorial/Arkansas → NOT local');
ok(neighbourhoodBoost(S('Heights neighborhood association meets')).boost === 0, 'bare Heights (no Houston) → 0');
ok(neighbourhoodBoost(S('Memorial neighborhood debates zoning')).boost === 0, 'bare Memorial (no Houston) → 0');

// --- bare "Texas" is NOT a Houston signal; another Texas city keeps the ambiguous word false ---
ok(houstonLocalSignal(S('Galleria mall opens in Dallas, Texas')) === false, 'Galleria in Dallas, Texas → NOT local (bare Texas is not a Houston signal)');
ok(neighbourhoodBoost(S('Galleria mall opens in Dallas, Texas')).boost === 0, 'Galleria/Dallas → 0 boost');
ok(houstonLocalSignal(S('Memorial High School in Frisco, Texas')) === false, 'Memorial HS in Frisco, Texas → NOT local');
ok(neighbourhoodBoost(S('Memorial High School in Frisco, Texas')).boost === 0, 'Memorial/Frisco → 0 boost');
// "Memorial Park" is a real Houston park, but with NO Houston signal in the text it stays false (documented):
// the ambiguous word alone is not enough — a Houston-area term must co-occur.
ok(houstonLocalSignal(S('Memorial Park trail reopens')) === false, 'Memorial Park trail (no signal) → stays false (documented)');
ok(neighbourhoodBoost(S('Memorial Park trail reopens')).boost === 0, 'Memorial Park trail → 0 boost');
// a genuine Houston Memorial story (Houston present) still counts:
ok(houstonLocalSignal(S('Memorial area flooding closes Houston roads')) === true, 'Memorial + Houston → still local');

// --- GUARDS: Bellaire other-state + Memorial proper-nouns/holiday/hospital ---
ok(neighbourhoodBoost(S('Bellaire, Michigan approves new budget')).boost === 0, 'Bellaire, Michigan → 0');
ok(houstonLocalSignal(S('Bellaire, Michigan approves new budget')) === false, 'Bellaire/Michigan → NOT local');
ok(neighbourhoodBoost(S('Bellaire, Ohio approves new budget')).boost === 0, 'Bellaire, Ohio → 0');
ok(neighbourhoodBoost(S('Memorial Day weekend travel hits record')).boost === 0, 'Memorial Day → 0 (holiday)');
ok(neighbourhoodBoost(S('Memorial Hermann opens new clinic', 'Houston hospital system')).boost === 0, 'Memorial Hermann → 0 (hospital, even with Houston)');

// --- a FOCUS hit outranks a SECONDARY hit in the same story ---
ok(neighbourhoodBoost(S('River Oaks and Galleria area traffic plan in Houston')).boost === 3, 'focus wins over secondary');

console.log(`\nHOUSTON-LOCAL — ${fail} failures, ${pass} passed`);
console.log(fail === 0 ? 'ALL PASS' : 'FAILURES ABOVE');
process.exit(fail ? 1 : 0);
