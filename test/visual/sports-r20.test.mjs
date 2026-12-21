// R20 — Sports. (a) Moves & Injuries showed "Magic's Goga Bitadze out for season with ruptured pectoral
// tendon" and "Magic's Bitadze out for season" as two rows. (b) "MY TEAMS · Texans" sat on "Jaguars'
// Travis Hunter climbs NFL rankings with clutch INT" (Texans only in the summary). Live titles.
import { movesInjuries } from '../../src/modules/sports/rail-select.js';
import { favTeamName } from '../../src/modules/sports/fav.js';
import { readFileSync } from 'node:fs';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const now = Date.now(); const ago = m => new Date(now - m * 60e3).toISOString();
const items = [
  { title: "Magic's Goga Bitadze out for season with ruptured pectoral tendon", source: 'ESPN', pubDate: ago(30), link: 'a', cat: 'sports' },
  { title: "Magic's Bitadze out for season", source: 'Yahoo Sports', pubDate: ago(20), link: 'b', cat: 'sports' },
  { title: 'Rockets sign guard to 10-day contract', source: 'Houston Chronicle', pubDate: ago(40), link: 'c', cat: 'sports' },
];
const mv = movesInjuries(items, [{ name: 'Houston Rockets', match: 'rockets' }], now, { max: 5 });
console.log('  moves:', mv.map(a => a.title).join(' | '));
ok(mv.filter(a => /Bitadze/.test(a.title)).length === 1, 'Bitadze injury is ONE row');
ok(mv.some(a => /Rockets sign/.test(a.title)), 'other moves unaffected');
const teams = [{ name: 'Houston Texans', match: 'texans', sport: 'football' }];
const hunter = { title: "Jaguars' Travis Hunter climbs NFL rankings with clutch INT", desc: 'Hunter picked off the Texans in the fourth quarter.' };
ok(favTeamName(hunter, teams) === null, 'no MY TEAMS badge when the team is only in the summary');
ok(favTeamName({ title: 'Texans clinch AFC South with win over Jaguars', desc: '' }, teams) === 'Houston Texans', 'team in the title still badges');
const sp = readFileSync(new URL('../../src/modules/sports/SportsPage.jsx', import.meta.url), 'utf8');
ok(/const teamLabel = a => \{ const hay = `\$\{a\.title \|\| ''\}`;/.test(sp), 'For Me team label reads the title only');
console.log(fail ? `\n${fail} FAILED` : '\nALL PASS'); process.exit(fail ? 1 : 0);
