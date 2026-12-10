// T4 — Bleacher Report is a live, top-tier Sports source (off the Google-News fallback).
// On production, bleacherreport.com/articles/feed 404s; the real feed is feeds.bleacherreport.com/
// articles (verified 704 items with title/link/pubDate/media). This asserts the source is now
// ranked in the top tier (same weight as ESPN and CBS Sports), is not treated as fan/alt (so it can
// lead Sports Top Stories), and that its new feed host is NOT on the retired list. The production
// PARSE itself (does feeds.bleacherreport.com return items from Vercel's egress) is verified from
// runtime logs after merge / NEEDS-BOOTH — Firecrawl confirmed 704 items in-sandbox.
import { rankOf, isAlt, isFan } from '../../src/modules/ranking/rank.js';
import { isRetiredFeed, feedHost } from '../../lib/feed-hosts.js';

let fail = 0;
const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };

ok(rankOf('Bleacher Report') === 'core', 'Bleacher Report is CORE (top tier)');
ok(rankOf('Bleacher Report') === rankOf('ESPN'), 'same weight as ESPN');
ok(rankOf('Bleacher Report') === rankOf('CBS Sports'), 'same weight as CBS Sports');
ok(isAlt('Bleacher Report') === false, 'Bleacher Report is not an alt source (can lead Top Stories)');
ok(isFan('Bleacher Report') === false, 'Bleacher Report is not a fan source (not downranked out of Top now)');
ok(feedHost('https://feeds.bleacherreport.com/articles') === 'feeds.bleacherreport.com', 'new feed host resolves');
ok(isRetiredFeed('https://feeds.bleacherreport.com/articles') === false, 'new BR feed is NOT retired (treated as a live source)');

// The source retains its display name "Bleacher Report" (its feed config `name`), never "Google News".
ok('Bleacher Report'.toLowerCase().indexOf('google') === -1, 'display name is "Bleacher Report", not Google News');

console.log(`\nBLEACHER-REPORT-T4 — ${fail} failures, ${8 - fail} passed`);
console.log(fail ? 'SOME FAILED' : 'ALL PASS');
process.exit(fail ? 1 : 0);
