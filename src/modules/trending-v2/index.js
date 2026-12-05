// AJ2: Trending v2 orchestrator. buildTrends() is PURE (combines signal term-lists + feed clusters →
// ranked, lane-split trends with a why-line each). The hook just fetches signals after first paint and
// calls it. Thin re-exports; the heavy bits are the lazy engine/signals.
import { trendMatchesCluster, scoreTrend, whyLine, assignLane, velocityFor } from './engine.js';
export * from './engine.js';
export { GEOS } from './signals.js';

/**
 * Assemble trends from signal term-lists + current feed clusters. PURE.
 * input: {
 *   signals: { gtrends:[{term,geo?}], wikipedia:[{term,spike?}], hn:[{term}], gdelt:[{term}] },
 *   region: 'US'|'World', clusters:[{key,title,outlets}], interests:[], ring:[], now, caps:{beyond}
 * }
 * returns { in:[trend], beyond:[trend] } where trend = { term, tier, label, why, lane, matchedKey,
 *   matchedTitle, velocity, signals }.
 */
export function buildTrends({ signals = {}, clusters = [], interests = [], ring = [], now = Date.now(), caps = {} } = {}) {
  // term → { signals:Set, detail:{} }
  const terms = new Map();
  const add = (term, sig, detailPatch) => {
    if (!term) return;
    const k = String(term).trim();
    if (!k) return;
    const cur = terms.get(k) || { term: k, signals: new Set(), detail: {} };
    cur.signals.add(sig);
    Object.assign(cur.detail, detailPatch || {});
    terms.set(k, cur);
  };
  for (const g of signals.gtrends || []) add(g.term, 'gtrends', { gtrends: g.geo || 'US' });
  for (const w of signals.wikipedia || []) add(w.term, 'wikipedia', w.spike ? { wikipedia: `+${Math.round((w.spike - 1) * 100)}%` } : { wikipedia: 'top' });
  for (const h of signals.hn || []) add(h.term, 'hn', { hn: true });
  for (const d of signals.gdelt || []) add(d.term, 'gdelt', { gdelt: true });

  const out = [];
  for (const t of terms.values()) {
    // match to a feed cluster (best = most entity overlap, here first match is fine for ranking)
    let matched = null;
    for (const c of clusters) { if (trendMatchesCluster(t.term, c.title)) { matched = c; break; } }
    const nowCount = matched ? (typeof matched.outlets === 'number' ? matched.outlets : (matched.outlets ? matched.outlets.size : 0)) : 0;
    const vel = matched ? velocityFor(ring, matched.key, nowCount, now) : 0;
    const sig = new Set(t.signals);
    if (vel >= 3) { sig.add('velocity'); t.detail.velocity = nowCount; }
    const sc = scoreTrend([...sig]);
    if (sc.rank === 0) continue; // nothing credible
    const trend = {
      term: t.term, tier: sc.tier, label: sc.label, rank: sc.rank,
      why: whyLine(t.detail), signals: [...sig],
      matchedKey: matched ? matched.key : null, matchedTitle: matched ? matched.title : '',
      velocity: vel,
    };
    trend.lane = assignLane(trend, { interests });
    out.push(trend);
  }
  out.sort((a, b) => b.rank - a.rank || b.velocity - a.velocity || a.term.localeCompare(b.term));
  const inLane = out.filter((t) => t.lane === 'in');
  const beyond = out.filter((t) => t.lane === 'beyond').slice(0, caps.beyond || 6); // discovery capped
  return { in: inLane, beyond };
}
