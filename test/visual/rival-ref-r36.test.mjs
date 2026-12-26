// R36 — Home rivalDelta was blind (`refEmpty:true, coverage:"0/0"`): Google News — Top stories was
// `paced(2m)`, and the paced path served its last-good copy WITHOUT the feed-order stamp. Now the paced /
// stale copy keeps `_feedName/_feedPos` (+ `_lastGoodAt`); a cold reference falls back to a secondary
// Home set already in the source list. MOCKED.
import { rivalDelta } from '../../src/modules/rival-delta/index.js';
import { readFileSync } from 'node:fs';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const now = Date.parse('2026-12-21T20:00:00Z'); const ago = m => new Date(now - m * 60e3).toISOString();
const feed = (name, n, extra = {}) => Array.from({ length: n }, (_, i) => ({ title: `${name} story ${i} about topic ${name.length * 7 + i}`, link: `${name}/${i}`, _feedName: name, _feedPos: i, pubDate: ago(30 + i), ...extra }));
const sec = [...feed('BBC News', 8), ...feed('NPR News', 8), ...feed('The New York Times', 8)];
// paced Google News, COLD last-good (older than 90 min) → secondary
const cold = rivalDelta({ cat: 'general', items: [...feed('Google News — Top stories', 10, { _lastGoodAt: now - 3 * 3600e3 }), ...sec], ours: [], now });
console.log('  cold:', cold.refSource, cold.coverage, '|', cold.why);
ok(cold.refSource === 'secondary' && Number(cold.coverage.split('/')[1]) >= 5, `cold last-good → secondary Home set, denominator ≥5 (${cold.coverage})`);
ok(cold.top.every(r => ['BBC News', 'NPR News', 'The New York Times'].includes(r.feed)), 'secondary set = feeds already in the source list');
// paced Google News, WARM last-good (20 min) → lastGood
const warm = rivalDelta({ cat: 'general', items: [...feed('Google News — Top stories', 10, { _lastGoodAt: now - 20 * 60e3 }), ...sec], ours: [], now });
ok(warm.refSource === 'lastGood' && warm.coverage.endsWith('/10'), `warm last-good → refSource:"lastGood" (${warm.coverage})`);
// live
const live = rivalDelta({ cat: 'general', items: feed('Google News — Top stories', 10), ours: [], now });
ok(live.refSource === 'live' && !live.why, 'live reference → refSource:"live"');
// Business / Sports unaffected
ok(rivalDelta({ cat: 'business', items: feed('CNBC Top News', 10), ours: [], now }).refSource === 'live', 'Business keeps its live reference');
const app = readFileSync(new URL('../../src/App.jsx', import.meta.url), 'utf8');
ok(/results\.push\(fromFeed\(i,f,cat,name,\{_feedPos:ix,_lastGoodAt:pc\.at\}\)\)/.test(app) && /_feedName: f\.name/.test(app), 'paced last-good copy keeps feed order (+_lastGoodAt)');
console.log(fail ? `\n${fail} FAILED` : '\nALL PASS'); process.exit(fail ? 1 : 0);
