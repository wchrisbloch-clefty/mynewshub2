// api/feed.js — Vercel serverless RSS/news proxy.
//
// Fetches + parses feeds server-side (keeps any key off the client) and returns
// normalized JSON: { items, error?, status }. Fails LOUDLY: every failure is
// logged server-side with the source host + status, and the upstream status is
// returned so the client can count degraded sources. A single bad feed can never
// throw the request — parsing is guarded.

// Suppress Node/undici internal deprecation warnings (e.g. [DEP0169] url.parse()
// emitted by fetch/redirect handling) — they flood the serverless logs as "errors"
// but come from the runtime, not our code.
process.noDeprecation = true;

import { stripPublisherSuffix, realDesc, viaTechmeme, bracketOutlet, noBracket } from '../lib/titles.js'; // ADD-7.8: strip " - <Publisher>" from GNews titles
import { isSafeHttpUrl } from '../lib/url-guard.js'; // AN6: SSRF-guard every batched URL
import { fetchTextGuarded } from '../lib/guarded-fetch.js'; // AO1: manual-redirect SSRF guard + 2MB body cap
import { makeThrottle, clientIp } from '../lib/search-guard.js'; // AN6: per-IP batch throttle (as discover)
import { askGoogle, isGoogle } from '../lib/google-news.js'; // R135
import { dated } from '../lib/url-date.js'; // R118
import { feedHeaders, hostTimeoutMs } from '../lib/feed-hosts.js'; // AR3/S5: per-host header overrides + timeout caps

// AN6: batch mode limits — keep one serverless invocation bounded.
const BATCH_MAX = 12;        // feeds per batch request
// AQ2: fetch the whole batch in ONE wave (concurrency == BATCH_MAX). With concurrency 6 and 12 feeds
// there were 2 waves — up to 2×6s ≈ 12s — which could overrun the serverless budget and cut off the
// tail feeds (they came back empty → "N sources unavailable"). One wave of ≤12 fits inside a single
// ~10s invocation. U5.4: the per-feed cap is 3s (was 8s) so ONE slow feed can no longer hold the whole
// batch — CB's Pop Culture batch sat at 6.8s because Variety took 3.8s. At the cap a slow feed returns
// `timeout` and the fast feeds return at once; it falls back to its last-good cache + the Google-News
// fallback and is re-fetched on the next refresh. A per-host TIMEOUT_MS override can still raise/lower
// one host. The single-url GET path keeps its own 9s budget (this cap is batch-only).
const BATCH_CONCURRENCY = 12; // one wave (== BATCH_MAX)
const BATCH_TIMEOUT = 3000;   // U5.4: per-feed, single attempt (was 8000 — one slow feed stalled the batch)
const _batchThrottle = makeThrottle(60, 10 * 60e3); // 60 batch calls / 10 min / IP (each pulls ≤12 feeds)

// A real browser UA + Accept headers. Many publishers 403 default/bot agents
// (the old "NewsBot/1.0" was being blocked across the board).
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36';
const FEED_HEADERS = {
  'User-Agent': UA,
  'Accept': 'application/rss+xml, application/atom+xml, application/xml, text/xml, */*',
  'Accept-Language': 'en-US,en;q=0.9',
};

// Decode at ingestion: full numeric + named entities so every downstream surface
// receives clean text by construction (no per-surface decoding needed).
function decodeOnce(s) {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => { try { return String.fromCodePoint(parseInt(h, 16)); } catch { return _; } })
    .replace(/&#(\d+);/g, (_, d) => { try { return String.fromCodePoint(parseInt(d, 10)); } catch { return _; } })
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&nbsp;/g, ' ')
    .replace(/&lsquo;/g, '‘').replace(/&rsquo;/g, '’').replace(/&ldquo;/g, '“').replace(/&rdquo;/g, '”')
    .replace(/&hellip;/g, '…').replace(/&mdash;/g, '—').replace(/&ndash;/g, '–')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
}
// Iterate so DOUBLE-encoded entities decode fully. A single pass decodes &amp; last,
// so `she&amp;#8217;s` only becomes `she&#8217;s` and would render raw downstream
// (this was the recurring "State of Play shows &#8217;" bug). Loop until stable.
function decodeEntities(s = '') {
  let out = String(s), prev;
  for (let i = 0; i < 3 && out !== prev; i++) { prev = out; out = decodeOnce(out); }
  return out;
}
function tag(block, name) {
  const m = block.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`, 'i'));
  return m ? decodeEntities(m[1]).replace(/<[^>]*>/g, '').trim() : '';
}
function attr(block, tagName, attrName) {
  const m = block.match(new RegExp(`<${tagName}[^>]*\\b${attrName}=["']([^"']+)["']`, 'i'));
  return m ? m[1] : '';
}
// R114: an address in a feed is written for HTML ("?w=1&amp;s=2"); decoded once, here, so a signed picture (Guardian) opens
const imgUrl = u => decodeOnce(String(u || '')).trim();
function extractImg(block) {
  let m = block.match(/<(?:media:content|media:thumbnail|enclosure)[^>]*url=["']([^"']+)["']/i);
  if (m) return imgUrl(m[1]);
  m = block.match(/<img[^>]*src=["']([^"']+)["']/i);
  return m ? imgUrl(m[1]) : '';
}
// Byline at ingestion: Atom <author><name>, WordPress <dc:creator>, or RSS <author>
// (often "email (Name)" or a bare name — never surface a raw email). Empty when none.
function extractAuthor(block) {
  const atom = block.match(/<author[^>]*>[\s\S]*?<name[^>]*>([\s\S]*?)<\/name>/i);
  if (atom) return decodeEntities(atom[1]).replace(/<[^>]*>/g, '').trim().slice(0, 80);
  const creator = tag(block, 'dc:creator');
  if (creator) return creator.slice(0, 80);
  const a = tag(block, 'author');
  if (a) { const paren = a.match(/\(([^)]+)\)/); const name = paren ? paren[1].trim() : (a.includes('@') ? '' : a); return name.slice(0, 80); }
  return '';
}
// Link resolution that survives real-world feeds:
//   1) <link>https://…</link>  (RSS)        3) <guid>https://…</guid>  (ESPN, some CMS)
//   2) <link href="…"/>        (Atom)        4) <enclosure url="…">     (podcasts)
// The old parser REQUIRED a text <link> and silently dropped every item without one —
// that was the ESPN / megaphone "200 with 0 items" bug (link lives in guid/href).
function pickLink(block) {
  const text = tag(block, 'link');
  if (/^https?:\/\//i.test(text)) return text;
  const href = attr(block, 'link', 'href');
  if (href) return href;
  const guid = tag(block, 'guid');
  if (/^https?:\/\//i.test(guid)) return guid;
  const enc = attr(block, 'enclosure', 'url');
  if (enc) return enc;
  return text || '';
}
// JSON feeds (e.g. ESPN's site.api.espn.com news API returns { articles:[…] }).
function parseJsonFeed(body) {
  let d; try { d = JSON.parse(body); } catch { return []; }
  const arr = d.items || d.entries || d.articles || (Array.isArray(d) ? d : []);
  const out = [];
  for (const it of (arr || []).slice(0, 20)) {
    const title = stripPublisherSuffix(decodeEntities(String(it.title || it.headline || '').trim()));
    if (!title) continue;
    const link = it.url || it.links?.web?.href || (typeof it.link === 'string' ? it.link : it.link?.href) || it.links?.[0]?.href || '';
    const descRaw = it.description || it.summary || it.content_text || it.content || '';
    const imgRaw = it.image?.url || it.image || (it.images && (it.images[0]?.url || it.images[0])) || it.thumbnail || '';
    const authorRaw = it.author?.name || (typeof it.author === 'string' ? it.author : '') || it.byline || (Array.isArray(it.authors) ? (it.authors[0]?.name || it.authors[0]) : '') || '';
    out.push({
      author: decodeEntities(String(authorRaw || '')).replace(/<[^>]*>/g, '').trim().slice(0, 80),
      title,
      link: String(link || ''),
      desc: realDesc(decodeEntities(String(descRaw).replace(/<[^>]*>/g, '')).replace(/\s+/g, ' ').trim().slice(0, 300)),
      pubDate: it.published || it.date_published || it.pubDate || it.updated || '',
      img: typeof imgRaw === 'string' ? imgUrl(imgRaw) : '',
      duration: '',
    });
  }
  return out;
}
export const parseFeed = (body, maxItems = 20) => dated(readFeed(body, maxItems)); // R118: no date in the feed → the one in the address
// R133: a Techmeme entry names the article it is about: its address, its outlet, and the article's own first sentence.
function techmeme(b, title) {
  const d = decodeEntities((b.match(/<description[^>]*>([\s\S]*?)<\/description>/i) || [])[1] || '');
  const at = d.match(/<A HREF="[^"]*">([^<]{2,60})<\/A>:\s*<BR>/i), art = d.match(/<B>\s*<A HREF="(https?:\/\/[^"]+)"/i); if (!at || !art) return null;
  const outlet = at[1].trim(), end = bracketOutlet(title), say = (d.split(/<\/SPAN>/i)[1] || '').replace(/<[^>]*>/g, '').replace(/^[\s\u00a0\u2014-]+/, '').replace(/\s+/g, ' ').trim();
  return { title: end && outlet.toLowerCase().startsWith(end.toLowerCase()) ? noBracket(title) : title, link: art[1], desc: realDesc(say.slice(0, 300)), pubDate: tag(b, 'pubDate'), img: extractImg(b), duration: '', author: '', outlet };
}
function readFeed(body, maxItems) {
  const s = (body || '').replace(/^﻿/, '').trimStart();
  if (s[0] === '{' || s[0] === '[') return parseJsonFeed(s);        // JSON feed
  // XML: accept RSS <item> AND Atom <entry>, in whatever order they appear.
  const blocks = [
    ...(body.match(/<item[\s\S]*?<\/item>/gi) || []),
    ...(body.match(/<entry[\s\S]*?<\/entry>/gi) || []),
  ];
  const items = [];
  for (const b of blocks.slice(0, maxItems)) {
    const title = stripPublisherSuffix(tag(b, 'title'));
    if (!title) continue;                                            // title is the only hard requirement
    const link = pickLink(b);
    const tm = viaTechmeme(link) && techmeme(b, title); if (tm) { items.push(tm); continue; } // R133
    const desc = realDesc((tag(b, 'description') || tag(b, 'summary') || tag(b, 'content')).slice(0, 300));
    const pubDate = tag(b, 'pubDate') || tag(b, 'published') || tag(b, 'updated');
    items.push({ title, link, desc, pubDate, img: extractImg(b), duration: tag(b, 'itunes:duration'), author: extractAuthor(b), ...(/^https?:\/\/news\.google\.com\//i.test(link) && tag(b, 'source') ? { outlet: tag(b, 'source').slice(0, 60) } : null) }); // R124: Google News says which outlet it is
  }
  return items;
}

const sleep = ms => new Promise(r => setTimeout(r, ms));
const hostOf = u => { try { return new URL(u).host; } catch { return u; } };

// AO1: all upstream fetches go through fetchTextGuarded — a manual redirect loop that re-runs
// isSafeHttpUrl on EVERY hop (a feed that 302s to a private/metadata/NAT64 address → err:'blocked')
// and a 2 MB streaming body cap (err:'too-large'). Fetch with retry+backoff on transient failures
// (network / 5xx / 429); permanent statuses (401/402/403/404/410) and a guard refusal stop early.
async function fetchFeed(target) {
  const backoffs = [0, 400, 1200];
  let last = { status: 0, err: 'unknown' };
  for (let i = 0; i < backoffs.length; i++) {
    if (backoffs[i]) await sleep(backoffs[i]);
    const r = await fetchTextGuarded(target, { headers: feedHeaders(target, FEED_HEADERS), timeoutMs: 9000, truncate: true });
    if (r.ok) return { ok: true, text: r.text, truncated: r.truncated };
    last = { status: r.status, err: r.err };
    if (r.err === 'blocked' || r.err === 'too-large' || [401, 402, 403, 404, 410].includes(r.status)) break; // permanent / unsafe — stop
  }
  return { ok: false, ...last };
}

// AN6: lean single-attempt guarded fetch for batch mode (the single-url GET keeps its retry/backoff).
async function fetchFeedOnce(target) {
  const r = await fetchTextGuarded(target, { headers: feedHeaders(target, FEED_HEADERS), timeoutMs: hostTimeoutMs(target) || BATCH_TIMEOUT, truncate: true });
  return r.ok ? { ok: true, text: r.text, truncated: r.truncated } : { ok: false, status: r.status, err: r.err };
}
// Bounded-concurrency map.
async function pool(items, limit, fn) {
  const out = new Array(items.length); let i = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (i < items.length) { const idx = i++; out[idx] = await fn(items[idx]); }
  }));
  return out;
}
// AN6: one batched result for a single feed url — never throws, mirrors the GET shape per feed.
// AQ2: carries `ms` (fetch duration) so the client's per-source health table can show fetchMs.
async function fetchOneBatched(target) {
  if (!isSafeHttpUrl(target)) return { url: target, items: [], error: 'blocked', status: 0, ms: 0 };
  const t0 = Date.now();
  if (isGoogle(target)) { const g = await viaGoogle(target, fetchFeedOnce); if (g.err) console.error(`[feed:batch] news.google.com ${g.items.length ? 'OLD' : 'FAIL'} status=${g.status} (${g.err})`); return { url: target, items: g.items, status: g.items.length ? 200 : g.status, ...(g.items.length ? { at: g.at, stale: g.stale, via: g.via } : { error: g.err }), ms: Date.now() - t0 }; }
  const r = await fetchFeedOnce(target);
  const ms = Date.now() - t0;
  if (!r.ok) { console.error(`[feed:batch] ${hostOf(target)} FAIL status=${r.status} (${r.err}) ${ms}ms`); return { url: target, items: [], error: r.err, status: r.status, ms }; }
  let items = [];
  // AR2: a truncated (oversized) feed keeps up to 30 of its newest complete items instead of failing.
  try { items = parseFeed(r.text, r.truncated ? 30 : 20); } catch (e) { console.error(`[feed:batch] ${hostOf(target)} PARSE-ERROR ${e?.message}`); }
  return { url: target, items, status: 200, ms, truncated: r.truncated || undefined };
}

// R135: a Google News address goes through one place: once per few minutes, a few at a time, and its last good answer when refused
const viaGoogle = (target, get) => askGoogle(target, async () => {
  const r = await get(target); if (!r.ok) return r;
  try { return { ok: true, items: parseFeed(r.text, r.truncated ? 30 : 20) }; } catch { return { ok: false, status: 0, err: 'parse' }; }
});

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');

  // ── AN6: BATCH MODE ── POST { urls:[…] } → { results:[{url, items|error, status}] }. Reduces
  // the first-load fan-out from ~147 function invocations to ≤20 (visible category in one call,
  // the rest in idle batches). url-guarded + per-IP throttled; the GET single-url mode is unchanged.
  if (req.method === 'POST') {
    let body = req.body;
    if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = null; } }
    const urls = Array.isArray(body?.urls) ? body.urls.filter(u => typeof u === 'string').slice(0, BATCH_MAX) : null;
    if (!urls || !urls.length) return res.status(400).json({ error: 'POST body must be { urls:[…] }', results: [] });
    const ip = clientIp(req.headers || {});
    if (!_batchThrottle.allow(ip)) return res.status(200).json({ results: urls.map(u => ({ url: u, items: [], error: 'throttled', status: 429 })), throttled: true });
    res.setHeader('Cache-Control', 'no-store'); // POST is per-request; the GET path keeps the CDN cache
    try {
      const results = await pool(urls, BATCH_CONCURRENCY, fetchOneBatched);
      return res.status(200).json({ results });
    } catch (err) {
      console.error(`[feed:batch] EXCEPTION ${err?.message}`);
      return res.status(200).json({ results: urls.map(u => ({ url: u, items: [], error: 'exception', status: 0 })) });
    }
  }

  const { url } = req.query;
  res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');
  if (!url) return res.status(400).json({ error: 'No url provided', items: [], status: 400 });
  const target = decodeURIComponent(url);
  const host = hostOf(target);

  try {
    if (isGoogle(target)) { // one try: asking again right after a refusal is what Google refuses
      const g = await viaGoogle(target, fetchFeedOnce); if (g.err) { res.setHeader('Cache-Control', 'no-store'); console.error(`[feed] news.google.com ${g.items.length ? 'OLD' : 'FAIL'} status=${g.status} (${g.err})`); }
      return res.status(200).json(g.items.length ? { items: g.items, status: 200, at: g.at, stale: g.stale, via: g.via } : { items: [], error: g.err, status: g.status });
    }
    const r = await fetchFeed(target);
    if (!r.ok) {
      console.error(`[feed] ${host} FAIL status=${r.status} (${r.err})`);
      // 200 to the client with the real status so it can count/report degradation;
      // the client still falls through to its own fallbacks on empty items.
      return res.status(200).json({ items: [], error: r.err, status: r.status });
    }
    let items = [];
    try { items = parseFeed(r.text, r.truncated ? 30 : 20); } // AR2: oversized feed → partial parse, not a failure
    catch (e) { console.error(`[feed] ${host} PARSE-ERROR ${e?.message}`); items = []; }
    if (!items.length) console.error(`[feed] ${host} EMPTY (0 items parsed)`);
    return res.status(200).json({ items, status: 200, truncated: r.truncated || undefined });
  } catch (err) {
    // Must never take the request down. Log + report, never 500 the client.
    console.error(`[feed] ${host} EXCEPTION ${err?.message}`);
    return res.status(200).json({ items: [], error: err?.message || 'exception', status: 0 });
  }
}
