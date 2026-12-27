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

// R70: the order is held, the FACTS are not: each held story takes the bigger member list of its live story, in place
// (a phone showed "6 outlets" for a story an iPad counted as 11).
// R111: two held rows that are ONE live story by now: the first stays, the others go, and the next live stories not
// shown yet fill up at the END, so nothing above the gap moves and the row count holds. Same array when nothing changed.
// R132 `still`: Home never takes a row away or puts one in while the page is open; only the facts follow.
export function refreshHeld(held, live, keyOf, still = false) {
  if (!held || !live || held === live || !live.length) return held;
  const byKey = new Map(live.map(l => [keyOf(l), l])), byLink = new Map(), mem = x => x._members || [];
  for (const l of live) for (const m of [l, ...mem(l)]) if (m && m.link && !byLink.has(m.link)) byLink.set(m.link, l);
  const used = new Set(), out = []; let changed = false;
  for (const h of held) {
    const l = byKey.get(keyOf(h)) || [h, ...mem(h)].map(m => m && byLink.get(m.link)).find(Boolean);
    if (l && used.has(l) && !still) { changed = true; continue; }
    used.add(l); if (!l || mem(l).length <= mem(h).length) { out.push(h); continue; }
    changed = true; out.push({ ...h, _members: l._members, _impParts: l._impParts || h._impParts });
  }
  if (!still) for (const l of live) if (out.length < held.length && !used.has(l)) out.push(l);
  return changed ? out : held;
}
