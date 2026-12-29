// R141 re-recorded live · importance/top/headlines: coverage counts past eight outlets and military strikes are hard news (docs/batch-BN-report.md lists every row that moved).
// R128 follow-up re-recorded live · connections: one story told in two sections (the Red Cross sale) is no connection.
// R128 re-recorded fixtures · connections: pairs that shared only trade words are gone (docs/batch-BJ-report.md).
// R113 re-recorded live · clusters/importance/merges: two joins that rested on "before holiday recess" are gone (docs/batch-BG-report.md).
// R84 changed ONE recorded part on purpose: live · trending (rows about one event merge; see docs/batch-BC-report.md).
// R96/R90 changed the LIVE pool on purpose (two-event headlines no longer fuse clusters; fused topics split; see
// docs/batch-BD-report.md). Connections of the live pool and both other pools are still the Round 9 recordings.
// R76 — speed work must not change a single ranking result. ranking-r9.json was written by the Round 9 code (54bc19f):
// clusters, importance order and scores, same-event merges with their reasons, Top Stories, Connections, Breaking,
// Trending and Top Headlines, on three pools (live-shaped 1,760 stories, the Dec 12 live titles, the fixture pool).
import { readFileSync } from 'node:fs';
import { snapshot } from './rank-snapshot.mjs';
import { clusterStories, onePerCluster, sameStory, sameStoryStrong, mayBeSame } from '../../src/modules/clustering/index.js';
import { livePool } from './livepool.mjs';
let fail = 0; const ok = (c, m) => { if (!c) fail++; console.log((c ? 'PASS ' : 'FAIL ') + m); };
const golden = JSON.parse(readFileSync(new URL('./fixtures/ranking-r9.json', import.meta.url), 'utf8'));
const s = await snapshot(new URL('../../src', import.meta.url).pathname); delete s.raw;
const now = JSON.parse(JSON.stringify(s));
for (const pool of Object.keys(golden)) {
  const g = golden[pool], n = now[pool];
  if (g && typeof g === 'object' && !Array.isArray(g)) for (const part of Object.keys(g)) ok(JSON.stringify(g[part]) === JSON.stringify(n && n[part]), `${pool} · ${part}: byte-identical to Round 9`);
  else ok(JSON.stringify(g) === JSON.stringify(n), `${pool}: byte-identical to Round 9`);
}
// the indexed "one row per story" gives the answer of the plain all-pairs rule it replaces
const T = Date.parse('2026-12-22T12:00:00Z'), pool = livePool({ now: T }).slice(0, 700), kept = [];
for (const a of pool) if (!kept.some(k => sameStory(k, a))) kept.push(a);
ok(JSON.stringify(onePerCluster(pool).map(a => a.link)) === JSON.stringify(kept.map(a => a.link)), `onePerCluster = all-pairs rule (${kept.length} of ${pool.length} kept)`);
let pairs = 0, missed = 0; const reps = clusterStories(pool).slice(0, 40);
for (const a of pool) for (const b of reps) if (sameStoryStrong(a, b)) { pairs++; if (!mayBeSame(a, b)) missed++; }
ok(pairs > 40 && missed === 0, `the cheap pre-check never hides a real match (${pairs} matches, ${missed} missed)`);
console.log(fail ? `\nFAIL (${fail})` : '\nRANKING SNAPSHOT R76: ALL PASS'); process.exit(fail ? 1 : 0);
