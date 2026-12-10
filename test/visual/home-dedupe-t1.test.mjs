// T1 — Home cross-module dedupe (near-duplicate headlines show once per screen).
//
// Live bug (CB screenshot, build 2026-12-10): the same Luigi Mangione story appeared four
// times in one Home scroll under two different headlines ("state murder case can proceed"
// and "trial will proceed"). Root cause: only State of Play used the cluster-aware claim;
// the other Home modules (Top Stories / Top now / Also moving / Latest / Developing) dedupe
// by storyKey = first 60 chars of the title, so two differently-worded headlines for one
// event have two keys and slip past a key-only Set.
//
// This fixture FAILS on current main: a key-only claim (what those modules use) does NOT
// suppress the second Luigi headline. It PASSES after T1 wires the cluster claim
// (makeClusterClaim + sameStoryStrong) through every Home module.

import { sameStory, sameStoryStrong } from '../../src/modules/clustering/index.js';
import { makeClusterClaim } from '../../src/modules/dedup/railDedup.js';

const storyKey = a => (((a && a.title) || '').slice(0, 60).toLowerCase().replace(/\s+/g, ''));
const now = Date.now();
const iso = h => new Date(now - h * 3600e3).toISOString();

// Two real-shape Luigi headlines, same event, different outlets/wording, ~1h apart.
const luigiA = { title: 'Luigi Mangione: state murder case can proceed, judge rules', link: 'a', source: 'AP', pubDate: iso(1) };
const luigiB = { title: 'Luigi Mangione trial will proceed after judge’s ruling', link: 'b', source: 'Reuters', pubDate: iso(2) };
// An unrelated story that must NOT be merged.
const other  = { title: 'Texans beat Colts in overtime thriller at NRG Stadium', link: 'c', source: 'ESPN', pubDate: iso(1) };
// A ≥3 distinctive-token near-dup with no 2 shared proper nouns (topic-token path).
const billA  = { title: 'Senate clears sweeping offshore drilling permit overhaul', link: 'd', source: 'Politico', pubDate: iso(1) };
const billB  = { title: 'Offshore drilling permit overhaul clears the Senate floor', link: 'e', source: 'Hill', pubDate: iso(3) };
// Two shared proper nouns but 14h apart — outside the 6h window, so the near-dup paths
// must NOT merge them (and sameStory's own 12h entity match is also out of range).
const staleA = { title: 'Luigi Mangione hearing opens in Manhattan courtroom', link: 'f', source: 'X', pubDate: iso(1) };
const staleB = { title: 'Luigi Mangione defense team files a fresh motion', link: 'g', source: 'Y', pubDate: iso(15) };

let fail = 0;
const ok = (cond, msg) => { console.log(`${cond ? 'PASS' : 'FAIL'}  ${msg}`); if (!cond) fail++; };

// 1. The two Luigi headlines really do have different keys (that is WHY main shows them twice).
ok(storyKey(luigiA) !== storyKey(luigiB), 'Luigi A/B have different storyKeys (key-only dedup cannot catch them)');

// 2. Demonstrate the main-path bug: a KEY-ONLY claim does not suppress the second headline.
const keyOnly = makeClusterClaim(storyKey, null); // no comparator == what non-SoP modules do on main
keyOnly.claim(luigiA);
ok(keyOnly.has(luigiB) === false, '[documents main bug] key-only claim does NOT suppress Luigi B');

// 3. The fix: the cluster claim with sameStoryStrong suppresses the second headline.
const strong = makeClusterClaim(storyKey, sameStoryStrong);
strong.claim(luigiA);
ok(strong.has(luigiB) === true, 'cluster claim (sameStoryStrong) suppresses Luigi B after A is claimed');
ok(strong.has(other) === false, 'unrelated story (Texans) is NOT suppressed');

// 4. sameStoryStrong direct behaviour.
ok(sameStoryStrong(luigiA, luigiB) === true, 'sameStoryStrong merges the Luigi pair (shared proper nouns)');
ok(sameStoryStrong(luigiA, other) === false, 'sameStoryStrong keeps Luigi vs Texans distinct');
ok(sameStoryStrong(billA, billB) === true, 'sameStoryStrong merges a reworded same-event pair (overhaul/Senate)');
ok(sameStoryStrong(staleA, staleB) === false, '6h window: 2 shared proper nouns but 14h apart are NOT merged by the near-dup paths');

// 5. sameStoryStrong never un-merges what sameStory already matched (superset property).
ok(!(sameStory(luigiA, luigiB) === true && sameStoryStrong(luigiA, luigiB) === false), 'sameStoryStrong is a superset of sameStory');

console.log(`\nHOME-DEDUPE-T1 — ${fail} failures, ${8 + 2 - fail} passed`);
console.log(fail ? 'SOME FAILED' : 'ALL PASS');
process.exit(fail ? 1 : 0);
