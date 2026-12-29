// R143 — moved out of index.js as it was; loads with the debug report.
import { isCrossLaneSource, laneGroup } from './index.js';
// R16: lane mix ignores flagged cross-lane members; `detail` lists each mixed cluster for the report.
export function laneMixDetail(clusters) {
  const out = [];
  for (const c of clusters || []) {
    const mem = (c && c._clusterMembers) || [c]; const g = new Set();
    for (const m of mem) if (m && m.cat && !isCrossLaneSource(m.source, m.title)) g.add(laneGroup(m.cat));
    if (g.size > 1) out.push({ title: String((c && c.title) || '').slice(0, 80), members: mem.map(m => String((m && m.title) || '').slice(0, 80)), cats: mem.map(m => (m && m.cat) || null), sources: mem.map(m => (m && m.source) || null) });
  }
  return out;
}
export function laneMixCount(clusters) { return laneMixDetail(clusters).length; }
