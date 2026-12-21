// R26 — feed URL changes (booth-verified from outside Vercel, Dec 21 ~02:40–02:55 UTC). Config only:
// prod fetch is NEEDS-BOOTH (the sandbox proxy blocks these hosts). Checks the shipped DEFAULT_FEEDS
// entries BY NAME, the saved-feeds migration, Axios Markets removal (count −1) and key redaction.
import { readFileSync } from 'node:fs';
import { migrateFeedsR26, redactFeedUrl } from '../../src/modules/feeds-migrate/r26.js';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const app = readFileSync(new URL('../../src/App.jsx', import.meta.url), 'utf8');
const entry = n => { const m = app.match(new RegExp(`\\{ name:'${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}',[^\\n]*`)); return m ? m[0] : null; };
const urlOf = n => { const e = entry(n); const m = e && e.match(/url:'([^']+)'/); return m ? m[1] : null; };
const TABLE = {
  'Sports Illustrated': 'https://www.si.com/feed',
  'Golf Monthly': 'https://www.golfmonthly.com/feeds.xml',
  'Hacker News': 'https://news.ycombinator.com/rss',
  'Horse Race Nation': 'https://www.horseracingnation.com/rss/newsfeed.aspx',
  'BloodHorse': 'https://www.bloodhorse.com/horse-racing/feeds/news/all-news',
  'Yahoo Finance': 'https://news.google.com/rss/search?q=when:2d%20site:finance.yahoo.com&hl=en-US&gl=US&ceid=US:en',
  'Data Center Frontier': 'https://news.google.com/rss/search?q=when:3d%20%22data%20center%20frontier%22&hl=en-US&gl=US&ceid=US:en',
};
for (const [n, u] of Object.entries(TABLE)) ok(urlOf(n) === u, `${n} → ${u.slice(0, 70)}`);
ok(/^https:\/\/api\.foxsports\.com\/v2\/content\/optimized-rss\?partnerKey=[A-Za-z0-9]+&size=30$/.test(urlOf('Fox Sports') || ''), 'Fox Sports → official All Headlines feed (partnerKey=***, size=30)');
ok(!/mergeFallbackUrl/.test(entry('Data Center Frontier')), 'Data Center Frontier: dead /feed/ dropped (its fallback is now the primary)');
ok(/fallbackUrl:'https:\/\/news\.google\.com[^']*horseracingnation/.test(entry('Horse Race Nation')), 'Horse Race Nation keeps its Google News fallback');
for (const n of ['EIA Today in Energy', 'ESPN', 'Axios', 'VentureBeat', 'Hydrocarbon Processing']) ok(!!urlOf(n), `${n} unchanged/present`);
ok(/note:'blocked-by-publisher'/.test(entry('247Sports')) && /note:'no-public-feed'/.test(entry('Watcher Guru')), '247Sports blocked-by-publisher, Watcher Guru no-public-feed (both stay on fallback)');
const src = ['src/App.jsx', 'src/modules/ranking/rank.js', 'src/modules/feeds-migrate/ah.js'].map(p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8')).join('\n');
ok(!/name:'Axios Markets'|'Axios Markets'[,\]]/.test(src), 'no source list references "Axios Markets"');
const names = [...app.slice(app.indexOf('const DEFAULT_FEEDS'), app.indexOf('const DEFAULT_TEAMS')).matchAll(/\{ name:'([^']+)'/g)].length;
console.log(`  DEFAULT_FEEDS entries: ${names} (R26: −1, Axios Markets)`);
// saved-feeds migration (by NAME, idempotent)
const defaults = { sports: [{ name: 'Sports Illustrated', url: TABLE['Sports Illustrated'] }], bloom: [{ name: 'Data Center Frontier', url: TABLE['Data Center Frontier'] }], business: [{ name: 'Axios', url: 'https://api.axios.com/feed/' }] };
const saved = { sports: [{ name: 'Sports Illustrated', url: 'https://www.si.com/rss/si_topstories.rss', on: true }], bloom: [{ name: 'Data Center Frontier', url: 'https://www.datacenterfrontier.com/feed/', mergeFallbackUrl: 'x', on: true }], business: [{ name: 'Axios Markets', url: 'https://api.axios.com/feed/business' }, { name: 'Axios', url: 'https://api.axios.com/feed/' }] };
const r = migrateFeedsR26(saved, defaults);
ok(r.changed && r.feeds.sports[0].url === TABLE['Sports Illustrated'] && r.feeds.sports[0].on === true, 'saved SI url migrated by name, user toggles kept');
ok(r.feeds.business.length === 1 && r.feeds.business[0].name === 'Axios', 'saved Axios Markets removed, Axios kept');
ok(!('mergeFallbackUrl' in r.feeds.bloom[0]), 'saved DCF dead-merge dropped');
ok(!migrateFeedsR26(r.feeds, defaults).changed, 'idempotent');
ok(redactFeedUrl('https://api.foxsports.com/v2/content/optimized-rss?partnerKey=ABC123&size=30') === 'https://api.foxsports.com/v2/content/optimized-rss?partnerKey=***&size=30', 'partnerKey is redacted for display');
const ov = readFileSync(new URL('../../src/modules/debug/overlay.jsx', import.meta.url), 'utf8');
ok(/partnerKey\(\?:=\|%3D\)/.test(ov), 'debug report redacts partnerKey');
console.log(fail ? `\n${fail} FAILED` : '\nALL PASS'); process.exit(fail ? 1 : 0);
