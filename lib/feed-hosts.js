// AR3 — ONE table of per-host feed policy, read by BOTH the server fetch path (api/feed.js) and the
// client source-health UI (src/App.jsx), so the fetcher and the banner never disagree.
//
//   HEADERS  — per-host request-header overrides for publishers that 403/406 a generic client. The
//              batch already sends a real browser UA + a broad Accept, so a Referer is the usual
//              extra. (Datacenter-IP blocks are not fixable with headers; those hosts go to RETIRED.)
//   BACKOFF  — the minimum negative-cache backoff (ms) for a rate-limited host (429). Content keeps
//              flowing from the last-good cache + the Google-News fallback; no retry storm.
//   RETIRED  — chronic-dead / relocated feeds in the Dec-2026 production logs with no verified
//              replacement yet (this session's network cannot reach publisher hosts to re-verify —
//              see the PR's NEEDS-CB table). They are HIDDEN from the "N sources unavailable" COUNT
//              and shown as "retired" in the health sheet, so the banner reflects only real, recent
//              failures. Nothing is deleted — CB flips a host out of RETIRED once its feed is fixed.

const norm = h => (h || '').toLowerCase().replace(/^www\./, '');
export function feedHost(u) { try { return norm(new URL(u).host); } catch { return ''; } }

export const EIA_UA = 'MyNewsHub/1.0 (personal news reader)'; // R27
const HEADERS = {
  'theguardian.com': { Referer: 'https://www.theguardian.com/' },
  '247sports.com':   { Referer: 'https://247sports.com/' },
  'buzzfeed.com':    { Referer: 'https://www.buzzfeed.com/' },
  // R27 (HYPOTHESIS): EIA 403s Vercel production while the feed is valid. Identify honestly — a
  // descriptive UA and an RSS-first Accept — instead of the browser UA. Scoped to eia.gov so every
  // other host keeps the headers it fetches with today (the browser UA was adopted because publishers
  // blocked bot UAs "across the board"; switching ALL feeds is NEEDS-CB). The fallback stays.
  'eia.gov':         { 'User-Agent': EIA_UA, Accept: 'application/rss+xml, application/xml;q=0.9, */*;q=0.8' },
};

// 429-rate-limited hosts (VentureBeat verified live-reachable Dec 2026, so it is throttled, not dead).
// news.google.com search sources (e.g. The Buzz Magazines) 429 under load — back off per host.
const BACKOFF = { 'venturebeat.com': 15 * 60e3, 'news.google.com': 10 * 60e3 };

// S5: per-host fetch-timeout overrides. A chronically-slow feed must not hold up its whole category
// batch (hnrss.org took ~7.3s, so Tech's queueMs hit ~11.7s). Cap it at 3s; on timeout the source
// falls back to its last-good cache + the Google-News fallback.
const TIMEOUT_MS = { 'hnrss.org': 3000 };
export function hostTimeoutMs(url) { return TIMEOUT_MS[feedHost(url)] || 0; }

const RETIRED = new Set([
  // T4: bleacherreport.com un-retired — the source now uses feeds.bleacherreport.com/articles
  // (verified 704 items with title/link/pubDate/media). feedHost(new url) = feeds.bleacherreport.com,
  // which was never in RETIRED; the old articles/feed host is dropped here too.
  'datacenterfrontier.com',   // /feed/ → 404 (verified via Firecrawl, Dec 2026)
  // R26: si.com (/feed), golfmonthly.com (/feeds.xml) and bloodhorse.com (/horse-racing/feeds/news/all-news) un-retired —
  // booth-verified live feeds; a failure there must count as unavailable again, not hide as retired.
  'hydrocarbonprocessing.com',// /rss → 0 items
  'horseracenation.com',      // /feed/ → fetch failed
  'finance.yahoo.com',        // rss deprecated → 404
  'api.axios.com',            // → 404 (no public RSS)
]);

// Per-host header overrides merged onto the base feed headers (browser UA + broad Accept).
export function feedHeaders(url, base = {}) { const o = HEADERS[feedHost(url)]; return o ? { ...base, ...o } : base; }
// Minimum backoff for a rate-limited host, else 0.
export function hostBackoffMs(url) { return BACKOFF[feedHost(url)] || 0; }
// Is this feed retired (chronic-dead) — hidden from the unavailable count, shown as "retired".
export function isRetiredFeed(url) { return RETIRED.has(feedHost(url)); }
export const RETIRED_FEED_HOSTS = RETIRED;
