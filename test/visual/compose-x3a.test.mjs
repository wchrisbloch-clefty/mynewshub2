// X3a (AV.1) — golden/characterization test for the extracted page composer. Proves composePage()
// reproduces the old inline cascade: strict precedence (a key claimed by any higher surface is
// withheld from the feed), one-per-cluster, the `rank` closure applied to the survivors, the SILENT
// SoP claim still withheld, and composeUsedSet() = placed surfaces + deduped feed. sopClaimedCount
// reports the silent-claim size.
import { composePage, composeUsedSet, sopClaimedCount } from '../../src/modules/compose/composePage.js';

let fail = 0; const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };
const storyKey = a => ((a.title || '').slice(0, 60).toLowerCase().replace(/\s+/g, ''));
// onePerCluster stand-in: collapse exact-title duplicates (mirrors the app helper's contract for the
// test — the real helper is passed in by FeedPage; here we assert composePage's wiring, not its body).
const onePerCluster = arr => { const seen = new Set(); return arr.filter(a => { const k = storyKey(a); if (seen.has(k)) return false; seen.add(k); return true; }); };

const A = { title: 'Top story about the economy', link: 'a' };
const B = { title: 'Breaking: a factory explosion', link: 'b' };
const S = { title: 'State of play ranked item', link: 's' };
const H = { title: 'Houston bayou flooding warning', link: 'h' };
const F1 = { title: 'An ordinary feed story one', link: 'f1' };
const F2 = { title: 'An ordinary feed story two', link: 'f2' };
const F2dup = { title: 'An ordinary feed story two', link: 'f2b' }; // same title → one cluster
const feedItems = [A, B, S, H, F1, F2, F2dup];

const topStoryKeys = new Set([storyKey(A)]);
const catBreakingKeys = new Set([storyKey(B)]);
const sopShownKeys = new Set([storyKey(S)]);      // SoP renders nothing, but still claims this key
const houstonKeys = new Set([storyKey(H)]);
const developingKeys = new Set();
const homeDupKeys = new Set();
const placed = [topStoryKeys, catBreakingKeys, sopShownKeys, houstonKeys, developingKeys, homeDupKeys];

// no rank → recency/input order preserved
const { dedupedFeed } = composePage({ feedItems, storyKey, onePerCluster, placed });
const keys = dedupedFeed.map(storyKey);
ok(!keys.includes(storyKey(A)), 'Top-story key is withheld from the feed');
ok(!keys.includes(storyKey(B)), 'Breaking key is withheld from the feed');
ok(!keys.includes(storyKey(S)), 'the SILENT State-of-Play key is still withheld (characterization)');
ok(!keys.includes(storyKey(H)), 'Houston key is withheld');
ok(keys.filter(k => k === storyKey(F2)).length === 1, 'near-duplicate feed stories collapse to one cluster');
ok(dedupedFeed.length === 2 && keys.includes(storyKey(F1)) && keys.includes(storyKey(F2)), 'the two real feed stories survive, once each');

// rank closure is applied to the survivors (reverse → proves the closure runs on `base`)
const ranked = composePage({ feedItems, storyKey, onePerCluster, placed, rank: base => [...base].reverse() }).dedupedFeed;
ok(ranked[0].link === F2.link && ranked[1].link === F1.link, 'the rank closure orders the survivors (identical wiring to FeedPage)');

// used set = placed surfaces + deduped feed → the rail excludes everything the column placed
const used = composeUsedSet({ placed: [topStoryKeys, catBreakingKeys, sopShownKeys, houstonKeys], dedupedFeed, storyKey });
ok(used.has(storyKey(A)) && used.has(storyKey(B)) && used.has(storyKey(S)) && used.has(storyKey(H)), 'used set carries every placed surface (incl. the silent SoP claim)');
ok(used.has(storyKey(F1)) && used.has(storyKey(F2)), 'used set carries the deduped feed');

ok(sopClaimedCount(sopShownKeys) === 1, `sopClaimedCount reports the silent-claim size (${sopClaimedCount(sopShownKeys)})`);
ok(sopClaimedCount(new Set()) === 0 && sopClaimedCount(null) === 0, 'sopClaimedCount is 0 for empty/absent');

console.log(`\nCOMPOSE-X3A — ${fail ? fail + ' FAIL' : 'ALL PASS'}`);
process.exit(fail ? 1 : 0);
