// S4 — Breaking is strict. ≥2 DISTINCT real publishers (aggregators never count), or 1 tier-1 with a
// breaking marker; obituaries/recaps/entertainment excluded unless multi-outlet; clusters never merge
// across unrelated categories (the Billboard/Sports mis-merge); capped at 5; rejected reported.
import { qualifyBreaking } from '../../src/modules/breaking/index.js';

let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL:', m); } };
const now = Date.now();
const iso = m => new Date(now + m * 60000).toISOString();
const it = (title, source, cat, min = -20, extra = {}) => ({ title, link: `https://ex.com/${encodeURIComponent(title)}/${source}`, source, cat, pubDate: iso(min), ...extra });

const articles = [
  // (1) LEGIT: 3 distinct REAL publishers, hard news, within 2h → multi
  it('Senate Passes Sweeping Budget Bill After Late Night Floor Vote', 'Reuters', 'general', -15),
  it('Senate Passes Sweeping Budget Bill After Late Night Floor Vote', 'Associated Press', 'general', -14),
  it('Senate Passes Sweeping Budget Bill After Late Night Floor Vote', 'BBC News', 'general', -13),
  // (2) OBITUARY, single outlet → excluded
  it('Beloved Character Actor Dies At 88 After A Long Hollywood Career', 'Variety', 'popculture', -30),
  // (3) AGGREGATORS only (Google News + Reddit) → real outlets = 0 → not multi, no tier-1 → rejected
  it('Unconfirmed Trade Rumor Swirls Around The League This Afternoon', 'Google News', 'sports', -10),
  it('Unconfirmed Trade Rumor Swirls Around The League This Afternoon', 'Reddit', 'sports', -10),
  // (4) CROSS-CATEGORY same title: sports vs music — must NOT merge into one 2-outlet breaking
  it('Championship Title Decided In Dramatic Fashion', 'ESPN', 'sports', -12),
  it('Championship Title Decided In Dramatic Fashion', 'Billboard', 'popculture', -12),
  // (5) ENTERTAINMENT recap, single outlet → excluded
  it('Full Recap: Every Takeaway From Last Nights Awards Show Red Carpet', 'E! News', 'popculture', -25),
  // (6) extra legit multi-outlet stories to test the cap of 5
  ...['Major Earthquake Strikes Coastal Region Prompting Evacuations', 'Central Bank Makes Surprise Emergency Rate Decision Today', 'Government Announces Immediate Nationwide Policy Shift', 'Large Industrial Facility Explosion Forces Area Shutdown']
    .flatMap(t => [it(t, 'Reuters', 'general', -11), it(t, 'Associated Press', 'general', -11), it(t, 'CNN', 'general', -11)]),
];

const rejected = [];
const q = qualifyBreaking(articles, { now, rejected });
const titles = q.map(b => b.title);
console.log('breaking:', q.length, '| rejected reasons:', rejected.map(r => r.reason));

ok(q.length <= 5, `breaking length ≤ 5 (got ${q.length})`);
ok(q.length >= 1, 'legit multi-outlet stories still qualify');
ok(titles.some(t => /Senate Passes/.test(t)), 'the 3-outlet hard-news story qualifies');
ok(!titles.some(t => /Dies At 88/.test(t)), 'single-outlet obituary excluded');
ok(!titles.some(t => /Awards Show Red Carpet/.test(t)), 'single-outlet entertainment recap excluded');
ok(!titles.some(t => /Unconfirmed Trade Rumor/.test(t)), 'aggregator-only "cluster" (Google News + Reddit) not breaking');
// cross-category: the same title in sports + music must not become a 2-outlet breaking row
const champ = q.find(b => /Championship Title Decided/.test(b.title));
ok(!champ || (champ._breakingOutlets || 0) < 2, 'cross-category same-title clusters do not merge into a 2-outlet breaking');
// zero single-outlet unless tier-1 + marker (the only single-outlet path stamps sig="strong")
ok(q.every(b => (b._breakingOutlets || 0) >= 2 || b._breakingSig === 'strong'), 'no single-outlet item unless tier-1 + breaking marker (sig=strong)');
ok(rejected.length >= 3 && rejected.every(r => r.reason), 'breaking.rejected present with reasons');
// X5.5d: pop-culture obituary/recap are now rejected even earlier — the News strip is hard-news
// categories only — so they read as 'soft-cat' (still excluded, just a stricter reason than the old
// 'excluded-category-single-outlet').
ok(rejected.some(r => /excluded-category|soft-cat/.test(r.reason)), 'obituary/recap rejected (soft-cat / excluded-category)');

console.log(`\nBREAKING-S4 — ${fail} failures, ${pass} passed`);
console.log(fail ? 'FAIL' : 'ALL PASS');
process.exit(fail ? 1 : 0);
