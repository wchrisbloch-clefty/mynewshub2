// ADD-7.9: non-US culture downrank. Real titles: the Huw Edwards / BBC documentary saga (a UK-only
// media story that was leading US Pop Culture feeds) must be downranked, while US culture stories and
// hard non-culture news are untouched. Soft downrank only — score, never tier, never removal.
import { nonUsCultureDownrank, scoreStory } from '../../src/modules/ranking/score.js';

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };

// --- the real offender: UK-only BBC/Guardian culture stories ---
ok(nonUsCultureDownrank({ cat: 'popculture', source: 'BBC News', title: 'Huw Edwards: BBC presenter case prompts new documentary', desc: 'The former BBC anchor…' }) > 0, 'Huw Edwards / BBC on Pop Culture → downranked');
ok(nonUsCultureDownrank({ cat: 'popculture', source: 'The Guardian US', title: 'Strictly Come Dancing final draws record UK audience', desc: 'BBC One…' }) > 0, 'Strictly (BBC, UK) → downranked');
ok(nonUsCultureDownrank({ cat: 'comedy', source: 'The Independent', title: 'EastEnders star on life after the soap', desc: 'London…' }) > 0, 'EastEnders/UK soap → downranked');

// --- must NOT downrank US culture, even from a UK outlet (Guardian US covers US too) ---
ok(nonUsCultureDownrank({ cat: 'popculture', source: 'The Guardian US', title: 'Beyoncé announces Hollywood film and Grammys performance', desc: 'Los Angeles…' }) === 0, 'US culture on Guardian US → NOT downranked (US cue)');
ok(nonUsCultureDownrank({ cat: 'popculture', source: 'BBC News', title: 'Taylor Swift adds New York dates to US tour', desc: 'American pop star…' }) === 0, 'US celeb story → NOT downranked');

// --- must NOT touch non-culture categories or US outlets ---
ok(nonUsCultureDownrank({ cat: 'general', source: 'BBC News', title: 'UK and US agree new trade terms', desc: 'London and Washington…' }) === 0, 'hard news (general) → not a culture downrank');
ok(nonUsCultureDownrank({ cat: 'popculture', source: 'Variety', title: 'Hollywood studio greenlights sequel', desc: '' }) === 0, 'US outlet culture → not downranked');
ok(nonUsCultureDownrank({ cat: 'popculture', source: 'BBC News', title: 'Celebrity chef opens new restaurant', desc: 'No place named.' }) === 0, 'UK outlet but no non-US signal → not downranked (needs positive cue)');

// --- it must LOWER the score but never zero it out / change identity ---
const item = { cat: 'popculture', source: 'BBC News', title: 'Huw Edwards documentary airs on BBC', desc: 'UK media…', pubDate: new Date().toISOString() };
const base = scoreStory(item, { cat: 'popculture', now: Date.now(), downrank: 0 });
const dr = scoreStory(item, { cat: 'popculture', now: Date.now(), downrank: nonUsCultureDownrank(item) });
ok(dr < base, 'downrank lowers the score');
ok(dr >= 0, 'score never goes negative (soft, not removal)');

console.log(`\nNONUS-CULTURE — ${fail} failures, ${pass} passed`);
console.log(fail === 0 ? 'ALL PASS' : 'FAILURES ABOVE');
process.exit(fail ? 1 : 0);
