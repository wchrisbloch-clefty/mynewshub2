// ─── CONTENT EXTRACTOR — the ONE article-text entry for every AI action ───────
// AI2: Summary, Key points, Explain, Listen and Ask all read body text through
// getArticleText(). It returns the extracted body OR, when extraction fails, an
// excerpt-mode result (never a dead end) plus a reason code and reason-specific
// copy so the UI says WHY instead of a generic "full text unavailable".
//
// Server half: api/extract.js → lib/article-text.js (the resolver chain). Reason
// codes are the closed list in lib/article-text.js REASONS.
//
//   getArticleText(url, { rssText }) ->
//     { text, excerpt:bool, reason, via, copy, title, chars, unavailable:bool, ms }
//   extractContent(url, opts?)       -> back-compat thin wrapper (returns raw server JSON)
//   reasonCopy(reason, domain)       -> honest user-facing string (never filler)

// Excerpt-mode banner — shown whenever the AI action ran on title+excerpt, not full text.
export const EXCERPT_LABEL = 'Based on the headline and excerpt — full article not available';

// reason → short, honest, reason-specific copy. These replace the old blanket
// "full text unavailable — open the source".
export function reasonCopy(reason, domain) {
  const d = domain ? ` by ${domain}` : '';
  switch (reason) {
    case 'paywall': return `Paywalled${d}`;
    case 'bot-blocked': return 'Site blocked automated reading';
    case 'js-only': return 'Page needs a browser to load';
    case 'timeout': return 'Timed out — tap to retry';
    case 'not-html': return "This link isn't a readable article";
    case 'redirect-loop': return "Couldn't follow this link";
    case 'budget-exhausted': return 'Full-text reader is busy — showing the excerpt';
    case 'upstream-error': return "Couldn't reach the source";
    case 'too-short': return 'Full text unavailable';
    default: return 'Full text unavailable';
  }
}

// ── Session telemetry ring (this session only), summarized in the ?debug=1 report ──
const SESSION = []; // { domain, reason, via, ms }
const SESSION_MAX = 200;
const hostOf = u => { try { return new URL(u).host.replace(/^www\./, ''); } catch { return ''; } };
function record(url, reason, via, ms) {
  SESSION.push({ domain: hostOf(url), reason, via: via || '', ms: ms || 0 });
  if (SESSION.length > SESSION_MAX) SESSION.shift();
}
export function articleTextSessionSummary() {
  const byDomain = {};
  for (const r of SESSION) {
    const d = byDomain[r.domain] || (byDomain[r.domain] = { n: 0, ok: 0, reasons: {} });
    d.n++; if (r.reason === 'ok') d.ok++; else d.reasons[r.reason] = (d.reasons[r.reason] || 0) + 1;
  }
  const domains = Object.entries(byDomain).map(([domain, d]) => ({
    domain, n: d.n, ok: d.ok, rate: d.n ? +(d.ok / d.n).toFixed(2) : 0,
    topReason: Object.entries(d.reasons).sort((a, b) => b[1] - a[1])[0]?.[0] || '',
  }));
  return {
    total: SESSION.length,
    topFailing: domains.filter(d => d.rate < 1).sort((a, b) => a.rate - b.rate).slice(0, 5),
    recentFailures: SESSION.filter(r => r.reason !== 'ok').slice(-10),
  };
}

// Per-session cache so Summary → Key points → Ask on one article share ONE network fetch.
// Only FULL successes are cached; excerpt/failures are not, so Retry still re-fetches.
const _cache = new Map();

// ── The ONE shared entry. All five actions call this; delete any per-action fetch. ──
export async function getArticleText(url, { rssText = '', endpoint = '/api/extract', timeout = 30000, fresh = false, signal = null, noFirecrawl = false } = {}) {
  if (!url) return { text: '', excerpt: true, reason: 'too-short', via: 'excerpt', copy: reasonCopy('too-short'), title: '', chars: 0, unavailable: true, ms: 0 };
  // ADD-9: when noFirecrawl is set we never cache-serve (the Test throttle wants a real, credit-free
  // run), and the excerpt result of a no-Firecrawl run must not be cached as if it were final.
  if (!fresh && !noFirecrawl && _cache.has(url)) return _cache.get(url);
  const started = Date.now();
  let j;
  let canceled = false;
  try {
    const ctrl = new AbortController();
    const to = setTimeout(() => ctrl.abort(), timeout);
    // ADD-1 follow-up: an external signal (the reader's Cancel button) aborts the in-flight request
    // so a blocked-site action is never a frozen 30s button.
    if (signal) {
      if (signal.aborted) { canceled = true; ctrl.abort(); }
      else signal.addEventListener('abort', () => { canceled = true; ctrl.abort(); }, { once: true });
    }
    const qs = `url=${encodeURIComponent(url)}${rssText ? `&rss=${encodeURIComponent(String(rssText).slice(0, 1200))}` : ''}${noFirecrawl ? '&nofc=1' : ''}`;
    const r = await fetch(`${endpoint}?${qs}`, { signal: ctrl.signal });
    clearTimeout(to);
    j = r.ok ? await r.json() : { error: 'fetch-failed', reason: 'upstream-error' };
  } catch (e) {
    j = { error: 'fetch-failed', reason: canceled ? 'canceled' : (e?.name === 'AbortError' ? 'timeout' : 'upstream-error') };
  }
  if (j.reason === 'canceled' || canceled) {
    return { text: '', excerpt: true, reason: 'canceled', via: 'canceled', copy: '', title: '', chars: 0, kind: 'article', steps: [], firecrawl: '', unavailable: true, canceled: true, ms: Date.now() - started };
  }
  const ms = j.ms != null ? j.ms : Date.now() - started;
  const reason = j.reason || (j.error ? 'upstream-error' : 'ok');
  const domain = j.source || hostOf(url);
  record(url, reason, j.via, ms);
  // ADD-1: per-step detail + Firecrawl status so the caller/report can show which steps ran.
  const steps = Array.isArray(j.steps) ? j.steps : [];
  const firecrawl = j.firecrawl || '';
  const firecrawlBudget = j.firecrawlBudget || null; // ADD-9: { day, month, dayUsed, monthUsed, dayCap, monthCap, persistent }
  const supabase = j.supabase || null; // AJ5: report-safe Supabase status (booleans + var names only)
  const webSearch = j.webSearch || null; // R4: report-safe web-search status

  // Full body extracted — cache it for the other actions on this article (never when noFirecrawl).
  if (j.text && !j.excerpt) {
    const out = { text: j.text, excerpt: false, reason, via: j.via || 'direct', copy: '', title: j.title || '', chars: j.chars || j.text.length, kind: j.kind || 'article', steps, firecrawl, firecrawlBudget, supabase, webSearch, unavailable: false, ms };
    if (!noFirecrawl) _cache.set(url, out);
    return out;
  }
  // Excerpt-mode body (server ran the chain to its last resort, returned title+excerpt text).
  if (j.text && j.excerpt) {
    return { text: j.text, excerpt: true, reason, via: 'excerpt', copy: reasonCopy(reason, domain), title: j.title || '', chars: j.chars || j.text.length, kind: j.kind || 'article', steps, firecrawl, firecrawlBudget, supabase, webSearch, unavailable: false, ms };
  }
  // Nothing usable server-side — caller may still fall back to its own RSS preview.
  return { text: '', excerpt: true, reason, via: j.via || '', copy: reasonCopy(reason, domain), title: j.title || '', chars: 0, kind: j.kind || 'article', steps, firecrawl, firecrawlBudget, supabase, webSearch, unavailable: true, ms };
}

// Back-compat: the old raw interface. Delegates to the server; callers migrating to
// getArticleText get reason codes and excerpt mode for free.
export async function extractContent(url, { endpoint = '/api/extract', timeout = 12000 } = {}) {
  if (!url) return { error: 'no-url' };
  try {
    const ctrl = new AbortController();
    const to = setTimeout(() => ctrl.abort(), timeout);
    const r = await fetch(`${endpoint}?url=${encodeURIComponent(url)}`, { signal: ctrl.signal });
    clearTimeout(to);
    if (!r.ok) return { error: 'fetch-failed' };
    return await r.json();
  } catch {
    return { error: 'fetch-failed' };
  }
}

export function extractionFallbackMessage(error) {
  if (error === 'no-transcript') return "No transcript available — this video can't be summarized";
  return 'Full text unavailable — open the source.';
}
