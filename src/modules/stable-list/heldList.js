// ─── HELD SELECTION (Batch M3, R2) ────────────────────────────────────────────
// Keep an above-the-fold list (Top Stories, the lead, State-of-Play rows) STABLE once it has
// first rendered in full, so late-arriving data under slow/uneven network never reorders or
// replaces what the reader is already looking at — the main source of desktop/iPad load CLS.
//
// Rule (pure, app-agnostic): before the list is "full" (reaches `target`, or loading finishes)
// follow the live list as it fills; once committed, keep exactly the committed items and order.
// A later story that WOULD change the committed set is reported as `suppressed` (the caller
// counts these as "held N changes") — it is not shown here, but the live list still flows to the
// sections/feed and to the next refresh, so nothing is lost and dedupe keys stay consistent.
//
// `prev`  committed list, or null/empty before the first commit
// `live`  freshly computed list
// opts    { keyOf, target, done } — done = loading finished (commit even if under target)
export function reconcileHeld(prev, live, { keyOf, target, done = false }) {
  live = live || [];
  if (!prev || !prev.length) {
    const committed = live.length >= target || (done && live.length > 0);
    return { items: live, committed, suppressed: false };
  }
  // Committed: hold the chosen items + order. Suppressed if the live list's first prev.length
  // keys differ from what is held (a late reorder/replacement that we are deliberately holding).
  const liveSig = live.slice(0, prev.length).map(keyOf).join('|');
  const prevSig = prev.map(keyOf).join('|');
  return { items: prev, committed: true, suppressed: liveSig !== prevSig };
}

// R70: the order is held, the FACTS are not. A held story kept the member list it had when the list froze —
// usually before the other categories had loaded — so a phone could show "6 outlets" for a story an iPad
// opened later counted as 11. Each held story takes the bigger member list of the same live story, in place.
// Returns the same array when nothing grew.
export function refreshHeld(held, live, keyOf) {
  if (!held || !live || held === live || !live.length) return held;
  const byLink = new Map(); for (const l of live) for (const m of [l, ...(l._members || [])]) if (m && m.link && !byLink.has(m.link)) byLink.set(m.link, l);
  const byKey = new Map(live.map(l => [keyOf(l), l])); let changed = false; const used = new Set();
  const out = held.map(h => { const l = byKey.get(keyOf(h)) || byLink.get(h.link); if (!l || used.has(l)) return h; used.add(l);
    if ((l._members || []).length <= (h._members || []).length) return h; changed = true; return { ...h, _members: l._members, _impParts: l._impParts || h._impParts }; });
  return changed ? out : held;
}
