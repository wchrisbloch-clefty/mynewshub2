// R25 — the Sports hero "Texans' 'embarrassing' performance in loss to Jaguars reinforces the idea..."
// (verbatim, truncated in the report) lost its MY TEAMS badge after R20: the follow record's `match` is
// the full "Houston Texans", which the headline doesn't contain. Both directions, with the SHIPPED
// DEFAULT_TEAMS Texans record. MOCKED.
import { favTeamName } from '../../src/modules/sports/fav.js';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const teams = [{ team: 'Texans', sport: 'football', league: 'nfl', match: 'Houston Texans' }, { team: 'UK Basketball', sport: 'basketball', league: 'mens-college-basketball', match: 'Kentucky' }];
const hero = { title: "Texans' 'embarrassing' performance in loss to Jaguars reinforces the idea...", desc: '' };
ok(favTeamName(hero, teams) === 'Texans', `team in the title → badge (${favTeamName(hero, teams)})`);
const hunter = { title: "Jaguars' Travis Hunter climbs NFL rankings with clutch INT", desc: 'Hunter picked off the Houston Texans late.' };
ok(favTeamName(hunter, teams) === null, 'team only in the summary → no badge');
ok(favTeamName({ title: 'Houston Texans clinch AFC South' }, teams) === 'Texans', 'full team name in the title → badge');
ok(favTeamName({ title: 'Kentucky Derby contender scratched' }, teams) === null, 'ambiguous place word keeps its guard (no Kentucky Derby badge)');
console.log(fail ? `\n${fail} FAILED` : '\nALL PASS'); process.exit(fail ? 1 : 0);
