// AN4 — cluster-aware cross-surface claim: a story claimed by a higher surface (Top Stories /
// Breaking) must not reappear in a lower one (State of Play) even when a different outlet's
// headline wording differs. Uses the real sameStory cluster-identity test.
import { makeClusterClaim } from '../../src/modules/dedup/railDedup.js';
import { sameStory } from '../../src/modules/clustering/index.js';

// same title-based key App uses (storyKey), replicated here (it is defined inline in App.jsx).
const storyKey = a => (((a && a.title) || '').slice(0, 60).toLowerCase().replace(/\s+/g, ''));
const art = (title, source, link) => ({ title, source, link: link || ('https://e.com/' + encodeURIComponent(title)), pubDate: new Date().toISOString() });

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL:', m); } };

// Top Stories + the breaking rows shown above SoP claim their clusters.
const topStories = [
  art('French billionaire slapped during Paris Fashion Week outing', 'Reuters'),
  art('Tesla and SpaceX to merge in historic $2 trillion deal, Musk says', 'CNBC'),
];
const breaking = [ art('Senate passes energy permitting reform bill in late-night vote', 'AP News') ];

const claim = makeClusterClaim(storyKey, sameStory).claimAll([...breaking, ...topStories]);

// State-of-Play candidates: the SAME two events from OTHER outlets, worded differently.
const sopCandidateA = art('French billionaire Bernard Arnault slapped at Paris Fashion Week event', 'AFP');
const sopCandidateB = art('Tesla, SpaceX to merge in historic $2 trillion deal, Musk announces', 'Bloomberg');
const sopFresh = art('Hurricane warning issued for the upper Texas coast as system strengthens', 'KHOU Houston');
const breakingDup = art('Senate passes sweeping energy permitting reform bill in late-night vote', 'Reuters');

ok(claim.has(sopCandidateA), 'near-identical "French billionaire" from another outlet IS claimed (no double-list)');
ok(claim.has(sopCandidateB), 'near-identical "Tesla/SpaceX merger" from another outlet IS claimed');
ok(claim.has(breakingDup), 'a breaking cluster claimed above SoP is not shown again');
ok(!claim.has(sopFresh), 'an unrelated fresh story is NOT claimed (still shows in SoP)');

// exact same item is of course claimed; a brand-new topic is free.
ok(claim.has(topStories[0]), 'exact Top Stories item is claimed');
ok(!claim.has(art('Fed holds interest rates steady, cites cooling labor market', 'WSJ')), 'distinct cluster free');

// empty / guards
ok(!makeClusterClaim(storyKey, sameStory).has(sopFresh), 'empty claim matches nothing');
ok(!claim.has(null) && !claim.has(undefined), 'null/undefined safe');
ok(claim.size === 3, 'claim holds the 3 shown reps');

console.log(`\nCLUSTER-CLAIM — ${fail} failures, ${pass} passed`);
console.log(fail ? 'FAIL' : 'ALL PASS');
process.exit(fail ? 1 : 0);
