// V5b (AU): source quiet-tracking — a reachable source that returns 0 fresh items is QUIET, not DOWN.
// This is the classifier the health report uses; Watcher Guru (long quiet stretches) must never be
// mislabelled "down" when it is simply empty, and a real transport error must still read "down".
import { sourceStatus } from '../../src/modules/source-health/status.js';

let fail = 0; const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };

ok(sourceStatus({ okFresh: true, status: 200 }) === 'ok', 'fresh items → ok');
ok(sourceStatus({ okFresh: false, stale: true }) === 'stale', 'empty but served from cache → stale');
ok(sourceStatus({ okFresh: false, skipped: true }) === 'skipped', 'in backoff → skipped');

// the crux: reachable-but-empty is QUIET, not down
ok(sourceStatus({ okFresh: false, status: 200, reason: 'empty' }) === 'quiet', 'HTTP 200 with 0 fresh items → quiet (Watcher Guru case)');
ok(sourceStatus({ okFresh: false, status: 200, reason: '' }) === 'quiet', 'HTTP 200, no reason, 0 items → quiet');
ok(sourceStatus({ okFresh: false, status: 304 }) === 'quiet', 'HTTP 304 not-modified with nothing new → quiet');

// real failures are still DOWN
ok(sourceStatus({ okFresh: false, status: 500 }) === 'down', 'HTTP 500 → down');
ok(sourceStatus({ okFresh: false, status: 429, reason: 'http-429' }) === 'down', 'rate-limited (429) → down');
ok(sourceStatus({ okFresh: false, status: 0, reason: 'timeout' }) === 'down', 'timeout → down');
ok(sourceStatus({ okFresh: false, status: 403, reason: 'blocked' }) === 'down', 'blocked (403) → down');

// precedence: a fresh load is ok even if a stale cache also exists
ok(sourceStatus({ okFresh: true, stale: true, status: 200 }) === 'ok', 'ok takes precedence over stale');

console.log(`\nSOURCE-HEALTH-V5B — ${fail ? fail + ' FAIL' : 'ALL PASS'}`);
process.exit(fail ? 1 : 0);
