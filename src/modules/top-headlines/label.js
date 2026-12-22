// R63-2 — ONE label rule for a Top Headlines row, on every page (pure):
//   Confirmed      — the C2 ladder's top rung, unchanged
//   Developing     — ≥2 outlets AND growing (≥2 of them carried it in the last 30 min)
//   Single source  — 1 outlet, however new it is
//   "N outlets"    — ≥2 outlets, not growing: neither "Developing" nor "Single source" would be true
export function rowRung(r) { return r.rung === 'confirmed' ? 'confirmed' : r.outlets < 2 ? 'single' : r.developing || r.breaking ? 'developing' : 'multi'; }
export function rowLabel(r) { const g = rowRung(r); return g === 'confirmed' ? 'Confirmed' : g === 'single' ? 'Single source' : g === 'developing' ? 'Developing' : `${r.outlets} outlets`; }
