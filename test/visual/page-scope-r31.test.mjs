// R31 — the Sports report carried Energy's importance[] / alsoMovingRejected[] / headlineRejects[] /
// breakingRendered (cat bloom), and mergedEvents[] was identical on every page: window.__dbg kept the
// last writer's arrays. Writers now stamp their page (`__pageOf`); the report keeps only the current
// page's arrays and adds a `hero` block. MOCKED (pure + source checks).
import { scopeToPage, PAGE_KEYS } from '../../src/modules/debug/label-agree.js';
import { favTeamName } from '../../src/modules/sports/fav.js';
import { readFileSync } from 'node:fs';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
// navigate Energy → Sports: Energy wrote its arrays, then Sports wrote topHeadlines + heroInfo
const dbg = { __pageOf: {}, activePage: 'sports' };
for (const k of ['importance', 'importanceOmitted', 'mergedEvents', 'alsoMovingRejected', 'headlineRejects', 'breakingRendered', 'imagesRendered', 'rivalDelta', 'trendingRendered']) { dbg[k] = [{ title: 'Rubio / Chevron Delo / DCD / Evonik hydrogen …' }]; dbg.__pageOf[k] = 'bloom'; }
dbg.topHeadlines = { cat: 'sports', rows: [{ title: 'Bucks …' }] }; dbg.__pageOf.topHeadlines = 'sports';
dbg.heroInfo = { title: "Texans' 'embarrassing' performance in loss to Jaguars reinforces the idea...", myTeamsLabel: true, myTeamsTeam: 'Texans' }; dbg.__pageOf.heroInfo = 'sports';
const r = scopeToPage(dbg, 'sports');
ok(['importance', 'importanceOmitted', 'mergedEvents', 'alsoMovingRejected', 'headlineRejects', 'breakingRendered', 'imagesRendered', 'rivalDelta', 'trendingRendered'].every(k => r[k] === null), 'Sports report: no Energy importance / reject / merge / breaking rows');
ok(r.topHeadlines && r.topHeadlines.cat === 'sports' && r.heroInfo && r.heroInfo.myTeamsTeam === 'Texans', "Sports' own arrays kept");
ok(scopeToPage(dbg, 'bloom').importance !== null && scopeToPage(dbg, 'bloom').topHeadlines === null, 'the same stamps scope an Energy report the other way');
// hero.myTeamsLabel = what the Sports hero renders (lead._favTeam = favTeamName on the TITLE)
const teams = [{ team: 'Texans', sport: 'football', league: 'nfl', match: 'Houston Texans' }];
ok(!!favTeamName({ title: "Texans' 'embarrassing' performance in loss to Jaguars reinforces the idea..." }, teams), 'hero.myTeamsLabel true when the title names the followed team (nickname)');
ok(!favTeamName({ title: "Jaguars' Travis Hunter climbs NFL rankings with clutch INT", desc: 'Texans' }, teams), 'hero.myTeamsLabel false otherwise');
const ov = readFileSync(new URL('../../src/modules/debug/overlay.jsx', import.meta.url), 'utf8');
ok(/r\.reportPage = page/.test(ov) && /r\.hero = hi \?/.test(ov) && /for \(const k of PAGE_KEYS\)/.test(ov), 'report: reportPage + page scoping + hero block');
const sp = readFileSync(new URL('../../src/modules/sports/SportsPage.jsx', import.meta.url), 'utf8');
ok(/myTeamsLabel: !!lead\._favTeam, myTeamsTeam: lead\._favTeam \|\| null/.test(sp), 'Sports hero block reads the rendered badge (_favTeam)');
ok(PAGE_KEYS.length >= 10, `page keys: ${PAGE_KEYS.join(', ')}`);
console.log(fail ? `\n${fail} FAILED` : '\nALL PASS'); process.exit(fail ? 1 : 0);
