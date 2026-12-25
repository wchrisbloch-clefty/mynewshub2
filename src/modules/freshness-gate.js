// R71 — one freshness gate for every news pool. A story dated more than 7 days ago (or carrying a broken
// date such as "32,000 h ago") is not news: it never reaches clusters, importance, Trending, Rival Delta or
// any count. Sources are never removed, only reported. The exception is the podcast archives on the Health
// page (their back catalogue is the point); they stay on that page and out of every cross-category pool.
export const ANCIENT_MS = 7 * 86400e3;
export const ARCHIVE_SOURCES = new Set(['Huberman Lab', 'Peter Attia — The Drive', 'FoundMyFitness']);
export const isAncient = (a, now = Date.now()) => { const t = new Date(a && a.pubDate).getTime(); return Number.isFinite(t) && now - t > ANCIENT_MS; };
// R118: where a story without a date goes: after everything dated today (and never inside the last hour), before yesterday.
export const whenMs = (a, now = Date.now()) => { const t = new Date(a && a.pubDate).getTime(); return Number.isFinite(t) ? t : Math.min(new Date(now).setHours(0, 0, 0, 0), now - 36e5) - 1; };
export const newest = list => { const now = Date.now(), t = new Map(list.map(a => [a, whenMs(a, now)])); return list.sort((a, b) => t.get(b) - t.get(a)); };
// → the items to keep. `log` (a plain object) collects { source: { count, oldestAgeH } } for the report.
export function gateAncient(items, { now = Date.now(), log = null } = {}) {
  return (items || []).filter(a => {
    if (!isAncient(a, now) || ARCHIVE_SOURCES.has(a.source)) return true;
    if (log) { const h = Math.round((now - new Date(a.pubDate)) / 3600e3), e = (log[a.source || 'unknown'] = log[a.source || 'unknown'] || { links: new Set(), oldestAgeH: 0 }); e.links.add(a.link || a.title); e.oldestAgeH = Math.max(e.oldestAgeH, h); }
    return false;
  });
}
export const ancientReport = log => { const by = Object.entries(log || {}).map(([source, e]) => ({ source, count: e.links.size, oldestAgeH: e.oldestAgeH })).sort((a, b) => b.count - a.count); return { total: by.reduce((n, x) => n + x.count, 0), bySource: by }; };
