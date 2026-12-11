// W3 (AV): Sports rail selection over the data the app already has (ESPN scoreboard store + feed).
// ESPN shapes are MOCKED here; the live check is NEEDS-DEVICE.
import { myTeamsSnapshot, scheduleRows, movesInjuries, MOVES_RE } from '../../src/modules/sports/rail-select.js';

let fail = 0; const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };
const now = Date.now(); const iso = h => new Date(now + h * 3600e3).toISOString();

const scores = {
  nba: [
    { id: '1', state: 'post', date: iso(-2), homeName: 'Rockets', homeAbbr: 'HOU', homeScore: '112', homeLogo: 'hou.png', homeRecord: '14-6', awayName: 'Spurs', awayAbbr: 'SA', awayScore: '104', awayRecord: '9-11' },
    { id: '2', state: 'pre', date: iso(26), homeName: 'Mavericks', homeAbbr: 'DAL', awayName: 'Rockets', awayAbbr: 'HOU', broadcast: 'ESPN' },
    { id: '3', state: 'in', date: iso(0), homeName: 'Celtics', homeAbbr: 'BOS', homeScore: '55', awayName: 'Heat', awayAbbr: 'MIA', awayScore: '50' },
  ],
  mlb: [{ id: '4', state: 'post', date: iso(-40), homeName: 'Astros', homeAbbr: 'HOU', homeScore: '3', awayName: 'Rangers', awayAbbr: 'TEX', awayScore: '5', homeRecord: '88-74' }],
};
const teams = [{ match: 'Rockets', name: 'Rockets', league: 'nba' }, { match: 'Astros', name: 'Astros', league: 'mlb' }, { match: 'Braves', name: 'Braves', league: 'mlb' }];

// — My Teams snapshot —
const snap = myTeamsSnapshot(teams, scores, now);
const rockets = snap.find(s => s.name === 'Rockets');
ok(rockets && rockets.next && rockets.next.oppAbbr === 'DAL', 'Rockets snapshot shows the next game (@ DAL)');
ok(rockets && rockets.record === '14-6', 'Rockets snapshot carries the record from the game (14-6)');
ok(rockets && rockets.logo === 'hou.png', 'Rockets snapshot carries a logo');
const braves = snap.find(s => s.name === 'Braves');
ok(braves && braves.state === 'offseason', 'a team with no games reads "Offseason"');
const astros = snap.find(s => s.name === 'Astros');
ok(astros && astros.last && astros.last.result === 'L' && astros.last.score === '5-3', 'Astros snapshot shows the last result (L 5-3)');

// — Scores & schedule —
const sched = scheduleRows(scores, teams, now, { max: 8 });
ok(sched[0] && sched[0].state === 'in', 'live games sort first in the schedule');
ok(sched.some(g => g.state === 'pre') && sched.some(g => g.state === 'post'), 'schedule includes upcoming and recent finals');
ok(!sched.some(g => g.state === 'post' && new Date(g.date).getTime() < now - 3 * 3600e3), 'finals older than 3h are excluded (the 40h-old MLB final drops)');

// — Moves & injuries —
ok(MOVES_RE.test('Texans place star WR on injured reserve'), 'injury lexicon detects "injured reserve"');
ok(MOVES_RE.test('Rockets sign a veteran guard'), 'transaction lexicon detects "sign"');
const feed = [
  { title: 'Texans place star WR on injured reserve', pubDate: iso(-1) },
  { title: 'Rockets sign a veteran guard', pubDate: iso(-2) },
  { title: 'A calm preview of the weekend slate', pubDate: iso(-1) },
  { title: 'Wake Forest fires its head coach', pubDate: iso(-3) },
];
const moves = movesInjuries(feed, teams, now, { max: 5 });
ok(moves.length === 3, `only transaction/injury items are kept (${moves.length} of 4)`);
ok(moves.some(a => /injured reserve/.test(a.title)) && !moves.some(a => /calm preview/.test(a.title)), 'the non-transaction preview is excluded');
ok(/Texans|Rockets/.test(moves[0].title), 'a followed-team move sorts first');

console.log(`\nSPORTS-RAIL-W3 — ${fail ? fail + ' FAIL' : 'ALL PASS'}`);
process.exit(fail ? 1 : 0);
