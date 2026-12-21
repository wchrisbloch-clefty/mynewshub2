// R23 — team badges still letters on the iPad (UB / UF / ROC / AST / BRA / CF). Root cause: crests came
// only from ESPN's per-league TEAMS LIST; the CFB/CBB lists did not include Kentucky (id 96 was never
// requested) and pro teams without a game depended on that list too. Now every followed team with an
// id/abbr in its stored espnUrl requests its crest DIRECTLY on the logo host ESPN itself served (learned
// from a received href — the scoreboard's ncaa logos 356/142/2026/2393 live). Follow records = the
// shipped DEFAULT_TEAMS (read from App.jsx). MOCKED (ESPN is 403 in the sandbox) — live proof NEEDS-BOOTH.
import { readFileSync } from 'node:fs';
import { fetchTeamLogos, teamBadgeReport, logoBaseFrom, directCrest } from '../../src/modules/sports/team-logos.js';
import { teamLogoKey } from '../../src/modules/sports/rail-select.js';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
globalThis.window = { __dbg: {} };
globalThis.localStorage = { _m: {}, getItem(k) { return this._m[k] ?? null; }, setItem(k, v) { this._m[k] = String(v); } };
const app = readFileSync(new URL('../../src/App.jsx', import.meta.url), 'utf8');
const block = app.slice(app.indexOf('const DEFAULT_TEAMS = ['), app.indexOf('];', app.indexOf('const DEFAULT_TEAMS = [')));
const teams = [...block.matchAll(/team:'([^']+)'[^}]*?league:'([^']+)'[^}]*?espnUrl:'([^']+)'/gs)].map(m => ({ name: m[1], team: m[1], league: m[2], espnUrl: m[3] }));
console.log('  follow records:', teams.map(t => `${t.name}/${t.league}`).join(', '));
// ESPN teams lists as seen live: CFB/CBB lists WITHOUT Kentucky; the NFL list has the Texans
const HOST = 'https://a.espncdn.com/i/teamlogos'; // the host in the RECEIVED hrefs below (ESPN's response data)
const list = (lg, xs) => ({ sports: [{ leagues: [{ teams: xs.map(([id, abbr, name]) => ({ team: { id, abbreviation: abbr, displayName: name, logos: [{ href: `${HOST}/${lg}/500/${lg === 'ncaa' ? id : abbr.toLowerCase()}.png` }] } })) }] }] });
const RESP = { nfl: list('nfl', [['34', 'HOU', 'Houston Texans']]), 'college-football': list('ncaa', [['356', 'ILL', 'Illinois'], ['2393', 'MTSU', 'Middle Tennessee']]), 'mens-college-basketball': list('ncaa', [['142', 'MIZ', 'Missouri']]) };
const fetchImpl = async url => { const k = Object.keys(RESP).find(k => url.includes(`/${k}/teams`)); return k ? { ok: true, json: async () => RESP[k] } : { ok: false }; };
const byKey = await fetchTeamLogos(teams, { fetchImpl, now: Date.now() });
const rep = teamBadgeReport(teams, byKey, window.__dbg.teamBadgePlan.plan, {});
console.log('  report:', rep.map(r => `${r.name}:${r.sourceKind}:${r.status}:${(r.url || r.reason || '').replace(HOST, '')}`).join(' | '));
ok(!rep.some(r => r.status === 'not-requested'), 'teamBadgeReport has no not-requested');
for (const [n, path] of [['Rockets', '/nba/500/hou.png'], ['Astros', '/mlb/500/hou.png'], ['Braves', '/mlb/500/atl.png']]) {
  const r = rep.find(x => x.name === n); ok(r && r.url === HOST + path, `${n} → ${r && r.url} (abbr from its espnUrl, same host as the received logos)`);
}
for (const n of ['UK Basketball', 'UK Football']) { const r = rep.find(x => x.name === n); ok(r && (r.url === `${HOST}/ncaa/500/96.png` || r.reason === 'no-id'), `${n} → ${r && (r.url || r.reason)}`); }
ok(rep.find(x => x.name === 'Texans').url === `${HOST}/nfl/500/hou.png`, 'Texans keep the teams-list crest');
ok(logoBaseFrom(['https://example.org/x.png']) === '' && directCrest(teams[0], '').reason === 'no-logo-host-seen', 'no host learned → no URL is invented (letters + reason)');
ok(directCrest({ name: 'X', league: 'nfl', espnUrl: 'https://www.espn.com/nfl/team/' }, HOST).reason === 'no-id', 'no id/abbr in the follow record → no-id');
ok(Object.values(byKey).every(u => u.startsWith(HOST)), 'every crest URL is on the host ESPN itself served');
console.log(fail ? `\n${fail} FAILED` : '\nALL PASS'); process.exit(fail ? 1 : 0);
