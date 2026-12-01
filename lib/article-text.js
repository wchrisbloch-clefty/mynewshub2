// lib/article-text.js — AI2: ONE article-text resolver chain, pure + unit-tested.
//
// Every AI action (Summary, Key points, Explain, Listen, Ask) reads article body through
// this one chain. It tries cheap-to-expensive sources and STOPS at the first that yields
// >= MIN_OK clean chars, tagging the result with a reason code from a CLOSED list so the
// UI can say WHY instead of a generic "full text unavailable". It never dead-ends: when
// extraction fails it returns excerpt mode (title + whatever description exists), labelled.
//
// Design: all network goes through injected fetchers so the whole chain is testable with
// stubs and NO api/ file is added (this lib is dispatched from the existing api/extract.js).
//   doFetch(url, {timeout}) -> { status, text, finalUrl, contentType }   (never throws; status 0 = network/timeout)
//   fcScrape(url)           -> { text } | null                            (Firecrawl, optional; null when off/over budget)
//
// HARD RULES: never bypass a paywall, never log article text or any key. Firecrawl is
// budget-guarded (<= 40/day, <= 1 per URL per day) and only runs after a user taps an action.

export const MIN_OK = 600;         // "clean chars" bar for a successful extract
export const MAX_CHARS = 8000;     // token cap handed to the summarizer
const JS_ONLY_MAX = 400;           // under this from a 200 HTML page → the page needs a browser

// The closed list. Any result carries exactly one of these.
export const REASONS = [
  'ok', 'paywall', 'bot-blocked', 'js-only', 'timeout', 'not-html',
  'redirect-loop', 'too-short', 'upstream-error', 'budget-exhausted',
];

const hostOf = u => { try { return new URL(u).host.replace(/^www\./, ''); } catch { return ''; } };
const isGNews = u => /(^|\.)news\.google\.com$/i.test(hostOf(u)) || /news\.google\.com/i.test(String(u));

function decodeEntities(s = '') {
  return String(s)
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => { try { return String.fromCodePoint(parseInt(h, 16)); } catch { return _; } })
    .replace(/&#(\d+);/g, (_, d) => { try { return String.fromCodePoint(parseInt(d, 10)); } catch { return _; } })
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&nbsp;/g, ' ')
    .replace(/&lsquo;/g, '‘').replace(/&rsquo;/g, '’').replace(/&ldquo;/g, '“').replace(/&rdquo;/g, '”')
    .replace(/&hellip;/g, '…').replace(/&mdash;/g, '—').replace(/&ndash;/g, '–')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
}

// ── Readability-lite: strip chrome, prefer <article>/<main>, else <p> density ──
export function extractArticle(html) {
  let title = '';
  const tm = html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i) || html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (tm) title = decodeEntities(tm[1].trim());

  let h = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<(nav|header|footer|aside|form|figure|figcaption|noscript|iframe|svg)[\s\S]*?<\/\1>/gi, ' ');

  const container = h.match(/<article[\s\S]*?<\/article>/i) || h.match(/<main[\s\S]*?<\/main>/i);
  const scope = container ? container[0] : h;

  const parts = [];
  for (const m of scope.matchAll(/<(p|h1|h2|h3|li)[^>]*>([\s\S]*?)<\/\1>/gi)) {
    const t = decodeEntities(m[2].replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
    if (t.length > 30) parts.push(t);
  }
  let text = parts.join('\n\n');
  if (text.length > MAX_CHARS) text = text.slice(0, MAX_CHARS);
  return { title, text };
}

// Paywall detection — NEVER a bypass, only a label. Schema.org isAccessibleForFree:false
// is the publisher's own declaration; the word markers catch the common gate copy.
const PAYWALL_RE = /"isAccessibleForFree"\s*:\s*(?:false|"false"|"False")|isAccessibleForFree"\s*content=["']?[Ff]alse|(?:subscribe to (?:continue|read)|already a subscriber|this (?:article|content) is for subscribers|create a free account to (?:keep|continue) reading)/i;
export function detectPaywall(html) { return PAYWALL_RE.test(String(html || '')); }

// A truncated RSS blob ("… [+1234 chars]", "Read more", trailing "[…]") is NOT full text.
function rssIsFull(text) {
  const t = String(text || '').trim();
  if (t.length < MIN_OK) return false;
  if (/\[\s*\+?\s*\d+\s*chars?\s*\]|\[…\]|\(?read (?:more|full)|continue reading|…\s*$/i.test(t)) return false;
  return true;
}

// A GNews redirect page is a JS interstitial, not the article. Try to recover the publisher
// URL encoded in it so step (c) can extract from the real page.
export function publisherUrlFromGNews(html, finalUrl) {
  if (finalUrl && !isGNews(finalUrl)) return finalUrl; // the redirect already landed on the publisher
  const s = String(html || '');
  const m = s.match(/data-n-au=["']([^"']+)["']/i)            // Google's own attribute
    || s.match(/<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']+)["']/i)
    || s.match(/"(https?:\/\/(?!news\.google|www\.google|accounts\.google|consent\.google)[^"']+)"/i);
  const u = m && m[1];
  return (u && /^https?:\/\//i.test(u) && !isGNews(u)) ? u : '';
}

// AMP / print variants to try when a page comes back js-only or too-short.
export function ampVariants(url) {
  const out = [];
  try {
    const u = new URL(url);
    const base = `${u.origin}${u.pathname.replace(/\/$/, '')}`;
    out.push(`${base}/amp`, `${u.origin}${u.pathname}${u.search ? u.search + '&' : '?'}output=amp`,
      `${u.origin}${u.pathname}${u.search ? u.search + '&' : '?'}amp=1`, `${base}/print`);
  } catch { /* bad url */ }
  return out;
}

// Map a fetch result to a reason BEFORE extraction (status/content-type based).
function reasonForResponse(resp) {
  if (!resp || resp.status === 0) return resp && resp.timedOut ? 'timeout' : 'upstream-error';
  const s = resp.status;
  if (s === 403 || s === 429 || s === 503 || s === 401) return 'bot-blocked';
  if (s === 451) return 'paywall';
  if (s >= 500) return 'upstream-error';
  if (s >= 400) return 'upstream-error';
  const ct = String(resp.contentType || '').toLowerCase();
  if (ct && !/html|xml|text/.test(ct)) return 'not-html';
  return 'ok';
}

// ── The chain. Pure given its injected fetchers. ───────────────────────────────
// opts: { url, kind, rssText, title, doFetch, fcScrape, budget, now, firecrawlOn }
export async function resolveArticleText(opts) {
  const {
    url, kind = 'article', rssText = '', title = '',
    doFetch, fcScrape = null, budget = null, firecrawlOn = false,
  } = opts || {};

  const domain = hostOf(url);
  const finish = (text, reason, via, extra = {}) => {
    const clean = String(text || '').slice(0, MAX_CHARS);
    return { text: clean, chars: clean.length, reason, via, source: domain, title: extra.title || title || '', excerpt: !!extra.excerpt };
  };
  // Excerpt mode — never a dead end. Runs the action on title + whatever text exists.
  const excerpt = (reason) => {
    const body = String(rssText || '').trim();
    return finish(body, reason, 'excerpt', { excerpt: true });
  };

  if (!url) return excerpt('too-short');

  // (a) RSS content:encoded / description, if already full and not truncated.
  if (rssIsFull(rssText)) return finish(rssText, 'ok', 'rss');

  // (b) Direct extract, with one retry on 5xx/timeout.
  let lastReason = 'upstream-error';
  let resp = await doFetch(url, { timeout: 8000 });
  let rr = reasonForResponse(resp);
  if ((rr === 'upstream-error' || rr === 'timeout') && (resp?.status >= 500 || resp?.status === 0)) {
    resp = await doFetch(url, { timeout: 8000 }); // one retry
    rr = reasonForResponse(resp);
  }

  if (rr === 'not-html') return excerpt('not-html');
  if (rr === 'ok' && resp.text) {
    if (detectPaywall(resp.text)) return excerpt('paywall'); // label, never bypass
    const { title: t, text } = extractArticle(resp.text);
    if (text.length >= MIN_OK) return finish(text, 'ok', 'direct', { title: t });
    lastReason = text.length < JS_ONLY_MAX ? 'js-only' : 'too-short';

    // (d) AMP / print variants when js-only or too-short.
    for (const v of ampVariants(url)) {
      const vr = await doFetch(v, { timeout: 6000 });
      if (reasonForResponse(vr) === 'ok' && vr.text && !detectPaywall(vr.text)) {
        const ex = extractArticle(vr.text);
        if (ex.text.length >= MIN_OK) return finish(ex.text, 'ok', 'amp', { title: ex.title || t });
      }
    }
  } else if (rr === 'ok' && !resp.text) {
    lastReason = 'too-short';
  } else {
    lastReason = rr;
  }

  // (c) Google News redirect links: recover publisher URL, then extract from it.
  if (isGNews(url)) {
    const pub = publisherUrlFromGNews(resp && resp.text, resp && resp.finalUrl);
    if (pub) {
      const pr = await doFetch(pub, { timeout: 8000 });
      if (reasonForResponse(pr) === 'ok' && pr.text) {
        if (detectPaywall(pr.text)) return excerpt('paywall');
        const ex = extractArticle(pr.text);
        if (ex.text.length >= MIN_OK) return finish(ex.text, 'ok', 'gnews-redirect', { title: ex.title });
        lastReason = ex.text.length < JS_ONLY_MAX ? 'js-only' : 'too-short';
      }
    }
  }

  // (e) Firecrawl — only after a-d fail, only on budget, never for a paywall.
  if (lastReason !== 'paywall' && firecrawlOn && fcScrape) {
    if (budget && !budget.allow(url)) {
      // Over budget: not a dead end, fall through to excerpt but say so.
      return excerpt('budget-exhausted');
    }
    if (budget) budget.spend(url);
    try {
      const fc = await fcScrape(url);
      const text = fc && String(fc.text || '').replace(/\s+\n/g, '\n').trim();
      if (text && text.length >= MIN_OK) return finish(text.slice(0, MAX_CHARS), 'ok', 'firecrawl', { title: fc.title });
    } catch { /* fall through to excerpt */ }
  }

  // (f) LAST RESORT — excerpt mode, labelled with the real reason.
  return excerpt(lastReason === 'ok' ? 'too-short' : lastReason);
}

// ── Firecrawl budget guard: <= MAX_PER_DAY total, <= 1 per URL per day. ─────────
export function makeBudget(maxPerDay = 40, now = () => Date.now()) {
  let day = '';
  let count = 0;
  const urls = new Set();
  const roll = () => {
    const d = new Date(now()).toISOString().slice(0, 10);
    if (d !== day) { day = d; count = 0; urls.clear(); }
  };
  return {
    allow(url) { roll(); return count < maxPerDay && !urls.has(url); },
    spend(url) { roll(); count++; urls.add(url); },
    get state() { roll(); return { day, count, max: maxPerDay }; },
  };
}

// ── Telemetry ring buffer (last N results). Never stores article text or keys. ──
export function makeRing(size = 200) {
  const buf = [];
  return {
    push(rec) {
      // rec: { domain, via, status, reason, bytes, chars, ms }
      buf.push(rec);
      if (buf.length > size) buf.shift();
    },
    all() { return buf.slice(); },
    // Per-domain success rate + recent failures + top failing domains, for the debug report.
    summary() {
      const byDomain = {};
      for (const r of buf) {
        const d = byDomain[r.domain] || (byDomain[r.domain] = { n: 0, ok: 0, reasons: {} });
        d.n++; if (r.reason === 'ok') d.ok++; else d.reasons[r.reason] = (d.reasons[r.reason] || 0) + 1;
      }
      const domains = Object.entries(byDomain).map(([domain, d]) => ({
        domain, n: d.n, ok: d.ok, rate: d.n ? +(d.ok / d.n).toFixed(2) : 0,
        topReason: Object.entries(d.reasons).sort((a, b) => b[1] - a[1])[0]?.[0] || '',
      }));
      const failing = domains.filter(d => d.rate < 1).sort((a, b) => a.rate - b.rate).slice(0, 5);
      const recentFailures = buf.filter(r => r.reason !== 'ok').slice(-10)
        .map(r => ({ domain: r.domain, reason: r.reason, ms: r.ms }));
      return { total: buf.length, domains, topFailing: failing, recentFailures };
    },
  };
}
