import { outletFamily } from '../ranking/family.js';
// AI4.1 — pure selection for the coverage stack (no JSX/CSS, unit-tested in coverage-stack.test.mjs).
// The OTHER real outlets covering the lead's cluster: distinct publisher, not the lead, not alt.
// R7: with `breadth` ({n, families}) the list shows only the families that COUNT toward the story's
// one breadth value (deduped by family), and `distinct` IS breadth.n — so "N outlets · Full coverage"
// can never disagree with the "N sources" on the same card.
export function otherOutlets(item, { isAlt, breadth } = {}) {
  if (breadth && Array.isArray(breadth.families)) {
    const fams = new Set(breadth.families);
    const mem = (item && item._members && item._members.length) ? item._members : ((item && item._clusterMembers) || []);
    const seenF = new Set([outletFamily(item && item.source, item && item.title)]);
    const out = [];
    for (const m of mem) {
      if (!m || (item && m.link && m.link === item.link)) continue;
      const f = outletFamily(m.source, m.title);
      if (!f || !fams.has(f) || seenF.has(f)) continue;
      if (isAlt && isAlt(m.source)) continue;
      seenF.add(f);
      out.push({ source: f, pubDate: m.pubDate, tier: m._tier || 'reported' });
    }
    return { others: out, distinct: breadth.n };
  }
  const members = (item && item._clusterMembers) || [];
  const seen = new Set([String((item && item.source) || '').trim().toLowerCase()]);
  const out = [];
  for (const m of members) {
    if (!m || (item && m.link === item.link)) continue;
    const s = String(m.source || '').trim();
    const k = s.toLowerCase();
    if (!s || seen.has(k)) continue;
    if (isAlt && isAlt(m.source)) continue; // alt perspectives never fill coverage
    seen.add(k);
    out.push({ source: s, pubDate: m.pubDate, tier: m._tier || 'reported' });
  }
  return { others: out, distinct: seen.size };
}
