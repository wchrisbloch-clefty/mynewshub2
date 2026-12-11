// V1c (AU): the "★ MY TEAMS · <team>" badge names the matched team and NEVER appears on a story that
// doesn't genuinely name a followed team — same whole-word + niche-sport guards as favScore. Proves
// the Thoroughbred/Kentucky-Derby negative (a cbb/cfb follow must not badge a racing story).
import { favTeamName, favScore } from '../../src/modules/sports/fav.js';

let fail = 0; const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };

const teams = [{ match: 'Kentucky', name: 'Kentucky', sport: 'cbb' }, { match: 'Clemson', name: 'Clemson', sport: 'cfb' }];
const niche = ['horse racing', 'thoroughbred', 'derby', 'stakes', 'jockey', 'kentucky derby', 'breeders cup'];

// positive — a real UK basketball story names Kentucky → badge "Kentucky"
ok(favTeamName({ title: 'Kentucky routs Duke 90-70 behind freshman star', desc: '' }, teams, { nicheKws: niche }) === 'Kentucky', 'positive: Kentucky cbb story → "Kentucky"');
ok(favScore({ title: 'Kentucky routs Duke 90-70', desc: '' }, teams, { nicheKws: niche }) === 1, 'positive: favScore = 1');

// negative — the exact T3 bug: a Kentucky DERBY (racing) story must NOT badge UK Basketball
ok(favTeamName({ title: 'Kentucky Derby winner tests positive for a banned substance', desc: 'thoroughbred racing stewards open a probe' }, teams, { nicheKws: niche }) === null, 'negative: Kentucky Derby racing story → NO badge (cbb team guarded)');
ok(favScore({ title: 'Kentucky Derby winner tests positive for a banned substance', desc: 'thoroughbred racing' }, teams, { nicheKws: niche }) === 0, 'negative: favScore = 0 on the racing story');

// negative — a story that names no followed team
ok(favTeamName({ title: 'NFL announces new overtime rules for the playoffs', desc: '' }, teams, { nicheKws: niche }) === null, 'negative: no team named → null');

// a followed RACING team WOULD badge a racing story (guard is sport-aware, not a blanket drop)
const racingTeams = [{ match: 'Secretariat', name: 'Secretariat', sport: 'racing' }];
ok(favTeamName({ title: 'Secretariat record stands at the Belmont Stakes', desc: 'thoroughbred' }, racingTeams, { nicheKws: niche }) === 'Secretariat', 'racing follow badges a racing story');

console.log(`\nFAV-TEAMNAME-V1C — ${fail ? fail + ' FAIL' : 'ALL PASS'}`);
process.exit(fail ? 1 : 0);
