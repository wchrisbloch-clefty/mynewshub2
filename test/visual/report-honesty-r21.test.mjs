// R21 — report honesty + Briefing clock (pure half). Live (Dec 20): slowFeeds[] listed Fox Sports 61 ms
// and Hacker News 49 ms as slow while the Finance queue (2761 ms) was unflagged; Business pill said
// "1 source unavailable" while sourcesSummary said down 0 (Watcher Guru — quiet); the Briefing page
// promised "regenerates when stale (90+ min)" yet briefingAi was null on a 3 h-old briefing.
import { slowFeedsReport } from '../../src/modules/debug/label-agree.js';
import { sourceStatus, unavailableCount } from '../../src/modules/source-health/status.js';
import { briefingAutoPlan } from '../../src/modules/briefing/fiveThings.js';
import { readFileSync } from 'node:fs';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
// (a)
const sf = slowFeedsReport([{ name: 'Fox Sports', cat: 'sports', fetchMs: 61 }, { name: 'Hacker News', cat: 'tech', fetchMs: 49 }, { name: 'Utility Dive', cat: 'bloom', fetchMs: 2300 }], { finance: { ms: 2761, drained: 14 }, business: { ms: 800, drained: 3 } });
console.log('  slowFeeds:', sf.map(x => `${x.name} ${x.fetchMs}`).join(' | '));
ok(!sf.some(x => /Fox Sports|Hacker News/.test(x.name)), 'Fox Sports 61 ms / Hacker News 49 ms are not slow');
ok(sf.some(x => x.name === 'Utility Dive'), 'a measured 2300 ms feed is slow');
ok(sf.some(x => x.kind === 'queue' && x.cat === 'finance' && x.fetchMs === 2761), 'Finance queue 2761 ms is flagged');
ok(!sf.some(x => x.cat === 'business' && x.kind === 'queue'), 'an 800 ms queue is not');
// (b)
const wg = sourceStatus({ reason: 'empty', status: 200 });
ok(wg === 'quiet', `Watcher Guru (reachable, empty) is quiet, not down (${wg})`);
ok(unavailableCount([{ status: wg }]) === 0, 'pill: a quiet source is not "unavailable"');
// R60: a 'down' row counts only after 2 consecutive failing loads (no streak here) — stale still counts; quiet/retired/limited never.
ok(unavailableCount([{ status: 'down' }, { status: 'stale' }, { status: 'quiet' }, { status: 'retired' }, { status: 'limited' }]) === 1, 'pill counts stale + down-on-2-loads only');
// (c)
const today = 'Sun Dec 20 2026'; const now = Date.parse('2026-12-20T18:00:00Z');
const stale = briefingAutoPlan({ cache: { date: today, body: 'x', ts: now - 3 * 3600e3 }, today, now });
ok(stale.run && /^stale:180m$/.test(stale.reason), `3 h-old briefing → regenerate (${stale.reason})`);
const fresh = briefingAutoPlan({ cache: { date: today, body: 'x', ts: now - 30 * 60e3 }, today, now });
ok(!fresh.run && /^fresh:30m$/.test(fresh.reason), `30 min-old → skipped with reason (${fresh.reason})`);
const tried = briefingAutoPlan({ cache: { date: today, body: 'x', ts: now - 3 * 3600e3 }, today, now, lastAutoAt: now - 20 * 60e3 });
ok(!tried.run && /^auto-tried:20m-ago$/.test(tried.reason), `an auto attempt 20 min ago → skipped (${tried.reason})`);
ok(briefingAutoPlan({ cache: null, today, now }).run, 'no briefing today → generate');
const app = readFileSync(new URL('../../src/modules/briefing/MorningBriefingInline.jsx', import.meta.url), 'utf8'); // moved out of App.jsx in R68
ok(/Briefing generated \{/.test(app), 'card says "Briefing generated …"');
ok(/status: 'running'/.test(app) && /status: 'skipped', skipped: \{ reason: plan\.reason \}/.test(app), 'start row + skipped record are written');
const bp = readFileSync(new URL('../../src/modules/briefing/BriefingPage.jsx', import.meta.url), 'utf8');
ok(/<LastUpdated what="Headlines"/.test(bp), 'Briefing header pill names what it times ("Headlines updated …")');
console.log(fail ? `\n${fail} FAILED` : '\nALL PASS'); process.exit(fail ? 1 : 0);
