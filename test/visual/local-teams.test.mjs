// AI4.3 — Local teams panel: per-team latest headlines from the loaded feed; defaults + follows.
import { localTeamHeadlines, localTeamList, DEFAULT_LOCAL_TEAMS } from '../../src/modules/local-teams/select.js';

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL:', m); } };
const now = Date.parse('2026-12-08T12:00:00Z');
const ago = (min) => new Date(now - min * 60000).toISOString();

const items = [
  { title: 'Rockets beat the Lakers in overtime thriller', link: 'r1', pubDate: ago(20) },
  { title: 'Rockets sign veteran guard ahead of the playoffs', link: 'r2', pubDate: ago(90) },
  { title: 'Rockets injury update: starter out two weeks', link: 'r3', pubDate: ago(300) }, // 3rd → trimmed to 2
  { title: 'Texans clinch the AFC South with a road win', link: 't1', pubDate: ago(45) },
  { title: 'Astros land a top free-agent starter', link: 'a1', pubDate: ago(10) },
  { title: 'Stock market rockets higher on Fed news', link: 'x1', pubDate: ago(5) }, // lowercase verb — must NOT match the Rockets (case-sensitive proper-noun match)
  { title: 'Mavericks edge the Nuggets', link: 'm1', pubDate: ago(5) },
];

// defaults
ok(DEFAULT_LOCAL_TEAMS.length === 4, 'four default teams (Rockets/Texans/Astros/Stars)');
const r = localTeamHeadlines(items, DEFAULT_LOCAL_TEAMS, { now, max: 2 });
const rockets = r.find((t) => t.team === 'Rockets');
ok(rockets && rockets.headlines.length === 2, 'Rockets trimmed to 2 latest headlines');
ok(rockets.headlines[0].url === 'r1' && rockets.headlines[1].url === 'r2', 'Rockets headlines freshest-first (verb "rockets" excluded by case-sensitive match)');
ok(r.find((t) => t.team === 'Texans') && r.find((t) => t.team === 'Astros'), 'Texans + Astros present');
ok(!r.find((t) => t.team === 'Stars'), 'Stars absent (no Stars headline in the feed)');
// the "Stock market rockets higher" headline DID match "rockets" (verb) — acceptable whole-word hit,
// but it must not crowd out real team news beyond max; assert Rockets still shows its real games first.
ok(rockets.headlines.every((h) => /Rockets/.test(h.title)), 'Rockets panel shows Rockets-named headlines (freshest real ones first)');

// followed teams merge (KY team only when followed)
const list = localTeamList([{ team: 'Louisville Cardinals', league: 'ncaaf' }, { team: 'Rockets', league: 'nba' }]);
ok(list.length === 5, 'defaults + 1 new followed team (Rockets dedUP, Louisville added)');
ok(list.some((t) => /Louisville/.test(t.team)), 'followed Louisville team included');
ok(localTeamList([]).length === 4, 'no follows → just the 4 defaults (no KY)');

// empty feed → no panel data
ok(localTeamHeadlines([], DEFAULT_LOCAL_TEAMS, { now }).length === 0, 'empty feed → no teams listed');

console.log(`\nLOCAL-TEAMS — ${fail} failures, ${pass} passed`);
console.log(fail ? 'FAIL' : 'ALL PASS');
process.exit(fail ? 1 : 0);
