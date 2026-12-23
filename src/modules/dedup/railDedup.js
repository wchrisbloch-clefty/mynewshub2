// ─── RAIL DEDUP (one-story-once) ──────────────────────────────────────────────
// L3: a single shared "used keys" set, filled in PRIORITY ORDER, so one story shows
// at most once across the whole page — the feed column (Top Stories → State of Play →
// the numbered feed) first, then the rail modules (Connections → Across). A story that
// qualifies for several modules lands in the highest-priority one and is suppressed
// everywhere below it.
//
// Pure + app-agnostic: the caller injects `keyOf(story)` (MyNewsHub passes its storyKey,
// a title-based key so the same story from a different outlet can't slip back in). These
// helpers MUTATE the shared `used` set as they claim, so call them in order.

// AN4: a CLUSTER-aware claim. storyKey is title-based, so the same event from two outlets with
// slightly different headlines ("French billionaire slapped…" vs "…Arnault slapped…") has two
// keys and slips past a key-only Set — that is why a story showed in BOTH Top Stories and State
// of Play. This claim also matches by cluster identity (sameStory: shared members OR bigram-
// Jaccard ≥ 0.28 OR entity+event), so the higher surface claims the cluster and the lower one
// skips it. reps is bounded to the few shown items (breaking + top), so has() stays cheap.
// R76: `mayMatch(item, rep)` (optional) is a cheap "could these two be one story at all?" test tried first, and an
// answer is remembered per story object until the claim changes.
export function makeClusterClaim(keyOf, sameStory, mayMatch = null) {
  const keys = new Set();
  const reps = []; let known = new WeakMap();
  const api = {
    claim(item) { if (item) { const k = keyOf(item); if (k) keys.add(k); reps.push(item); known = new WeakMap(); } return item; },
    claimAll(items) { (items || []).forEach(i => api.claim(i)); return api; },
    has(item) {
      if (!item) return false;
      const k = keyOf(item);
      if (k && keys.has(k)) return true;
      if (typeof sameStory !== 'function') return false;
      let v = known.get(item); if (v === undefined) known.set(item, v = reps.some(r => (!mayMatch || mayMatch(item, r)) && sameStory(item, r)));
      return v;
    },
    get size() { return reps.length; },
  };
  return api;
}

// Claim a flat list: keep only stories whose key isn't already used, marking kept keys.
export function claim(items, used, keyOf) {
  const out = [];
  for (const a of items || []) {
    const k = keyOf(a);
    if (used.has(k)) continue;
    used.add(k);
    out.push(a);
  }
  return out;
}

// Claim connections (cross-category bridges). A bridge is a RELATIONSHIP between ≥2
// member stories; if ANY member is already shown elsewhere on the page, the whole bridge
// is dropped (so the member headline never appears twice). Kept bridges claim all their
// members so a later module (Across) can't repeat them either.
export function claimConnections(connections, used, keyOf) {
  const out = [];
  for (const c of connections || []) {
    const members = c.members || [];
    if (members.some(m => used.has(keyOf(m)))) continue;
    members.forEach(m => used.add(keyOf(m)));
    out.push(c);
  }
  return out;
}

// Claim "Across" sections ({ cat, cc, items }): filter each section's items to unused
// stories, mark them used, and drop sections left empty.
export function claimAcrossSections(sections, used, keyOf) {
  const out = [];
  for (const s of sections || []) {
    const items = claim(s.items || [], used, keyOf);
    if (items.length) out.push({ ...s, items });
  }
  return out;
}
