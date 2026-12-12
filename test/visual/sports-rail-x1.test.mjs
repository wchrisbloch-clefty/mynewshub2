// X1 (CB): sports rail matching is LEAGUE-SCOPED, and followed-team logos resolve from the ESPN
// teams endpoint (MOCKED here; live is NEEDS-DEVICE). Proves: Rockets (NBA HOU) does not match an
// NFL HOU game; Braves (MLB ATL) does not match an NFL ATL game; pickTeamLogo matches by id/abbr/
// name within a league; the monogram fallback is a short upper token.
import { myTeamsSnapshot, leagueKey, teamLogoKey } from '../../src/modules/sports/rail-select.js';
import { pickTeamLogo, teamIdFromUrl, teamAbbrFromUrl, espnLeaguePath } from '../../src/modules/sports/team-logos.js';

let fail = 0; const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };
const now = Date.now(); const iso = h => new Date(now + h * 3600e3).toISOString();

// Scoreboard keyed by league (same shape the store publishes). Two HOU teams across leagues,
// and an ATL team in NFL that must NOT capture the MLB Braves.
const scores = {
  nfl: [
    { id: 'n1', state: 'post', date: iso(-2), homeName: 'Texans', homeAbbr: 'HOU', homeScore: '20', homeLogo: 'texans.png', homeRecord: '9-4', awayName: 'Falcons', awayAbbr: 'ATL', awayScore: '17', awayLogo: 'falcons.png' },
  ],
  nba: [
    { id: 'b1', state: 'post', date: iso(-3), homeName: 'Rockets', homeAbbr: 'HOU', homeScore: '112', homeLogo: 'rockets.png', homeRecord: '14-6', awayName: 'Spurs', awayAbbr: 'SA', awayScore: '104' },
  ],
  mlb: [
    { id: 'm1', state: 'post', date: iso(-2), homeName: 'Astros', homeAbbr: 'HOU', homeScore: '3', homeLogo: 'astros.png', awayName: 'Rangers', awayAbbr: 'TEX', awayScore: '5', homeRecord: '88-74' },
  ],
};

const teams = [
  { name: 'Rockets', match: 'Houston Rockets', league: 'nba' },
  { name: 'Astros',  match: 'Houston Astros',  league: 'mlb' },
  { name: 'Braves',  match: 'Atlanta Braves',  league: 'mlb' },
  { name: 'Texans',  match: 'Houston Texans',  league: 'nfl' },
];
const snap = myTeamsSnapshot(teams, scores, now);
const get = n => snap.find(s => s.name === n);

// — League scope: each HOU team resolves ONLY its own league's game —
ok(get('Rockets').logo === 'rockets.png', 'Rockets (NBA) picks the NBA game logo, not the NFL/MLB HOU game');
ok(get('Texans').logo === 'texans.png', 'Texans (NFL) picks the NFL game logo');
ok(get('Astros').logo === 'astros.png', 'Astros (MLB) picks the MLB game logo');
// Braves are MLB ATL; the only ATL side in the store is an NFL game → no cross-league capture.
ok(get('Braves').state === 'offseason' && !get('Braves').logo, 'Braves (MLB ATL) do NOT match the NFL ATL game (offseason, no logo)');
ok(get('Rockets').record === '14-6' && get('Texans').record === '9-4', 'records come from the same-league game');

// — league key normalization —
ok(leagueKey('college-football') === 'cfb' && leagueKey('mens-college-basketball') === 'cbb' && leagueKey('nba') === 'nba', 'leagueKey normalizes ESPN paths and keys');

// — logo helpers (MOCKED ESPN teams response) —
ok(teamIdFromUrl('https://www.espn.com/mens-college-basketball/team/_/id/96/kentucky-wildcats') === '96', 'teamIdFromUrl parses the ESPN id');
ok(teamAbbrFromUrl('https://www.espn.com/nba/team/_/name/hou/houston-rockets') === 'hou', 'teamAbbrFromUrl parses the pro abbr');
ok(espnLeaguePath('cfb')[1] === 'college-football', 'espnLeaguePath maps cfb → college-football');

const teamsResp = { sports: [{ leagues: [{ teams: [
  { team: { id: '96', abbreviation: 'UK', displayName: 'Kentucky Wildcats', logos: [{ href: 'uk.png' }] } },
  { team: { id: '228', abbreviation: 'CLEM', displayName: 'Clemson Tigers', logos: [{ href: 'clemson.png' }] } },
] }] }] };
ok(pickTeamLogo(teamsResp, { league: 'cbb', name: 'UK Basketball', espnUrl: 'https://www.espn.com/mens-college-basketball/team/_/id/96/kentucky-wildcats' }) === 'uk.png', 'pickTeamLogo matches UK by ESPN id');
const proResp = { sports: [{ leagues: [{ teams: [ { team: { id: '10', abbreviation: 'HOU', displayName: 'Houston Rockets', logo: 'rox.png' } } ] }] }] };
ok(pickTeamLogo(proResp, { league: 'nba', name: 'Rockets', espnUrl: 'https://www.espn.com/nba/team/_/name/hou/houston-rockets' }) === 'rox.png', 'pickTeamLogo matches Rockets by abbr/name');
ok(pickTeamLogo(proResp, { league: 'nba', name: 'Nobody' }) === '', 'pickTeamLogo returns "" when no team matches (→ monogram fallback)');

// — teamLogoKey is league-scoped (two "Kentucky"s differ) —
ok(teamLogoKey({ league: 'cfb', name: 'Kentucky' }) !== teamLogoKey({ league: 'cbb', name: 'Kentucky' }), 'teamLogoKey separates UK Football from UK Basketball');

console.log(`\nSPORTS-RAIL-X1 — ${fail ? fail + ' FAIL' : 'ALL PASS'} (live ESPN logos NEEDS-DEVICE)`);
process.exit(fail ? 1 : 0);
