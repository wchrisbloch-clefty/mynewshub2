// AI4.2 — DEVELOPING RAIL selection (pure, unit-tested). The newest items from CORE outlets in the
// last 90 minutes — a recency rail, NOT a second ranking (it reads the same items/scores the page
// already has). Dedupes by cluster/title key. Breaking rows are flagged (only they get the red tint).
export function developingItems(items, { now = Date.now(), maxAgeMin = 90, max = 5, isCore, keyOf, isBreaking } = {}) {
  const seen = new Set();
  const out = [];
  for (const a of items || []) {
    if (!a || !a.title || !a.link) continue;
    if (isCore && !isCore(a.source)) continue;            // core outlets only
    const t = a.pubDate ? new Date(a.pubDate).getTime() : 0;
    if (!t || !isFinite(t)) continue;
    const ageMin = Math.round((now - t) / 60000);
    if (ageMin < 0 || ageMin > maxAgeMin) continue;        // last 90 min only
    const k = keyOf ? keyOf(a) : (a.title || '').slice(0, 60).toLowerCase().replace(/\s+/g, '');
    if (k && seen.has(k)) continue; if (k) seen.add(k);
    out.push({ title: a.title, link: a.link, source: a.source, ageMin, breaking: !!(isBreaking ? isBreaking(a) : (a.isAlert || a._breaking)), _item: a });
  }
  out.sort((x, y) => x.ageMin - y.ageMin); // freshest first
  return out.slice(0, max);
}
