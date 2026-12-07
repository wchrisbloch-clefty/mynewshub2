// R2: guards for api/discover.js?mode=search (a public POST that can burn the Brave/Firecrawl quota).
//  - a bounded in-memory query cache (10 min TTL, ~200 entries, oldest evicted) — s-maxage does
//    nothing on a POST, so we cache in the function instead;
//  - a cheap same-site Origin/Referer check (allow the request's own host, *.vercel.app previews,
//    localhost);
//  - a per-IP-ish throttle (x-forwarded-for) in a bounded map: 20 searches / 10 min → over the limit
//    we return handoff buttons, never an error.
// All pure/injectable (now + maps) so each rule is unit-tested.

export const CACHE_TTL = 10 * 60e3;
export const CACHE_MAX = 200;
export const THROTTLE_MAX = 20;
export const THROTTLE_WINDOW = 10 * 60e3;

export const normQuery = (q) => String(q || '').trim().toLowerCase().replace(/\s+/g, ' ');

export function makeQueryCache(max = CACHE_MAX, ttl = CACHE_TTL) {
  const m = new Map(); // key → { at, value }
  return {
    get(key, now = Date.now()) { const e = m.get(key); if (!e) return null; if (now - e.at > ttl) { m.delete(key); return null; } m.delete(key); m.set(key, e); return e.value; },
    set(key, value, now = Date.now()) { if (m.has(key)) m.delete(key); m.set(key, { at: now, value }); while (m.size > max) m.delete(m.keys().next().value); },
    size: () => m.size,
  };
}

export function makeThrottle(max = THROTTLE_MAX, windowMs = THROTTLE_WINDOW) {
  const hits = new Map(); // ip → number[] (timestamps)
  return {
    allow(ip, now = Date.now()) {
      const key = String(ip || 'unknown');
      const arr = (hits.get(key) || []).filter((t) => now - t < windowMs);
      if (arr.length >= max) { hits.set(key, arr); return false; }
      arr.push(now); hits.set(key, arr);
      if (hits.size > 5000) { for (const k of hits.keys()) { if (!(hits.get(k) || []).some((t) => now - t < windowMs)) hits.delete(k); if (hits.size <= 5000) break; } }
      return true;
    },
  };
}

// First IP in x-forwarded-for (bounded, trimmed). Falls back to a constant so a missing header still
// throttles as one bucket rather than being unlimited.
export function clientIp(headers = {}) {
  const xff = headers['x-forwarded-for'] || headers['X-Forwarded-For'] || '';
  const first = String(xff).split(',')[0].trim();
  return (first || 'noip').slice(0, 64);
}

/** Same-site check. `host` = the request's own host (x-forwarded-host). Allows same host, *.vercel.app,
 *  localhost; allows a missing Origin+Referer (same-origin requests may omit them — the throttle still
 *  guards). Blocks a cross-site Origin/Referer. */
export function originAllowed(headers = {}, host = '') {
  const h = (headers.origin || headers.Origin || headers.referer || headers.Referer || '').toString();
  if (!h) return true; // no Origin/Referer → rely on the throttle
  let oh;
  try { oh = new URL(h).host.toLowerCase(); } catch { return false; }
  const selfHost = String(host || headers['x-forwarded-host'] || headers.host || '').toLowerCase();
  if (selfHost && oh === selfHost) return true;
  if (/(^|\.)vercel\.app$/.test(oh)) return true;
  if (/^localhost(:\d+)?$/.test(oh) || /^127\.0\.0\.1(:\d+)?$/.test(oh)) return true;
  return false;
}
