// R28 — stop doomed feed requests. Booth (Vercel runtime errors, Dec 21 ~14:15Z): eia.gov 403 ×43 (R27's
// honest headers did not help — EIA blocks datacenter requests), 247sports.com 406 ×44. Publisher-blocked
// sources never request their primary: straight to the existing fallback, or unavailable with no network.
import { loadFeeds, loadBlocked, blockedReason, gnewsFallback } from '../../src/modules/feed-fetch/index.js';
import { feedHeaders, EIA_UA } from '../../lib/feed-hosts.js';
import { sourceStatus, unavailableCount } from '../../src/modules/source-health/status.js';
import { readFileSync } from 'node:fs';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const EIA = { name: 'EIA Today in Energy', url: 'https://www.eia.gov/rss/todayinenergy.xml', on: true };
const S247 = { name: '247Sports', url: 'https://247sports.com/Page/College-Sports-News-and-Recruiting-100021/Feeds/', on: true };
const WG = { name: 'Watcher Guru', url: 'https://news.google.com/rss/search?q=when:2d%20site:watcherguru.com&hl=en-US&gl=US&ceid=US:en', on: true };
const NOFB = { name: 'X', url: 'https://x.example/rss', blocked: 'publisher', blockedReason: 'test' };
const CNBC = { name: 'CNBC Energy', url: 'https://www.cnbc.com/id/19836768/device/rss/rss.html', on: true };
const asked = [];
const doFetch = async u => { asked.push(u); return { items: /news\.google\.com/.test(u) ? [{ title: 'via GN', link: u }] : [{ title: 'primary', link: u }], status: 200 }; };
const batch = async urls => { asked.push(...urls); return new Map(urls.map(u => [u, { items: [{ title: 'p', link: u }], status: 200 }])); };
const out = await loadFeeds([EIA, S247, WG, CNBC], { doFetch, batch, gnews: gnewsFallback, section: 'bloom' });
console.log('  asked:', asked.join(' | ')); ok(!asked.some(u => /^https?:\/\/(www\.)?(eia\.gov|247sports\.com)\//.test(u)), `primary never requested for flagged sources (asked: ${asked.length})`);
ok(asked.includes(gnewsFallback(EIA.url)) && asked.includes(gnewsFallback(S247.url)), 'their Google News fallback is requested instead');
ok(asked.includes(WG.url), 'Watcher Guru: its primary IS already the Google News fallback → that is what is requested');
for (const f of [EIA, S247, WG]) { const r = out.get(f); ok(r && r.primarySkipped === true && r.usedFallback === true && r.items.length && /./.test(r.blockedReason), `${f.name}: primarySkipped, fallbackUsed, items via fallback, reason "${r && r.blockedReason}"`); }
ok(out.get(EIA).blockedReason === 'blocks datacenter requests' && out.get(WG).blockedReason === 'no public feed', 'reason texts as specified');
ok(asked.includes(CNBC.url) && !out.get(CNBC).primarySkipped, 'other sources unchanged (primary fetched)');
// no fallback → unavailable, no network call
asked.length = 0;
const nf = (await loadBlocked([NOFB], { doFetch, gnews: () => '' })).get(NOFB);
ok(asked.length === 0 && nf.items.length === 0 && nf.primarySkipped && /^blocked-by-publisher: test$/.test(nf.reason), 'no fallback → unavailable with the reason, NO network call');
// pill: delivering via fallback is not unavailable; a failed fallback is
const okRow = { status: sourceStatus({ okFresh: true }) };
const failed = (await loadBlocked([EIA], { doFetch: async () => ({ items: [] }), gnews: gnewsFallback })).get(EIA);
const badRow = { status: sourceStatus({ okFresh: false, reason: failed.reason, status: failed.status }) };
ok(unavailableCount([okRow]) === 0, 'pill: a blocked source delivering via fallback is NOT unavailable');
// R60 (CB decision): a no-public-feed source whose fallback also fails is LIMITED — Sources page detail only, never the header chip.
ok(badRow.status === 'limited' && unavailableCount([badRow]) === 0, `pill: a blocked source whose fallback fails is limited, not counted (${badRow.status})`);
// headers: EIA keeps R27 headers on any request that still reaches eia.gov; others unchanged
ok(feedHeaders(EIA.url, { 'User-Agent': 'Mozilla' })['User-Agent'] === EIA_UA, 'EIA keeps the R27 headers');
ok(feedHeaders(CNBC.url, { 'User-Agent': 'Mozilla' })['User-Agent'] === 'Mozilla', 'other hosts unchanged');
ok(blockedReason({ name: 'EIA Today in Energy' }) && blockedReason({ name: '247Sports' }) && blockedReason({ name: 'Watcher Guru' }) && !blockedReason({ name: 'VentureBeat' }) && !blockedReason({ name: 'Hydrocarbon Processing' }), 'flag by NAME (saved lists covered); VentureBeat / Hydrocarbon untouched');
const app = readFileSync(new URL('../../src/App.jsx', import.meta.url), 'utf8');
const log = readFileSync(new URL('../../src/modules/debug/app-log.js', import.meta.url), 'utf8'); // R181: the rows are put together there
ok(/srcDbg\.push\(\[f, name, 0, byFeed\.get\(f\)/.test(app) && /primarySkipped: ps \|\| undefined/.test(log) && /blocked-by-publisher: \$\{/.test(log), 'debug report rows carry primarySkipped + blocked-by-publisher reason');
ok(/fetchRSS\(f\.url,f\.fallbackUrl,f\.mergeFallbackUrl,f\)/.test(app), 'background poll path honours the flag too');
console.log(fail ? `\n${fail} FAILED` : '\nALL PASS'); process.exit(fail ? 1 : 0);
