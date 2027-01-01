// R60 — "1 source unavailable" was noise: Watcher Guru (no public feed; Google News proxy failing). MOCKED.
import { sourceStatus, unavailableCount, noteSourceLoad, downStreak } from '../../src/modules/source-health/status.js';
import { readFileSync } from 'node:fs';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const store = {}; globalThis.localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
ok(sourceStatus({ reason: 'blocked-by-publisher: no public feed (fallback failed)', status: 0 }) === 'limited', 'no-public-feed + failed fallback → limited (not down)');
ok(sourceStatus({ reason: 'timeout', status: 0 }) === 'down', 'a real feed timing out → down');
ok(unavailableCount([{ name: 'X', status: 'limited' }]) === 0, 'limited never counts in the header chip');
noteSourceLoad('Real Feed', 'down');
ok(unavailableCount([{ name: 'Real Feed', feedName: 'Real Feed', status: 'down' }]) === 0, 'a real feed down on ONE load does not count');
noteSourceLoad('Real Feed', 'down');
ok(downStreak('Real Feed') === 2 && unavailableCount([{ name: 'Real Feed', feedName: 'Real Feed', status: 'down' }]) === 1, 'down on 2 consecutive loads → counts');
noteSourceLoad('Real Feed', 'ok');
ok(downStreak('Real Feed') === 0, 'a good load resets the streak');
ok(unavailableCount([{ name: 'S', status: 'stale' }]) === 1, 'stale still counts (unchanged)');
const app = ['App.jsx', 'modules/feeds-migrate/run.js'].map(f => readFileSync(new URL('../../src/' + f, import.meta.url), 'utf8')).join('\n'); // Round 26: the upgrade of a saved list lives in run.js
ok(!/\{ name:'Watcher Guru'/.test(app), 'Watcher Guru removed from the default sources');
ok(/export const REMOVED_FEEDS = new Set\(\['Watcher Guru'\]\)/.test(app) && /return dropRemovedFeeds\(list\)/.test(app) && /const list = once \? addOnce\(saved, DEFAULT_FEEDS\) : saved/.test(app) && /next = dropRemovedFeeds\(ae\.feeds\)/.test(app), 'saved source lists drop it on every load path (no crash, no down entry)');
const fn = new Function('REMOVED_FEEDS', 'return ' + app.match(/export function dropRemovedFeeds\(feeds\) \{([\s\S]*?)\n/)[0].replace('export ', ''))(new Set(['Watcher Guru']));
const saved = { business: [{ name: 'Watcher Guru', on: true }, { name: 'CNBC', on: true }], general: [{ name: 'BBC News', on: true }] };
const out = fn(saved);
ok(out.business.length === 1 && out.business[0].name === 'CNBC' && out.general.length === 1 && saved.business.length === 2, 'a user list with Watcher Guru: it stops showing; the saved copy is untouched');
const seeds = readFileSync(new URL('../../src/modules/voices/seeds.js', import.meta.url), 'utf8');
const rank = readFileSync(new URL('../../src/modules/ranking/rank.js', import.meta.url), 'utf8');
ok(/seed\('Watcher Guru', 'org', 'business', \{ _xOnly: true \}\)/.test(seeds) && /'Watcher Guru'/.test(rank.match(/const ALT = new Set\([^)]*\)/)[0]), 'Watcher Guru stays a Voices seed (unconfirmed until CB accepts) and Alt view');
console.log(`\nSOURCE-LIMITED-R60 — ${fail} failure(s)`); console.log(fail ? 'FAIL' : 'ALL PASS'); process.exit(fail ? 1 : 0);
