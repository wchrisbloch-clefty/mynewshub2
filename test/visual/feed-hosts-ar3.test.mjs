// AR3 — per-host feed policy: header overrides (403/406), 429 backoff, and the retired set that is
// hidden from the "N sources unavailable" count.
import { feedHost, feedHeaders, hostBackoffMs, isRetiredFeed, hostTimeoutMs } from '../../lib/feed-hosts.js';

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL:', m); } };
const BASE = { 'User-Agent': 'UA', Accept: 'x' };

// host normalization
ok(feedHost('https://www.theguardian.com/us/rss') === 'theguardian.com', 'feedHost strips www + lowercases');
ok(feedHost('not a url') === '', 'feedHost bad input → ""');

// header overrides merge a Referer for the 403/406 publishers, passthrough otherwise
ok(feedHeaders('https://www.theguardian.com/us/rss', BASE).Referer === 'https://www.theguardian.com/', 'guardian → Referer override');
ok(feedHeaders('https://247sports.com/x/Feeds/', BASE).Referer === 'https://247sports.com/', '247sports → Referer override');
ok(feedHeaders('https://www.buzzfeed.com/celebrity.xml', BASE).Referer === 'https://www.buzzfeed.com/', 'buzzfeed → Referer override');
ok(feedHeaders('https://www.theguardian.com/us/rss', BASE)['User-Agent'] === 'UA', 'override keeps the base UA');
ok(!('Referer' in feedHeaders('https://example.com/feed', BASE)), 'unlisted host → no override (base unchanged)');

// 429 backoff
ok(hostBackoffMs('https://venturebeat.com/feed/') === 15 * 60e3, 'venturebeat → 15-min backoff (verified live-429, not dead)');
ok(hostBackoffMs('https://example.com/feed') === 0, 'unlisted host → 0 backoff');

// S5: per-host timeout cap (slow HN feed) + gnews-search 429 backoff
ok(hostTimeoutMs('https://hnrss.org/frontpage') === 3000, 'hnrss.org → 3s timeout cap (was holding Tech batch ~7.3s)');
ok(hostTimeoutMs('https://example.com/feed') === 0, 'unlisted host → no timeout override (uses batch default)');
ok(hostBackoffMs('https://news.google.com/rss/search?q=x') === 10 * 60e3, 'news.google.com search → 10-min 429 backoff');

// retired set (hidden from the unavailable count; a failing retired feed shows "retired", not "down")
for (const h of ['https://www.datacenterfrontier.com/feed/', 'https://horseracenation.com/feed/'])
  ok(isRetiredFeed(h) === true, `retired: ${feedHost(h)}`);
// R26: SI / Golf Monthly / BloodHorse moved to booth-verified live feeds — no longer retired.
for (const h of ['https://www.si.com/feed', 'https://www.golfmonthly.com/feeds.xml', 'https://www.bloodhorse.com/horse-racing/feeds/news/all-news']) ok(isRetiredFeed(h) === false, `un-retired: ${h}`);
// T4: Bleacher Report un-retired — it now uses the live feeds.bleacherreport.com/articles feed.
ok(isRetiredFeed('https://feeds.bleacherreport.com/articles') === false, 'bleacher report (new feed) not retired');
ok(isRetiredFeed('https://www.nytimes.com/rss') === false, 'nytimes not retired');
ok(isRetiredFeed('https://venturebeat.com/feed/') === false, 'venturebeat not retired (it is throttled, not dead)');

console.log(`\nFEED-HOSTS-AR3 — ${fail} failures, ${pass} passed`);
console.log(fail ? 'FAIL' : 'ALL PASS');
process.exit(fail ? 1 : 0);
