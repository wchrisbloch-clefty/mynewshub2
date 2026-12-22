// R37 — verified team-subject matching + hero rule. Live Sports hero: "Dawson has 19 in Morehead State's
// 119-56 victory over Kentucky Christian" (1 outlet) with MY TEAMS · UK Basketball, while the 4-family
// "Men's CBB AP Top 25: Kentucky Enters Poll And Makes Rankings History" was available. Follow records =
// the shipped DEFAULT_TEAMS (read from App.jsx). MOCKED.
import { readFileSync } from 'node:fs';
import { teamMatchEvidence } from '../../src/modules/sports/team-match.js';
import { favTeamName } from '../../src/modules/sports/fav.js';
import { pickHero } from '../../src/modules/importance/index.js';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const app = readFileSync(new URL('../../src/App.jsx', import.meta.url), 'utf8');
const block = app.slice(app.indexOf('const DEFAULT_TEAMS = ['), app.indexOf('];', app.indexOf('const DEFAULT_TEAMS = [')));
const teams = [...block.matchAll(/team:'([^']+)',\s*sport:'([^']+)',\s*league:'([^']+)',\s*match:'([^']+)'/g)].map(m => ({ team: m[1], name: m[1], sport: m[2], league: m[3], match: m[4] }));
const any = t => teams.map(tm => teamMatchEvidence(t, tm)).find(Boolean) || null;
const NOT = ["Dawson has 19 in Morehead State's 119-56 victory over Kentucky Christian", 'Kentucky State falls to Lincoln in overtime', 'Kentucky Wesleyan coach resigns', 'Eastern Kentucky stuns Belmont', 'Western Kentucky signs QB transfer', 'Northern Kentucky wins Horizon opener', 'Southern Kentucky Classic tips off', 'Morehead State routs Tennessee Tech', 'Houston Christian upsets Lamar', 'Houston Baptist hires new AD', 'Houston Community College opens sports complex', 'Houston Cougars climb to No. 3 in AP poll', 'University of Houston breaks ground on arena'];
for (const t of NOT) { const e = any(t); ok(!e, `no match: "${t.slice(0, 50)}"${e ? ' (matched ' + e.alias + ')' : ''}`); }
const MUST = [['Kentucky Wildcats roll past Georgia', 'UK'], ['Kentucky beats North Carolina in Las Vegas', 'UK'], ["Men's CBB AP Top 25: Kentucky Enters Poll And Makes Rankings History", 'UK'], ["Texans' 'embarrassing' performance in loss to Jaguars", 'Texans'], ['Houston Texans clinch AFC South', 'Texans'], ['Rockets top Mavericks behind Sengun', 'Rockets'], ['Astros sign veteran reliever', 'Astros'], ['Braves add lefty at the deadline', 'Braves'], ['Atlanta Braves extend manager', 'Braves'], ['Clemson lands five-star QB', 'Clemson']];
for (const [t, who] of MUST) { const name = favTeamName({ title: t }, teams); ok(!!name && name.toLowerCase().includes(who === 'UK' ? 'uk' : who.toLowerCase()), `badge: "${t.slice(0, 44)}" → ${name}`); }
const kc = { title: NOT[0], desc: 'college basketball', source: 'ESPN CBB' };
ok(favTeamName(kc, teams) === null, 'Kentucky Christian: no MY TEAMS badge');
// hero rule: the verified 4-family AP Top 25 story beats the 1-outlet Kentucky Christian game story
const now = Date.now(); const ago = m => new Date(now - m * 60e3).toISOString();
const ap = "Men's CBB AP Top 25: Kentucky Enters Poll And Makes Rankings History";
const items = [
  { title: NOT[0], source: 'ESPN CBB', cat: 'sports', pubDate: ago(20), link: 'kc', img: 'https://img/1.jpg' },
  ...['ESPN', 'CBS Sports', 'Yahoo Sports', 'The Athletic'].map((s, i) => ({ title: ap, source: s, cat: 'sports', pubDate: ago(60 + i), link: 'ap' + i })),
];
const h = pickHero(items, { now, cat: 'sports', followedTeams: teams }, { storyKey: a => a.title.toLowerCase().slice(0, 60), usableImage: u => !!u, now });
ok(h && h.hero && h.hero.title === ap, `hero = the AP Top 25 story (${h && h.hero && h.hero.title.slice(0, 40)})`);
const e = teamMatchEvidence(ap, teams.find(t => t.team === 'UK Basketball'));
ok(e && e.verified && e.alias === 'kentucky' && Array.isArray(e.span), `hero.matchEvidence = ${JSON.stringify(e)}`);
const sp = readFileSync(new URL('../../src/modules/sports/SportsPage.jsx', import.meta.url), 'utf8');
ok(/heroEvidence = a => \{ for \(const tm of \(teams[^\n]*teamMatchEvidence/.test(sp) && /matchEvidence: heroEvidence\(lead\)/.test(sp), 'Sports report hero block carries matchEvidence');
console.log(fail ? `\n${fail} FAILED` : '\nALL PASS'); process.exit(fail ? 1 : 0);
