// R78 — people first, clutter out (node; invented people, plus the shipped name list for the live shape).
import { splitNeeds, samePerson, isPersonVoice } from './people.js';
import { SEED_VOICES } from '../voices/seeds.js';
import { AETHER_PEOPLE } from '../voices/aether-import.js';
import { makeVoice } from '../voices/model.js';
let fail = 0; const ok = (c, m) => { if (!c) fail++; console.log((c ? 'PASS ' : 'FAIL ') + m); };
const V = (name, type = 'person') => ({ name, type });
for (const [a, b] of [['Chris Voss', 'Christopher Voss'], ['Tim Alder', 'Timothy Alder'], ['Bob Quill', 'Robert Quill'], ['Mike A. Stone', 'Michael Stone'], ['Dr. Ana Peña', 'Ana Pena'], ['Will Marsh', 'Bill Marsh']]) ok(samePerson(a, b) && samePerson(b, a), `${a} = ${b}`);
for (const [a, b] of [['Carl Moss', 'Carla Moss'], ['Dan Reed', 'Dana Reed'], ['Chris Lane', 'Christina Lane'], ['Chris Voss', 'Christopher Vance'], ['Ada Example', 'Ben Example'], ['Voss', 'Chris Voss']]) ok(!samePerson(a, b), `${a} ≠ ${b}`);
const s = splitNeeds([V('Example Energy', 'org'), V('Ada Placeholder'), V('Chris Sample'), V('nfl', 'org'), V('clemsonfootball'), V('Gridline Magazine'), V('Watcher Guru', 'org'), V('Ada Placeholder', 'org')], [V('Christopher Sample')]);
ok(s.people.map(v => v.name).join() === 'Watcher Guru,Ada Placeholder', `people: ${s.people.map(v => v.name)}`); ok(!s.orgs.some(v => /Ada/.test(v.name)), 'a person is not repeated among the sources');
ok(['Example Energy', 'nfl', 'clemsonfootball', 'Gridline Magazine'].every(n => s.orgs.some(v => v.name === n)), `sources: ${s.orgs.map(v => v.name)}`);
// the live shape: the shipped list, with the 23 confirmed people
const live = splitNeeds([...SEED_VOICES.map(makeVoice), ...['nfl', 'mlb', 'nba', 'EENewsUpdates', 'CNN', 'Bloomberg'].map(name => makeVoice({ name, type: 'org' }))], AETHER_PEOPLE);
ok(live.people[0].name === 'Watcher Guru' && live.people.length <= 30 && !live.people.some(v => /Voss|Willink|MrBallen/.test(v.name)), `live list: ${live.people.length} people, ${live.orgs.length} sources, no confirmed voice repeated`);
ok(['Reuters', 'Axios', 'ESPN', 'NIH', 'CDC', 'Federal Reserve', 'nfl', 'CNN'].every(n => live.orgs.some(v => v.name === n)) && live.people.every(isPersonVoice) && ['Ian Bremmer', 'Sam Altman', 'Adam Schefter'].every(n => live.people.some(v => v.name === n)), 'outlets and tags are sources; Bremmer, Altman, Schefter are people');
console.log(fail ? `\nFAIL (${fail})` : '\nPEOPLE R78: ALL PASS'); process.exit(fail ? 1 : 0);
