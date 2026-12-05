// src/modules/ranking/freshness.js — AI1.2: ONE freshness window per category, applied by
// EVERY qualifier path (Top now, Also moving, keyword match, State of Play). Older items are
// not eliminated — they drop to Latest in chronological order — but they can never qualify for
// or outrank inside a ranked band. This is what stops a 6-day-old Utility Dive item sitting
// above a 3-hour-old one.
//
// Two bands: `topnow` (default 48h) and `strip` (the rails/State-of-Play, default 72h). One
// editable constant per category; a category falls back to the default when unlisted.

export const FRESH_TOPNOW_H = { _default: 48, sports: 24, business: 48, bloom: 48, finance: 48, general: 48, tech: 72, health: 168, popculture: 96, comedy: 168 };
export const FRESH_STRIP_H  = { _default: 72, sports: 36, business: 72, bloom: 72, finance: 72, general: 72, tech: 96, health: 240, popculture: 168, comedy: 240 };

export function freshWindow(cat, kind = 'topnow') {
  const table = kind === 'strip' ? FRESH_STRIP_H : FRESH_TOPNOW_H;
  return table[cat] != null ? table[cat] : table._default;
}

// Is an item fresh enough to QUALIFY for a ranked band of this kind in this category?
export function isFresh(ageHours, cat, kind = 'topnow') {
  const h = Number(ageHours);
  if (!Number.isFinite(h)) return false;
  return h <= freshWindow(cat, kind);
}

// Hours since a pubDate (shared helper so every caller measures age the same way).
export function ageHoursOf(pubDate, now = Date.now()) {
  const t = new Date(pubDate).getTime();
  if (!Number.isFinite(t)) return Infinity;
  return Math.max(0, (now - t) / 3_600_000);
}
