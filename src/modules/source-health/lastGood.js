// R8: per-source LAST-GOOD cache (was 30 min in App.jsx). A rate-limited or failing source keeps its
// last good items for up to 6 h, and those items still count toward a story's breadth (marked
// `_stale`), so a Google News 429 can no longer shrink a story (AP dropped out of the Lake Ontario
// cluster: outlets 5 → 3, score 68 → 61, between two reports). Pure + injectable for tests.
export const LGC_TTL = 6 * 3600e3;
export const LGC_MAX = 12;
// news.google.com search feeds 429 under load: refetch one at most every PACE_MS while its last-good
// copy is younger than that (a small per-host backoff BEFORE the rate limiter trips).
export const PACE_HOSTS = /(^|\.)news\.google\.com$/i;
export const PACE_MS = 5 * 60e3;
export function createLastGood({ storage, now = () => Date.now(), prefix = '', ttl = LGC_TTL, max = LGC_MAX } = {}) {
  const key = (name) => prefix + 'lgc_' + name;
  const read = (name) => { try { const r = JSON.parse(storage.getItem(key(name)) || 'null'); return (r && Array.isArray(r.v) && r.v.length) ? r : null; } catch { return null; } };
  return {
    get(name) { const r = read(name); return r && now() - r.at < ttl ? r : null; },
    set(name, items) {
      try {
        const v = (items || []).slice(0, max).map(i => ({ title: i.title, link: i.link, pubDate: i.pubDate, img: i.img || '', desc: (i.desc || '').slice(0, 300), source: i.source }));
        if (v.length) storage.setItem(key(name), JSON.stringify({ at: items[0]._at || now(), v }));
      } catch { /* quota / blocked storage */ }
    },
    // A paced host with a copy younger than PACE_MS is served from cache (not refetched, NOT stale).
    paced(name, url) {
      let host = ''; try { host = new URL(url).host; } catch { return null; }
      if (!PACE_HOSTS.test(host)) return null;
      const r = read(name); return r && now() - r.at < PACE_MS ? r : null;
    },
  };
}
