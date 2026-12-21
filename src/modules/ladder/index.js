// C2 — CONFIRMATION LADDER. Replaces the plain "N sources" count on cards and Top Headlines rows:
//   Single source (1 outlet family) → Developing (2+) → Confirmed (≥3 CORE outlet families incl. ≥1 WIRE).
// "Official" stays OFF: no feed is marked as a government/company primary source and CB has not named
// one — it is never inferred from names or tier:'verified'. Core rank comes from the source registry
// (ranking/rank.js), wire from lib/provenance.js (sourceClassOf → WIRE_SOURCES) — no new lists. Pure.
import { rankOf } from '../ranking/rank.js';
import { outletFamily } from '../ranking/family.js';
import { sourceClassOf } from '../../../lib/provenance.js';

export const RUNGS = { single: 'Single source', developing: 'Developing', confirmed: 'Confirmed' };
export const OFFICIAL_ENABLED = false;

// n = the story's breadth (storyBreadth/clusterBreadth — the ONE count); members = its items.
export function confirmationRung(n, members = []) {
  const core = new Set(); let wire = false;
  for (const m of members || []) {
    if (!m || !m.source) continue;
    const fam = outletFamily(m.source, m.title); if (!fam) continue;
    if (rankOf(m.source) === 'core' || rankOf(fam) === 'core') core.add(fam);
    if (sourceClassOf({ source: fam }) === 'wire') wire = true;
  }
  const rung = (n >= 3 && core.size >= 3 && wire) ? 'confirmed' : n >= 2 ? 'developing' : 'single';
  return { rung, label: RUNGS[rung], n, core: core.size, wire };
}
