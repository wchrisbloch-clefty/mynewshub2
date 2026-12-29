// R143 — moved out of model.js as it was.
import { norm } from './model.js';
// ── Suggestions from local reading history ──
/** Entities opened/saved >= threshold times become "Follow X?" suggestions (minus already-followed). */
export function suggestFromHistory(history = [], interests = [], { threshold = 3, limit = 6 } = {}) {
  const counts = new Map();
  for (const h of history) {
    const label = String((h && (h.entity || h.label || h)) || '').trim();
    if (label.length < 3) continue;
    counts.set(label, (counts.get(label) || 0) + 1);
  }
  const have = new Set(interests.map((i) => norm(i.label)));
  return [...counts.entries()]
    .filter(([label, n]) => n >= threshold && !have.has(norm(label)))
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([label, n]) => ({ label, count: n }));
}
