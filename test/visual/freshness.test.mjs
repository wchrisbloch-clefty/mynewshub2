// ADD-7.4: date-sanity — the "3y ago" bug + time-sensitive freshness. Fixtures are the REAL failure
// shapes seen on live cards: a missing date, an epoch-0 date, a far-future date, a 3-year-old date,
// and normal recent dates.
import { freshMs, isFresh, relTime } from '../../src/modules/freshness.js';

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const NOW = Date.parse('2026-12-03T12:00:00Z');
const ago = (ms) => new Date(NOW - ms).toISOString();
const H = 3600e3, D = 86400e3;

// --- relTime: the "3y ago" bug must never render a year-scale or future age ---
ok(relTime('', { now: NOW }) === '', 'missing date → empty');
ok(relTime('not-a-date', { now: NOW }) === '', 'unparseable → empty');
ok(relTime('1970-01-01T00:00:00Z', { now: NOW }) === '', 'epoch-0 (the 55y-ago bug) → empty, not "56y ago"');
ok(relTime(ago(3 * 365 * D), { now: NOW }) === '', '3-year-old date → empty, NOT "3y ago"');
ok(relTime(ago(2 * H), { now: NOW }) === '2h ago', 'recent → "2h ago"');
ok(relTime(ago(30 * 60e3), { now: NOW }) === '30m ago', '30 min → "30m ago"');
ok(relTime(ago(3 * D), { now: NOW }) === '3d ago', '3 days → "3d ago"');
ok(relTime(ago(2 * 2592000e3), { now: NOW }) === '2mo ago', '2 months → "2mo ago" (still allowed)');
ok(relTime(new Date(NOW + 5 * H).toISOString(), { now: NOW }) === '', 'future date → empty, not "in 5h"');
ok(relTime(new Date(NOW + 5 * 60e3).toISOString(), { now: NOW }) === 'Just now', 'tiny future skew (5min) → "Just now"');
ok(relTime(new Date(NOW + 25 * 60e3).toISOString(), { now: NOW }) === '', '25-min future (beyond skew) → empty');

// --- freshMs: trustworthy epoch or NaN ---
ok(Number.isFinite(freshMs(ago(2 * H), { now: NOW })), 'recent → finite');
ok(Number.isNaN(freshMs('1970-01-01T00:00:00Z', { now: NOW })), 'epoch-0 → NaN');
ok(Number.isNaN(freshMs(ago(500 * D), { now: NOW })), '500d old → NaN (beyond 400d window)');
ok(Number.isNaN(freshMs(new Date(NOW + 5 * H).toISOString(), { now: NOW })), 'future → NaN');
ok(Number.isFinite(freshMs(new Date(NOW + 30 * 60e3).toISOString(), { now: NOW })), '30-min future skew → still finite');

// --- isFresh: time-sensitive band membership ---
ok(isFresh(ago(2 * H), { now: NOW }) === true, '2h old → fresh for a band');
ok(isFresh(ago(60 * H), { now: NOW }) === false, '60h old → not fresh (>48h)');
ok(isFresh('1970-01-01T00:00:00Z', { now: NOW }) === false, 'epoch-0 → not fresh (dropped from band)');
ok(isFresh(ago(10 * H), { now: NOW, withinH: 6 }) === false, 'custom 6h window honored');

console.log(`\nFRESHNESS — ${fail} failures, ${pass} passed`);
console.log(fail === 0 ? 'ALL PASS' : 'FAILURES ABOVE');
process.exit(fail ? 1 : 0);
