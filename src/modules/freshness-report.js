// The debug page's count of the old stories freshness-gate.js kept out, by source. Out of the first load.
export const ancientReport = log => { const by = Object.entries(log || {}).map(([source, e]) => ({ source, count: e.links.size, oldestAgeH: e.oldestAgeH })).sort((a, b) => b.count - a.count); return { total: by.reduce((n, x) => n + x.count, 0), bySource: by }; };
