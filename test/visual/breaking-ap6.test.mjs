// AP6 — Breaking requires hard-news evidence (≥2 independent sources in-window OR a wire/tier-1
// alert) AND hard-news cues. Opinion / analysis / how-to / features / trade-press commentary never
// qualify, however many outlets carry them. Exact trade-press title from CB's report + a true flash.
import { qualifyBreaking, isOpinionOrAnalysis, isHardNewsTitle } from '../../src/modules/breaking/index.js';

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL:', m); } };
const now = Date.parse('2026-12-08T16:00:00Z');
const iso = (m) => new Date(now - m * 60000).toISOString();

// opinion/analysis detector
ok(isOpinionOrAnalysis("The Data Center Industry Can't Educate Its Way Out of a Trust Crisis") === true, 'the exact trade-press analysis title is opinion/analysis');
ok(isOpinionOrAnalysis('Opinion: The Fed is making a mistake') === true, 'explicit opinion kicker');
ok(isOpinionOrAnalysis("Here's why the grid held up this winter") === true, '"here\'s why" analysis');
ok(isOpinionOrAnalysis('How to watch the game tonight') === true, 'how-to service piece');
ok(isOpinionOrAnalysis('Explosion rocks downtown Houston, multiple injuries reported') === false, 'a hard-news flash is not opinion');
ok(isOpinionOrAnalysis('Fed raises rates by 25 basis points') === false, 'a straight news title is not opinion');
ok(isHardNewsTitle({ title: "The Data Center Industry Can't Educate Its Way Out of a Trust Crisis" }) === false, 'analysis title is not hard news');

// The trade-press analysis piece — even duplicated across 3 outlets — must NOT be Breaking.
const tradePress = [
  { title: "The Data Center Industry Can't Educate Its Way Out of a Trust Crisis", source: 'Data Center Frontier', link: 'https://dcf.com/1', pubDate: iso(5), cat: 'bloom' },
  { title: "The Data Center Industry Can't Educate Its Way Out of a Trust Crisis", source: 'Data Center Dynamics', link: 'https://dcd.com/1', pubDate: iso(6), cat: 'bloom' },
  { title: "Can't Educate Its Way Out of a Trust Crisis: the Data Center Industry", source: 'Utility Dive', link: 'https://ud.com/1', pubDate: iso(7), cat: 'bloom' },
];
let out = qualifyBreaking(tradePress, { now });
ok(out.length === 0, 'trade-press analysis (even 3 outlets) is NOT Breaking');

// A TRUE wire flash — hard-news cue (explosion/evacuation) + ≥2 outlets within 2h — MUST be Breaking.
const flash = [
  { title: 'Explosion and emergency evacuation reported near the Houston Ship Channel', source: 'Reuters', link: 'https://r.com/1', pubDate: iso(4), cat: 'general' },
  { title: 'Ship Channel explosion triggers evacuation order overnight', source: 'Associated Press', link: 'https://ap.com/1', pubDate: iso(5), cat: 'general' },
];
out = qualifyBreaking(flash, { now });
ok(out.length >= 1, 'a true wire flash (explosion + evacuation, 2 wire outlets) IS Breaking');
ok(out[0]._breakingWhyDetail && out[0]._breakingWhyDetail.cue, 'breaking carries a why-detail (cue/tier/outlets)');

// A single wire tier-1 alert with a strong term also qualifies (wire first alert).
const single = [{ title: 'Magnitude 6.1 earthquake strikes off the coast, tsunami advisory issued', source: 'Reuters', link: 'https://r.com/q', pubDate: iso(3), cat: 'general' }];
out = qualifyBreaking(single, { now });
ok(out.length === 1, 'a single tier-1 wire alert with a strong term IS Breaking');

console.log(`\nBREAKING-AP6 — ${fail} failures, ${pass} passed`);
console.log(fail ? 'FAIL' : 'ALL PASS');
process.exit(fail ? 1 : 0);
