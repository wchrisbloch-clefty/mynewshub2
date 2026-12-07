// AH2: one fetch-with-fallback rule, pure + unit-tested (inject doFetch(url)→{items,status}).
// Trigger: the fallback runs when the primary yields NO items — whether that is a non-200, a 200 with
// 0 items, or a timeout/error (status 0). A "thin" primary (a few items) plus a mergeFallbackUrl
// fetches both and merges (dedupe by link). If a fallback also returns 0 items the result is a neutral
// "no items" (usedFallback:true), never a hard failure. Items keep the feed's name upstream, so the
// source's rank/sub/alt are unchanged.
// AG1/AH2: Google News `site:` search is the reliable fallback for a publisher whose own RSS blocks
// or 404s. Derived from the primary host; never GNews → GNews.
export function gnewsFallback(url) {
  try {
    const h = new URL(url).hostname.replace(/^www\./, '');
    if (!h || h.includes('news.google.com')) return '';
    return `https://news.google.com/rss/search?q=when:2d%20site:${h}&hl=en-US&gl=US&ceid=US:en`;
  } catch { return ''; }
}

// AH2: the /api/feed proxy fetch, built in this lazy chunk (takes App's fetchWithTimeout) so it stays
// out of the initial bundle. Returns { items, status } with the real upstream status.
export function makeProxyFetch(fetchWithTimeout) {
  return async u => {
    const r = await fetchWithTimeout(`/api/feed?url=${encodeURIComponent(u)}`, 10000);
    if (r.ok) { const d = await r.json(); return { items: d.items || [], status: d.status || ((d.items && d.items.length) ? 200 : 0) }; }
    return { items: [], status: r.status || 0 };
  };
}

// AN6: ONE POST to /api/feed for up to 12 feeds → Map(url → {items,status,error}). Reduces the
// first-load fan-out from ~147 function invocations to ≤20. Returns null on transport failure so
// the caller can fall back to per-feed GET.
export function makeBatchFetch(fetchWithTimeout) {
  return async (urls) => {
    try {
      const r = await fetchWithTimeout('/api/feed', 12000, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ urls }),
      });
      if (!r.ok) return null;
      const d = await r.json();
      const map = new Map();
      for (const res of (d.results || [])) map.set(res.url, { items: res.items || [], status: res.status || 0, error: res.error });
      return map;
    } catch { return null; }
  };
}

// AN6: the batch already tried the PRIMARY url; when it came back empty, try ONLY the fallback
// (never re-fetch the primary) so an empty feed costs at most ONE extra request, not two or three.
export async function fetchFallbackOnly(url, { fallbackUrl, mergeFallbackUrl, gnews, doFetch, primaryStatus = 0 } = {}) {
  const fb = fallbackUrl || mergeFallbackUrl || (gnews ? gnews(url) : '');
  if (!fb || fb === url) return { items: [], status: primaryStatus, usedFallback: false, reason: `unavailable${primaryStatus ? ` (${primaryStatus})` : ''}` };
  try { const r = await doFetch(fb); const items = (r && r.items) || []; if (items.length) return { items, status: 200, usedFallback: true, via: 'Google News', reason: '' }; }
  catch { /* fall through */ }
  return { items: [], status: primaryStatus, usedFallback: true, reason: 'no items' };
}

// AN6: load a whole category's feeds with FEW requests, from this LAZY chunk (keeps the orchestration
// out of the initial bundle). Simple feeds → batched POSTs of ≤12 primary URLs; a batch-empty feed
// tries ONLY its fallback; thin-MERGE feeds keep the per-feed path. Returns Map(feed → result).
export async function loadFeeds(feeds, { doFetch, batch, gnews } = {}) {
  const out = new Map();
  const simple = (feeds || []).filter(f => !f.mergeFallbackUrl);
  const complex = (feeds || []).filter(f => f.mergeFallbackUrl);
  const per = f => fetchWithFallback(f.url, { fallbackUrl: f.fallbackUrl, mergeFallbackUrl: f.mergeFallbackUrl, gnews, doFetch });
  if (!batch) { await Promise.all((feeds || []).map(async f => out.set(f, await per(f)))); return out; }
  for (let i = 0; i < simple.length; i += 12) {
    const chunk = simple.slice(i, i + 12);
    const res = await batch(chunk.map(f => f.url));
    await Promise.all(chunk.map(async f => {
      const r = res && res.get(f.url);
      if (r && r.items && r.items.length) out.set(f, { items: r.items, status: r.status || 200, usedFallback: false, reason: '' });
      else out.set(f, await fetchFallbackOnly(f.url, { fallbackUrl: f.fallbackUrl, mergeFallbackUrl: f.mergeFallbackUrl, gnews, doFetch, primaryStatus: (r && r.status) || 0 }));
    }));
  }
  await Promise.all(complex.map(async f => out.set(f, await per(f))));
  return out;
}

function dedupeByLink(items) {
  const seen = new Set(); const out = [];
  for (const i of items || []) { const k = i && i.link; if (k && seen.has(k)) continue; if (k) seen.add(k); out.push(i); }
  return out;
}

// `thin` only ever triggers a merge for a feed that carries an explicit mergeFallbackUrl (just DCF +
// VentureBeat), so a higher value is safe — it never adds a second fetch to any other feed.
export async function fetchWithFallback(url, { fallbackUrl, mergeFallbackUrl, gnews, thin = 10, doFetch } = {}) {
  const get = async u => { try { const r = await doFetch(u); return { items: (r && r.items) || [], status: (r && r.status) || 0 }; } catch { return { items: [], status: 0 }; } };
  const prim = await get(url);

  // THIN merge: a working-but-sparse primary + an explicit merge fallback → fetch both, merge+dedupe.
  if (prim.items.length > 0 && prim.items.length < thin && mergeFallbackUrl) {
    const ex = await get(mergeFallbackUrl);
    const merged = dedupeByLink([...prim.items, ...ex.items]);
    return { items: merged, status: 200, usedFallback: merged.length > prim.items.length, via: 'Google News', reason: '' };
  }
  if (prim.items.length > 0) return { items: prim.items, status: prim.status || 200, usedFallback: false, reason: '' };

  // Primary yielded nothing (non-200 / 0 items / timeout) → try ONE fallback: an explicit fallbackUrl,
  // else the feed's mergeFallbackUrl (a thin-merge feed whose primary is DOWN still gets its
  // publisher-name GNews search — fixes DCF 404 / VentureBeat 429 returning empty), else derived GNews.
  const fb = fallbackUrl || mergeFallbackUrl || (gnews ? gnews(url) : '');
  if (fb && fb !== url) {
    const fr = await get(fb);
    if (fr.items.length) return { items: fr.items, status: 200, usedFallback: true, via: 'Google News', reason: '' };
    return { items: [], status: prim.status || 0, usedFallback: true, reason: 'no items' }; // tried, empty → neutral
  }
  return { items: [], status: prim.status || 0, usedFallback: false, reason: `unavailable${prim.status ? ` (${prim.status})` : ''}` };
}
