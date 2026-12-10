// AJ2: Trending v2 signal fetchers. All free, no key. Each is injectable (fetchImpl) for tests, so
// the pure logic is covered in-sandbox; LIVE fetches are NEEDS-DEVICE (no egress here). Results are
// cached 15 min in sessionStorage, fetched AFTER first paint, abortable on tab hide — NO polling.
//
// S1 Google Trends daily RSS (multi-geo)  S2 Wikipedia most-viewed (spike vs 7-day mean)
// S3 Hacker News top stories (Firebase)    S5 GDELT DOC 2.0 (behind a flag; skipped by default)

export const GEOS = ['US', 'GB', 'CA', 'AU', 'IN', 'DE', 'JP', 'BR', 'MX'];
const CACHE_MS = 15 * 60e3;

const ssGet = (k) => { try { const r = JSON.parse(sessionStorage.getItem(k) || 'null'); return (r && Date.now() - r.at < CACHE_MS) ? r.v : null; } catch { return null; } };
// AP10: NEVER cache an empty result. A transient empty (HN front page with no topic hits, a slow
// Wikipedia day) used to be cached for 15 min and shown as "ok/0 at 0ms" long after it recovered.
// Caching only non-empty arrays means an empty signal is retried on the next visit, not stuck.
const ssSet = (k, v) => { try { if (Array.isArray(v) && v.length === 0) return; sessionStorage.setItem(k, JSON.stringify({ at: Date.now(), v })); } catch { /* private mode */ } };
// AP10: per-signal cache age (whole minutes) from the stored timestamp — for the ?debug block,
// so a 0ms signal reads as `cached (Nm)` instead of a misleading live `ok`.
export function signalCacheAgeMin(key, now = Date.now()) {
  try { const r = JSON.parse(sessionStorage.getItem(key) || 'null'); return r && r.at ? Math.max(0, Math.round((now - r.at) / 60000)) : null; } catch { return null; }
}
export const SIGNAL_CACHE_KEYS = { wikipedia: 'tv2_wiki', hn: 'tv2_hn' };

// S1 — Google Trends daily RSS for one geo → list of trend terms. `fetchText` returns the RSS string.
export async function googleTrends(geo, { fetchText, signal } = {}) {
  const key = `tv2_gt_${geo}`; const c = ssGet(key); if (c) return c;
  const url = `https://trends.google.com/trending/rss?geo=${encodeURIComponent(geo)}`;
  const xml = await fetchText(url, { signal });
  const terms = [...String(xml || '').matchAll(/<title>([\s\S]*?)<\/title>/g)]
    .map((m) => m[1].replace(/<!\[CDATA\[|\]\]>/g, '').trim())
    .filter((t) => t && !/Daily Search Trends/i.test(t));
  ssSet(key, terms); return terms;
}

// S2 — Wikipedia most-viewed yesterday with a spike ratio vs the 7-day mean (fetchJson injected).
export async function wikipediaTop({ fetchJson, signal, now = Date.now() } = {}) {
  const key = 'tv2_wiki'; const c = ssGet(key); if (c) return c;
  const d = (off) => { const t = new Date(now - off * 864e5); return [t.getUTCFullYear(), String(t.getUTCMonth() + 1).padStart(2, '0'), String(t.getUTCDate()).padStart(2, '0')]; };
  const api = (y, m, day) => `https://api.wikimedia.org/feed/v1/wikipedia/en/featured/${y}/${m}/${day}`;
  const [y, m, day] = d(1);
  const j = await fetchJson(api(y, m, day), { signal });
  const most = (j && j.mostread && j.mostread.articles) || [];
  const out = most.slice(0, 25).map((a) => ({
    term: String(a.titles?.normalized || a.title || '').replace(/_/g, ' '),
    views: a.views || 0,
    spike: a.view_history && a.view_history.length ? +(a.views / (a.view_history.reduce((s, v) => s + (v.views || 0), 0) / a.view_history.length || 1)).toFixed(2) : null,
  })).filter((x) => x.term && !/^(Main Page|Special:|Wikipedia:)/.test(x.term));
  ssSet(key, out); return out;
}

// S3 — Hacker News top stories (Firebase) → titles. AN2: widen to the top 30 and keep ONLY
// tech / AI / energy / business hits (HN's front page is mostly dev-trivia and show-HN noise).
const HN_TOPIC_RE = /\b(ai|a\.i\.|artificial intelligence|llm|gpt|openai|anthropic|model|chip|chips|semiconductor|nvidia|gpu|quantum|robot|software|startup|startups|funding|raises|acqui|ipo|stock|market|markets|earnings|revenue|energy|solar|nuclear|battery|grid|oil|gas|google|apple|microsoft|amazon|meta|tesla|crypto|bitcoin)\b/i;
// S3: a dedicated 5-min cache for the raw topstories ID list (`ssGetTTL`/`ssSetTTL`) so repeated
// Trending/Radar opens reuse ONE topstories.json call instead of re-fetching it each time (the
// result cache above skips empty results, which used to re-trigger the fetch). Each item is cached
// for the session so its /v0/item call fires at most once; item fetches are capped at 10 per open.
const ssGetTTL = (k, ttl) => { try { const r = JSON.parse(sessionStorage.getItem(k) || 'null'); return (r && Date.now() - r.at < ttl) ? r.v : null; } catch { return null; } };
const ssSetTTL = (k, v) => { try { sessionStorage.setItem(k, JSON.stringify({ at: Date.now(), v })); } catch { /* private */ } };
export async function hackerNewsTop({ fetchJson, signal, limit = 10 } = {}) {
  const key = 'tv2_hn'; const c = ssGet(key); if (c) return c;
  let ids = ssGetTTL('tv2_hn_ids', 5 * 60e3);
  if (!ids) { ids = await fetchJson('https://hacker-news.firebaseio.com/v0/topstories.json', { signal }); if (Array.isArray(ids) && ids.length) ssSetTTL('tv2_hn_ids', ids); }
  const top = (ids || []).slice(0, limit); // cap item fetches at `limit` (10) per open
  const stories = await Promise.all(top.map(async (id) => {
    const ic = 'tv2_hn_i_' + id; const cached = ssGetTTL(ic, 6 * 3600e3); if (cached !== null) return cached; // per-session item cache
    const s = await fetchJson(`https://hacker-news.firebaseio.com/v0/item/${id}.json`, { signal }).catch(() => null);
    if (s) ssSetTTL(ic, s);
    return s;
  }));
  // AP10: score floor 50→30. HN tech/energy/markets stories commonly sit at 30–80 points; the old
  // ≥50 gate combined with the topic filter frequently yielded zero, which then cached as empty.
  const out = stories.filter(Boolean)
    .filter((s) => (s.score || 0) >= 30 && HN_TOPIC_RE.test(s.title || ''))
    .slice(0, 12)
    .map((s) => ({ term: s.title, url: s.url, score: s.score || 0 }));
  ssSet(key, out); return out;
}

// S5 — GDELT DOC 2.0 volume spikes. OFF by default (bytes/latency); returns [] unless enabled.
export async function gdeltSpikes({ enabled = false, fetchJson, signal } = {}) {
  if (!enabled || !fetchJson) return [];
  try {
    const j = await fetchJson('https://api.gdeltproject.org/api/v2/doc/doc?query=domainis:news&mode=timelinevolraw&format=json', { signal });
    return (j && j.timeline) ? [] : []; // placeholder shape; real spike extraction added when enabled on device
  } catch { return []; }
}
