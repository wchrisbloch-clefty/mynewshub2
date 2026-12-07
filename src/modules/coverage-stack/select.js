// AI4.1 — pure selection for the coverage stack (no JSX/CSS, unit-tested in coverage-stack.test.mjs).
// The OTHER real outlets covering the lead's cluster: distinct publisher, not the lead, not alt.
export function otherOutlets(item, { isAlt } = {}) {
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
