// AV.2 A2 — TOP HEADLINES selection (pure). Dec 12 Home fixture: Serbia / Gaza / Trump–Zelenskyy
// appear once each; Army-Navy coin toss, the 1–2-outlet Dickert / Mestemaker sports items, the
// "Boys Soccer" game thread, "Strictly" and "Charlie Sheen" do not; Brian Kelly only at ≥8 core ≤2h;
// a followed-team breaking story DOES appear with ★ My Team; Serbia carries the red dot; a Pop
// Culture fixture keeps celebrity rows; Sports lane keeps sports, drops betting; hero/secondary
// keys and their cluster siblings are excluded; ≤8 rows; >3h drops unless ≥6 core.
import { selectTopHeadlines } from '../../src/modules/top-headlines/select.js';
import { rankOf } from '../../src/modules/ranking/rank.js';

let fail = 0; const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };
const now = Date.now(); const iso = m => new Date(now - m * 60e3).toISOString();
const CORE = ['Reuters', 'AP News', 'BBC News', 'The New York Times', 'The Guardian US', 'CBS News', 'NBC News', 'ABC News', 'Bloomberg', 'NPR', 'CNN'];
const isCore = s => CORE.includes(s) || rankOf(s) === 'core';
const keyOf = a => ((a.title || '').slice(0, 60).toLowerCase().replace(/\s+/g, ''));
let n = 0;
const item = (title, source, minAgo, cat = 'general') => ({ title, source, pubDate: iso(minAgo), cat, link: `https://ex.com/${++n}` });
const spread = (title, k, minAgo, cat = 'general', stepMin = 3) => Array.from({ length: k }, (_, i) => item(title, CORE[i % CORE.length], minAgo + i * stepMin, cat));

const home = [
  ...spread('Blasts at Serbian arms plant kill 11, injure more than 1,600', 7, 12),
  ...spread('Israeli strikes kill dozens across Gaza as ceasefire talks stall', 5, 40),
  item('Trump urges Zelenskiy to go to Moscow for peace talks', 'Reuters', 50),
  item('Trump urges Zelenskiy to go to Moscow for peace talks', 'Financial Times', 55),
  item('Trump urges Zelenskiy to go to Moscow for peace talks', 'AP News', 58),
  item('Trump cheered at Army-Navy game ahead of coin toss', 'Fox News', 37),
  item('Wake Forest fires coach Dickert after 4-8 season', 'ESPN', 90, 'sports'),
  item('Wake Forest fires coach Dickert after 4-8 season', 'Yahoo Sports', 95, 'sports'),
  item('Mestemaker leaves for new job at North Texas', 'ESPN', 100, 'sports'),
  ...spread('LSU fires coach Brian Kelly after loss', 5, 60, 'sports'),
  item('Fort Bend Elkins vs Houston Math Science & Tech Boys Soccer - Dec 12, 2026', 'Houston Chronicle', 20),
  item('Fort Bend Elkins vs Houston Math Science & Tech Boys Soccer - Dec 12, 2026', 'KHOU', 22),
  ...spread('Lacey Turner forced to withdraw from Strictly after injury', 3, 30),
  ...spread('Charlie Sheen and Denise Richards recall armed agents boarding plane', 2, 45),
  ...spread('Texans star Nico Collins ruled out with torn ACL', 4, 25, 'sports'),
  ...spread('Federal judge blocks new tariff order', 3, 300),             // 5h, only 3 core → drops
  ...spread('UN Security Council holds emergency session on Sudan', 6, 300), // 5h but ≥6 core → stays
];
const followedTeam = a => /\btexans\b/i.test(a.title || '');
const rej = [];
const rows = selectTopHeadlines(home, { now, lane: 'general', isCore, keyOf, followedTeam, rejected: rej });
const has = re => rows.filter(r => re.test(r.title));
console.log(rows.map(r => `  · ${r.title.slice(0, 60)} [${r.why}]`).join('\n'));
ok(rows.length <= 8 && rows.length >= 4, `≤8 rows (got ${rows.length})`);
ok(has(/Serbian/).length === 1, 'Serbia once');
ok(has(/Gaza/).length === 1, 'Gaza once');
ok(has(/Zelenskiy/).length === 1, 'Trump–Zelenskiy once');
ok(has(/Serbian/)[0] && has(/Serbian/)[0].breaking === true, 'Serbia row carries the red dot (≥4 core, ≤60m, event)');
ok(has(/Army-Navy/).length === 0, 'Army-Navy coin toss absent');
ok(has(/Dickert|Mestemaker/).length === 0, '1–2-outlet Dickert / Mestemaker absent');
ok(has(/Brian Kelly/).length === 0, 'Brian Kelly (5 core) absent — below the ≥8-core exception');
ok(has(/Boys Soccer|Strictly|Charlie Sheen/).length === 0, 'Boys Soccer / Strictly / Charlie Sheen absent');
const nico = has(/Nico Collins/)[0];
ok(!!nico && nico.myTeam === true, 'followed-team breaking story appears with ★ My Team');
ok(has(/tariff order/).length === 0, '>3h with <6 core drops');
ok(has(/Sudan/).length === 1, '>3h with ≥6 core stays');
// Brian Kelly at ≥8 core within 2h IS admitted.
const kelly8 = selectTopHeadlines([...spread('LSU fires coach Brian Kelly after loss', 9, 30, 'sports')], { now, lane: 'general', isCore, keyOf });
ok(kelly8.length === 1, 'Brian Kelly at ≥8 core ≤2h admitted on General');
// exclusion: hero/secondary keys + cluster siblings
const ex = new Set([keyOf({ title: 'Blasts at Serbian arms plant kill 11, injure more than 1,600' })]);
const rowsEx = selectTopHeadlines(home, { now, lane: 'general', isCore, keyOf, exclude: ex, followedTeam });
ok(!rowsEx.some(r => /Serbian/.test(r.title)), 'a story already in Top Stories is not repeated (one story, one place)');
const claimed = a => /Zelenskiy/.test(a.title);
ok(!selectTopHeadlines(home, { now, lane: 'general', isCore, keyOf, isClaimed: claimed }).some(r => /Zelenskiy/.test(r.title)), 'a reworded sibling (cluster claim) is excluded');
// Pop Culture keeps celebrity rows.
const pc = selectTopHeadlines(home.filter(a => /Strictly|Sheen/.test(a.title)).map(a => ({ ...a, cat: 'popculture' })), { now, lane: 'popculture', isCore, keyOf });
ok(pc.some(r => /Strictly/.test(r.title)), 'Pop Culture keeps Lacey Turner (Strictly)');
// Sports lane: sports rows, betting excluded even for a followed team.
const sp = selectTopHeadlines([
  ...spread('LSU fires coach Brian Kelly after loss', 5, 60, 'sports'),
  ...spread('Kentucky vs. Louisville prediction, pick, odds, spread', 4, 30, 'sports'),
  ...spread('Texans star Nico Collins ruled out with torn ACL', 4, 25, 'sports'),
], { now, lane: 'sports', isCore, keyOf, followedTeam });
ok(sp.some(r => /Brian Kelly/.test(r.title)) && sp.some(r => /Nico/.test(r.title)), 'Sports lane keeps sports headlines');
ok(!sp.some(r => /prediction, pick/.test(r.title)), 'betting framing never a headline');
// developing tag: ≥2 outlets joined in the last 30 min on an older cluster
const dev = selectTopHeadlines([item('Senate passes stopgap bill as Schumer and Thune strike deal', 'Reuters', 120), item('Senate passes stopgap bill as Schumer and Thune strike deal', 'AP News', 20), item('Senate passes stopgap bill as Schumer and Thune strike deal', 'NPR', 10)], { now, lane: 'general', isCore, keyOf });
ok(dev[0] && dev[0].developing === true, 'Developing tag when ≥2 outlets joined in 30 min');
console.log(fail ? `\nA2 TOP HEADLINES: ${fail} FAIL` : '\nA2 TOP HEADLINES: ALL PASS');
process.exit(fail ? 1 : 0);
