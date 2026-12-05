// AJ2: Trending v2 pure engine — entity matching (false-positive guards), signal-agreement scoring,
// lane assignment, velocity snapshot (fake clock), region blend. Live fetch = NEEDS-DEVICE (MOCKED).
import { trendMatchesCluster, sharedEntities, scoreTrend, whyLine, assignLane, updateVelocitySnapshot, velocityFor, blendRegions } from '../../src/modules/trending-v2/engine.js';
import { buildTrends } from '../../src/modules/trending-v2/index.js';

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };

// ── matching: the required false-positive guards ──
ok(trendMatchesCluster('Houston Texans', 'Houston flooding closes roads') === false, '"Houston Texans" does NOT trend "Houston flooding" (only ambiguous "houston" shared)');
ok(trendMatchesCluster('Houston Texans', 'Texans clinch playoff spot') === true, '"Houston Texans" trends a Texans story (distinctive "texans")');
ok(trendMatchesCluster('Apple', 'Best Apple Pie Recipe') === false, 'bare "Apple" does NOT trend an apple-pie story (ambiguous, needs context)');
ok(trendMatchesCluster('Apple Vision Pro', 'Apple Vision Pro reviews are in') === true, '"Apple Vision Pro" trends the Vision Pro story (3 shared tokens)');
ok(trendMatchesCluster('Taylor Swift', 'Taylor Swift Announces New Tour') === true, '"Taylor Swift" trends the tour story (distinctive multiword)');
ok(trendMatchesCluster('OpenAI', 'OpenAI Launches New Model') === true, 'distinctive single entity "OpenAI" matches');
ok(trendMatchesCluster('Dallas', 'Houston Energy Summit Opens') === false, 'ambiguous "Dallas" vs unrelated → no match');
ok(sharedEntities('Taylor Swift', 'Taylor Swift Announces New Tour').sort().join(',') === 'swift,taylor', 'sharedEntities lists the overlap');

// ── scoring: independent-signal agreement ──
ok(scoreTrend(['gtrends', 'wikipedia']).tier === 'worldwide', '2 external signals → Trending worldwide');
ok(scoreTrend(['gtrends', 'velocity']).tier === 'rising', '1 external + velocity → Rising (velocity is not external)');
ok(scoreTrend(['hn']).tier === 'rising', '1 external only → Rising');
ok(scoreTrend(['velocity']).tier === 'heating', 'velocity only → Heating up (our own feed)');
ok(scoreTrend([]).tier === 'none', 'no signals → none');
ok(scoreTrend(['gtrends', 'hn', 'gdelt']).rank === 3, '3 external still worldwide');
ok(whyLine({ gtrends: 'US', velocity: 14 }) === 'Google Trends US + 14 outlets', 'why-line reads "Google Trends US + 14 outlets"');
ok(whyLine({ wikipedia: '+340%' }) === 'Wikipedia +340%', 'why-line Wikipedia spike');

// ── lanes ──
ok(assignLane({ term: 'ERCOT grid alert', matchedTitle: 'ERCOT issues conservation notice' }) === 'in', 'energy/ERCOT → In your world (focus)');
ok(assignLane({ term: 'Bellaire bond vote' }) === 'in', 'Houston neighbourhood → In your world');
ok(assignLane({ term: 'K-pop group debuts', matchedTitle: 'New K-pop group debuts' }, { interests: [] }) === 'beyond', 'no follow/focus → Beyond your world');
ok(assignLane({ term: 'Arsenal transfer news' }, { interests: [{ label: 'Arsenal' }] }) === 'in', 'matches a follow → In your world');

// ── velocity snapshot (fake clock) ──
{
  const T0 = 1_000_000_000_000;
  let ring = updateVelocitySnapshot([], [{ key: 'storyA', outlets: 3 }], T0);
  ring = updateVelocitySnapshot(ring, [{ key: 'storyA', outlets: 10 }], T0 + 25 * 60e3); // 25 min later
  ok(velocityFor(ring, 'storyA', 10, T0 + 25 * 60e3) === 7, 'outlet growth 3→10 over 25 min = +7');
  ok(velocityFor(ring, 'storyA', 10, T0 + 5 * 60e3) === 0, 'no snapshot ≥20 min old yet → 0 (needs a real baseline)');
  ok(velocityFor(ring, 'unknown', 5, T0 + 25 * 60e3) === 0, 'unknown cluster → 0');
  // ring prunes entries older than the window
  const pruned = updateVelocitySnapshot(ring, [{ key: 'storyA', outlets: 11 }], T0 + 3 * 3600e3);
  ok(pruned.every((s) => (T0 + 3 * 3600e3) - s.at <= 2 * 3600e3), 'ring prunes >2h-old snapshots');
}

// ── region blend ──
{
  const blended = blendRegions({ US: ['Taylor Swift', 'Election'], GB: ['Election', 'Premier League'], CA: ['Election'] });
  ok(blended[0].term === 'Election' && blended[0].geoCount === 3, 'cross-geo agreement ranks "Election" first (3 geos)');
  ok(blended.some((b) => b.term === 'Premier League' && b.geoCount === 1), 'single-geo term kept with geoCount 1');
}

// ── buildTrends orchestration (pure) ──
{
  const now = 2_000_000_000_000;
  const ring = [{ at: now - 30 * 60e3, counts: { c_energy: 3 } }]; // energy story had 3 outlets 30 min ago
  const res = buildTrends({
    now, ring,
    signals: {
      gtrends: [{ term: 'ERCOT Grid Alert', geo: 'US' }, { term: 'Taylor Swift', geo: 'US' }],
      wikipedia: [{ term: 'Taylor Swift', spike: 4.4 }],
      hn: [{ term: 'OpenAI New Model' }],
    },
    clusters: [
      { key: 'c_energy', title: 'ERCOT Grid Alert issued for Texas', outlets: 12 }, // 3→12 = +9 velocity
      { key: 'c_swift', title: 'Taylor Swift Announces New Tour', outlets: 5 },
    ],
    interests: [{ label: 'OpenAI' }],
    caps: { beyond: 6 },
  });
  const all = [...res.in, ...res.beyond];
  const swift = all.find((t) => t.term === 'Taylor Swift');
  const ercot = all.find((t) => /ERCOT/.test(t.term));
  const openai = all.find((t) => /OpenAI/.test(t.term));
  ok(swift && swift.tier === 'worldwide', 'Taylor Swift (Google Trends + Wikipedia) → Trending worldwide');
  ok(swift && /Google Trends US \+ Wikipedia/.test(swift.why), 'Swift why-line names both external signals');
  ok(ercot && ercot.lane === 'in' && ercot.velocity === 9, 'ERCOT → In your world, velocity +9 vs snapshot');
  ok(ercot && ercot.signals.includes('velocity'), 'ERCOT picked up the in-feed velocity signal');
  ok(openai && openai.lane === 'in', 'OpenAI matches a follow → In your world');
  ok(res.beyond.length <= 6, 'Beyond-your-world lane capped at 6');
}

console.log(`\nTRENDING-V2 — ${fail} failures, ${pass} passed`);
console.log(fail === 0 ? 'ALL PASS' : 'FAILURES ABOVE');
process.exit(fail ? 1 : 0);
