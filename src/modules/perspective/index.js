// W8 (AV) — source PERSPECTIVE field (PURE, unit-tested). CB's standing rule: controversial sources
// are included and clearly labelled, never hidden and never unlabelled. perspectiveOf maps a source
// to a small, honest label:
//   'alt'    — an "alternative perspective" outlet (Breitbart, The Daily Wire, ZeroHedge, …) → "Alt view"
//   'satire' — a satire outlet (The Babylon Bee, The Onion, …) → "Satire"
//   null     — a mainstream source (no chip)
// The lists are the EDITABLE registries this reuses: ranking's ALT set (rankOf==='alt') and the satire
// module's SATIRE_SOURCES. CB can edit either; nothing here is hard-coded twice.
import { isAlt } from '../ranking/rank.js';
import { isSatire } from '../satire/index.js';

export function perspectiveOf(a) {
  if (!a) return null;
  const item = typeof a === 'string' ? { source: a } : a;
  if (isSatire(item)) return 'satire';       // satire takes precedence over alt
  if (isAlt(item.source)) return 'alt';
  return null;
}

export function perspectiveLabel(p) {
  return p === 'alt' ? 'Alt view' : p === 'satire' ? 'Satire' : null;
}
