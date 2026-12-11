// W4f (AV) — Sports Top Stories ranking (PURE, unit-tested). Clusters the sports feed so outlet
// breadth counts, scores each cluster with the shared importance scorer (betting/DFS content already
// carries −40 there, so it sinks), keeps only items ≤24h old, and reorders so no more than 2
// consecutive rows come from one source. The caller feeds the already-filtered sports items; the
// result is the ordered Top-Stories list the grid/list slice from.
import { clusterStories } from '../clustering/index.js';
import { importanceScore } from '../importance/index.js';

export function rankSportsTop(items, { now = Date.now(), followedTeams = [], keywords = [], maxAgeH = 24 } = {}) {
  if (!Array.isArray(items) || !items.length) return [];
  const clustered = clusterStories(items); // each rep carries _clusterMembers
  const ctx = { now, cat: 'sports', followedTeams, keywords };
  const fresh = clustered.filter(a => {
    const t = new Date(a.pubDate).getTime();
    return Number.isFinite(t) && (now - t) <= maxAgeH * 3600e3;
  });
  const scored = fresh.map(a => ({
    a,
    imp: importanceScore({ title: a.title, desc: a.desc, cat: 'sports', pubDate: a.pubDate, _clusterMembers: a._clusterMembers }, ctx).score,
  }));
  scored.sort((x, y) => y.imp - x.imp || (new Date(y.a.pubDate) - new Date(x.a.pubDate)));
  // ≤2 consecutive rows from one source: anti-clump pass — when the next pick would be a 3rd in a row
  // from the same source, pull up the next item from a different source instead; deferred ones follow.
  const queue = scored.map(s => s.a);
  const out = [];
  const srcOf = a => String((a && a.source) || '').toLowerCase();
  while (queue.length) {
    const n = out.length;
    const twoSame = n >= 2 && srcOf(out[n - 1]) === srcOf(out[n - 2]) && srcOf(out[n - 1]) !== '';
    let idx = 0;
    if (twoSame) { const alt = queue.findIndex(a => srcOf(a) !== srcOf(out[n - 1])); if (alt >= 0) idx = alt; }
    out.push(queue.splice(idx, 1)[0]);
  }
  return out;
}
