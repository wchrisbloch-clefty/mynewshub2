// api/extract.js — "clean text from any URL" extraction endpoint (AI2).
//
// Thin dispatcher over lib/article-text.js (the resolver CHAIN lives there, pure + tested;
// no new api/ file — the 12-function cap is full). This file only supplies the real network
// fetchers, the Firecrawl budget guard, the in-memory telemetry ring, and the YouTube path.
//
// GET /api/extract?url=<url>[&kind=article|youtube|podcast][&rss=<preview text>]
//   -> 200 { text, title, source, kind, chars, reason, via, excerpt }     (reason ∈ lib REASONS)
//   -> 200 { error, reason, kind }                                        when only excerpt/none
// Never 500s. Reason codes (closed list) tell the client WHY, so it renders honest, reason-
// specific copy instead of a generic "full text unavailable". Cached ~10min/url in memory.
// Never logs article text or any key.

process.noDeprecation = true;

// ADD-1: the resolver chain (direct + retry + AMP + Firecrawl 20s) can exceed Vercel's default 10s
// function limit, which would kill the function before Firecrawl returns. Raise the limit and bound
// the chain with a deadline below it so it always returns a labelled result.
export const config = { maxDuration: 30 };
const CHAIN_DEADLINE_MS = 26000;

import { resolveArticleText, makeRing, MIN_OK, MAX_CHARS } from '../lib/article-text.js';
import { makePersistentBudget } from '../lib/fc-budget.js';
import { isSafeHttpUrl, safeFetch } from '../lib/url-guard.js';
import { neverFetch } from '../lib/link-kind.js';
import { supabaseDebugStatus } from '../lib/supabase-env.js';
import { webSearchDebug } from '../lib/search-web.js';
import { fetchTextGuarded } from '../lib/guarded-fetch.js'; // AQ4: head fetch for og:image (SSRF guard + byte cap)
import { makeThrottle, clientIp } from '../lib/search-guard.js'; // AQ4: per-IP og throttle

// AQ4 — og:image ENRICHMENT. Fetches only the page head (≤100 KB) via the guarded fetch (manual
// redirect loop re-running isSafeHttpUrl each hop + the byte cap), parses og:image / twitter:image,
// resolves relative URLs, returns HTTPS only. Never Firecrawl, never proxies image bytes. Cached in a
// warm-instance map (1h) + per-IP throttled. Google-News redirect links are skipped (they are not the
// real article). This is a new MODE on the existing endpoint — zero new api/ files.
const _ogCache = new Map();
const OG_TTL = 60 * 60e3;
const _ogThrottle = makeThrottle(120, 10 * 60e3); // 120 head fetches / 10 min / IP
export function parseOgImage(html, base) {
  const h = String(html || '');
  const pick = (re) => { const m = h.match(re); return m ? m[1] : ''; };
  let img = pick(/<meta[^>]+property=["']og:image(?::url)?["'][^>]+content=["']([^"']+)["']/i)
    || pick(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image(?::url)?["']/i)
    || pick(/<meta[^>]+name=["']twitter:image(?::src)?["'][^>]+content=["']([^"']+)["']/i)
    || pick(/<meta[^>]+content=["']([^"']+)["'][^>]+name=["']twitter:image(?::src)?["']/i);
  if (!img) return '';
  try { img = new URL(img.trim(), base).href; } catch { return ''; }
  return /^https:\/\//i.test(img) ? img : ''; // https only (after resolving relative URLs)
}

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36';
const ARTICLE_HEADERS = {
  'User-Agent': UA,
  'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
  'Accept-Language': 'en-US,en;q=0.9',
};
const hostOf = u => { try { return new URL(u).host.replace(/^www\./, ''); } catch { return ''; } };
const cache = new Map(); // url -> { at, data }
const TTL = 24 * 60 * 60 * 1000; // AI2: successful extracts cached 24h server-side (by url)

// Shared across warm invocations of this lambda instance.
const RING = makeRing(200);
// ADD-9: PERSISTENT Firecrawl budget — day cap 25, month soft cap 600 — stored in Supabase so the cap
// holds across lambda instances (was makeBudget(40) in function memory, i.e. 40/day PER instance).
// Falls back to in-memory automatically if Supabase is unconfigured or any call fails.
const BUDGET = makePersistentBudget();
const firecrawlOn = () => !!process.env.FIRECRAWL_API_KEY;

function decodeEntities(s = '') {
  return String(s)
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => { try { return String.fromCodePoint(parseInt(h, 16)); } catch { return _; } })
    .replace(/&#(\d+);/g, (_, d) => { try { return String.fromCodePoint(parseInt(d, 10)); } catch { return _; } })
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
}

const youtubeId = (url) => {
  const m = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  return m ? m[1] : null;
};

// Real fetcher handed to the resolver. NEVER throws: a thrown fetch becomes status 0 so the
// chain classifies it as timeout/upstream-error rather than crashing.
const _refused = new Set(); // R106: links that lead somewhere we never open (LinkedIn, Instagram, an internal address): not handed to Firecrawl either
async function doFetch(url, { timeout = 8000 } = {}) {
  try {
    // ADD-8 review: SSRF-safe — http/https only, no internal/metadata hosts, each redirect re-checked,
    // hops capped at 5. An unsafe URL/hop throws here and is reported as status 0 (upstream-error).
    const r = await safeFetch(url, { headers: ARTICLE_HEADERS, signal: AbortSignal.timeout(timeout) });
    const contentType = r.headers.get('content-type') || '';
    let text = '';
    if (r.ok && /html|xml|text/i.test(contentType)) text = await r.text().catch(() => '');
    else if (r.ok && !contentType) text = await r.text().catch(() => '');
    return { status: r.status, text, finalUrl: r.url || url, contentType, timedOut: false };
  } catch (err) {
    const timedOut = err?.name === 'TimeoutError' || err?.name === 'AbortError';
    if (err?.code === 'blocked-url') { if (_refused.size > 500) _refused.clear(); _refused.add(url); }
    return { status: 0, text: '', finalUrl: url, contentType: '', timedOut };
  }
}

// Firecrawl markdown scrape (reuses FIRECRAWL_API_KEY; same base as lib/voices). Honors the chain
// deadline. ADD-6: returns a STRUCTURED, sanitized result so a non-200 (402 credits / 401 / 429 / …)
// is reported as itself, never swallowed into "too-short". NEVER returns the key or request headers.
// Verified against docs.firecrawl.dev/api-reference/endpoint/scrape: POST /v2/scrape, Bearer auth,
// body { url, onlyMainContent, formats:["markdown"] }, markdown at data.markdown.
async function fcScrape(url, deadline) {
  const key = process.env.FIRECRAWL_API_KEY;
  if (!key) return { ok: false, status: 0, errCode: 'no-key', markdown: '', mdLen: 0, bytes: 0, ms: 0 };
  if (!isSafeHttpUrl(url) || neverFetch(url) || _refused.has(url)) return { ok: false, status: 0, errCode: 'blocked-url', markdown: '', mdLen: 0, bytes: 0, ms: 0 }; // ADD-8 review: never hand an internal URL to Firecrawl
  const budget = deadline ? Math.max(2000, Math.min(20000, deadline - Date.now())) : 20000;
  const t0 = Date.now();
  let r;
  try {
    r = await fetch('https://api.firecrawl.dev/v2/scrape', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({ url, onlyMainContent: true, formats: ['markdown'] }),
      signal: AbortSignal.timeout(budget),
    });
  } catch (e) {
    const timedOut = e?.name === 'TimeoutError' || e?.name === 'AbortError';
    return { ok: false, status: 0, errCode: timedOut ? 'timeout' : 'network', markdown: '', mdLen: 0, bytes: 0, ms: Date.now() - t0 };
  }
  const ms = Date.now() - t0;
  const bodyText = await r.text().catch(() => '');
  const bytes = bodyText.length;
  let d = null; try { d = JSON.parse(bodyText); } catch { /* non-JSON error body */ }
  if (!r.ok || (d && d.success === false)) {
    const map = { 402: 'insufficient-credits', 401: 'unauthorized', 403: 'forbidden', 404: 'not-found', 429: 'rate-limited', 408: 'timeout', 500: 'server-error' };
    const errCode = map[r.status] || (d && d.error ? String(d.error).toLowerCase().replace(/[^a-z0-9 .-]/g, '').trim().replace(/\s+/g, '-').slice(0, 40) : `http-${r.status}`);
    return { ok: false, status: r.status, errCode, markdown: '', mdLen: 0, bytes, ms };
  }
  const md = d?.data?.markdown || d?.markdown || '';
  const title = d?.data?.metadata?.title || d?.metadata?.title || '';
  return { ok: true, status: 200, errCode: '', markdown: String(md), mdLen: String(md).length, bytes, ms, title };
}

// ── YouTube captions path (unchanged behavior; mapped to reason codes) ──
async function fetchText(url, timeout = 9000) {
  const r = await safeFetch(url, { headers: ARTICLE_HEADERS, signal: AbortSignal.timeout(timeout) }); // ADD-8 review: SSRF-safe
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.text();
}
async function extractYouTube(id) {
  const watch = await fetchText(`https://www.youtube.com/watch?v=${id}&hl=en`);
  const titleM = watch.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i);
  const title = titleM ? decodeEntities(titleM[1]) : '';
  const pr = watch.match(/ytInitialPlayerResponse\s*=\s*(\{[\s\S]*?\})\s*;\s*(?:var|<\/script>)/);
  if (!pr) return { error: 'no-transcript', title };
  let tracks;
  try { tracks = JSON.parse(pr[1])?.captions?.playerCaptionsTracklistRenderer?.captionTracks; } catch { tracks = null; }
  if (!tracks || !tracks.length) return { error: 'no-transcript', title };
  const track = tracks.find(t => (t.languageCode || '').startsWith('en')) || tracks[0];
  let xml;
  try { xml = await fetchText(track.baseUrl); } catch { return { error: 'no-transcript', title }; }
  const lines = [...xml.matchAll(/<text[^>]*>([\s\S]*?)<\/text>/g)].map(m => decodeEntities(m[1].replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim()).filter(Boolean);
  let text = lines.join(' ');
  if (text.length > MAX_CHARS) text = text.slice(0, MAX_CHARS);
  return { title, text };
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 's-maxage=600, stale-while-revalidate=1200');
  const url = (req.query.url || '').toString();
  const rssText = (req.query.rss || '').toString();
  // ADD-9: ?nofc=1 suppresses Firecrawl for THIS request only (used by the debug Test button's
  // ≤1-per-10-min throttle) — the resolver then stops at the excerpt step, spending no credit.
  const noFirecrawl = /^(1|true|yes)$/i.test((req.query.nofc || '').toString());
  if (!url) return res.status(200).json({ error: 'no-url', reason: 'too-short' });
  // ADD-8 review: refuse an unsafe target up front (non-http(s), >2000 chars, localhost/private/
  // link-local/metadata host). A YouTube id still parses from the raw URL below, so reject only when
  // it is neither a safe http(s) URL nor a recognizable YouTube link.
  if (neverFetch(url) || (!isSafeHttpUrl(url) && !youtubeId(url))) return res.status(200).json({ error: 'blocked-url', reason: 'upstream-error', kind: req.query.kind || 'article' });

  // AQ4: og:image enrichment mode. ?og=1 → { image } (HTTPS, resolved) or ''.
  if (/^(1|true|yes)$/i.test((req.query.og || '').toString())) {
    const ckOg = url.toLowerCase();
    // AR1: match on the parsed HOST — the old /(^|\.)news\.google\.com/ never matched a real
    // "https://news.google.com/…" URL (the host is preceded by "//", not "." or start), so every
    // Google-News link fell through to a doomed fetch instead of being skipped.
    if (!/^https:\/\//i.test(url) || /(^|\.)news\.google\.com$/i.test(hostOf(url))) return res.status(200).json({ image: '', skip: 'gnews-or-insecure' });
    const cachedOg = _ogCache.get(ckOg);
    if (cachedOg && Date.now() - cachedOg.at < OG_TTL) return res.status(200).json({ image: cachedOg.v, cached: true });
    try {
      // AR1: the throttle check lives INSIDE the try so an undefined-function bug (the AQ4 crash:
      // _ogThrottle was called as a function, not _ogThrottle.allow) can never 500 — it degrades to image:''.
      if (!_ogThrottle.allow(clientIp(req.headers || {}))) return res.status(200).json({ image: '', throttled: true });
      // T5: stream only the <head> (stop at </head> or 100 KB, whichever first) so a large article
      // page never fails as "too-large" — og:image/twitter:image live in the head.
      const r = await fetchTextGuarded(url, { headers: ARTICLE_HEADERS, timeoutMs: 6000, maxBytes: 100 * 1024, stopAt: '</head>' });
      if (!r.ok) { _ogCache.set(ckOg, { at: Date.now(), v: '' }); return res.status(200).json({ image: '', err: r.err || ('http-' + r.status) }); }
      const img = parseOgImage(r.text, url);
      _ogCache.set(ckOg, { at: Date.now(), v: img });
      return res.status(200).json({ image: img });
    } catch { return res.status(200).json({ image: '' }); }
  }

  const ck = url.toLowerCase();
  const hit = cache.get(ck);
  if (hit && Date.now() - hit.at < TTL) return res.status(200).json(hit.data);

  const ytId = youtubeId(url);
  const kind = ytId ? 'youtube' : (req.query.kind || 'article');
  const started = Date.now();
  let data;

  if (ytId) {
    try {
      const r = await extractYouTube(ytId);
      if (r.error || (r.text || '').length < MIN_OK) data = { error: 'no-transcript', reason: 'js-only', kind, title: r.title || '' };
      else data = { text: r.text, title: r.title, source: 'YouTube', kind, chars: r.text.length, reason: 'ok', via: 'captions', excerpt: false };
    } catch { data = { error: 'no-transcript', reason: 'upstream-error', kind }; }
  } else {
    const r = await resolveArticleText({ url, kind, rssText, doFetch, fcScrape, budget: BUDGET, firecrawlOn: firecrawlOn() && !noFirecrawl, deadline: Date.now() + CHAIN_DEADLINE_MS });
    // ADD-1: carry steps[] + firecrawl status on EVERY branch — including the empty-text failure that
    // previously returned a bare {error} with no via/steps, so the report can show which steps ran.
    const common = { reason: r.reason, kind, source: r.source, title: r.title || '', steps: r.steps || [], firecrawl: r.firecrawl || 'n/a' };
    if (r.text && !r.excerpt) data = { ...common, text: r.text, chars: r.chars, via: r.via, excerpt: false };
    else if (r.text && r.excerpt) data = { ...common, text: r.text, chars: r.chars, via: 'excerpt', excerpt: true };
    else data = { ...common, error: 'too-short', chars: 0, via: r.via || 'none', excerpt: true };
  }

  const ms = Date.now() - started;
  // Telemetry: record WHAT happened, never the text or any key.
  RING.push({ domain: hostOf(url), via: data.via || '', status: data.reason === 'ok' ? 200 : 0, reason: data.reason || 'upstream-error', bytes: 0, chars: data.chars || 0, ms });
  data.ms = ms;
  data.telemetry = RING.summary(); // mirror to client (no new endpoint)
  // `firecrawl` already reflects ran|skipped(no-key|budget|deadline); add the day's budget state.
  if (data.firecrawl == null) data.firecrawl = firecrawlOn() ? 'n/a' : 'skipped(no-key)';
  // ADD-9: day + month credits used so far, read from persistent storage (in-memory fallback inside).
  data.firecrawlBudget = firecrawlOn() ? await BUDGET.state() : { off: true };
  // AJ5: report-safe Supabase status (booleans + matched variable NAMES only — never a key value).
  data.supabase = supabaseDebugStatus();
  // R4: report-safe web-search status (provider keys present?, web cap used/left, persistent?). No keys.
  try { data.webSearch = await webSearchDebug(); } catch { data.webSearch = null; }

  // Only cache a real success (never cache excerpt/failure — it may recover later).
  // AJ5: never cache the supabase status onto a long-lived entry (it's env state, not article data).
  if (data.reason === 'ok' && !data.excerpt) cache.set(ck, { at: Date.now(), data: { ...data, supabase: undefined, webSearch: undefined } });
  return res.status(200).json(data);
}
