// T3 — "★ MY TEAMS" badge must mark only stories that match a followed TEAM, not a city/state name
// that happens to appear in another sport. CB bug: a horse-racing doping story ("Kentucky Derby …")
// wore the badge because UK Basketball/UK Football follow match:"Kentucky" and the old code used a
// plain substring .includes('kentucky'). This fixture FAILS on current main (favScore does not exist
// there, and the naive substring it used scores the Derby story) and passes after T3.
import { favScore } from '../../src/modules/sports/fav.js';

const NICHE = ['horse racing', 'thoroughbred', 'derby', 'kentucky derby', 'preakness', 'belmont', 'golf', 'pga tour', 'masters'];
const teams = [
  { team: 'UK Basketball', sport: 'basketball', match: 'Kentucky' },
  { team: 'UK Football', sport: 'football', match: 'Kentucky' },
  { team: 'Texans', sport: 'football', match: 'Houston Texans' },
];
const naive = item => { const t = ((item.title || '') + ' ' + (item.desc || '')).toLowerCase(); return teams.map(x => x.match.toLowerCase()).filter(m => t.includes(m)).length; };

const derby = { title: 'Kentucky Derby doping scandal rocks thoroughbred racing', desc: 'A trainer is suspended after a failed test at the track.' };
const hoops = { title: 'Kentucky upsets Duke in overtime thriller', desc: 'Wildcats basketball storms back late.' };
const texans = { title: 'Houston Texans clinch the AFC South with a road win', desc: 'Playoff berth secured.' };
const other = { title: 'Lakers beat Celtics in a Finals rematch', desc: 'NBA roundup.' };

let fail = 0;
const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };

// documents the main-path bug: the naive substring scores the Derby story
ok(naive(derby) >= 1, '[documents main bug] naive substring badges the Kentucky Derby racing story');
// the fix
ok(favScore(derby, teams, { nicheKws: NICHE }) === 0, 'ACCEPTANCE: Kentucky Derby racing story gets NO MY-TEAMS badge');
ok(favScore(hoops, teams, { nicheKws: NICHE }) >= 1, 'a real Kentucky basketball story still badges');
ok(favScore(texans, teams, { nicheKws: NICHE }) >= 1, 'a real Houston Texans story still badges');
ok(favScore(other, teams, { nicheKws: NICHE }) === 0, 'an unrelated NBA story is not badged');
// whole-word: a golf story must not badge a stick-and-ball team either
ok(favScore({ title: 'Masters golf: Tiger Woods misses the cut', desc: '' }, teams, { nicheKws: NICHE }) === 0, 'a golf story gets no MY-TEAMS badge for a non-golf team');

console.log(`\nSPORTS-BADGE-T3 — ${fail} failures, ${6 - fail} passed`);
console.log(fail ? 'SOME FAILED' : 'ALL PASS');
process.exit(fail ? 1 : 0);
