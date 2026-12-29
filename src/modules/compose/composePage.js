// X3a (AV.1) — the page COMPOSER, extracted PURE from FeedPage's dedupe cascade (was App.jsx
// ~5316-5494). It owns the "one story, one place" skeleton: the feed column excludes every key a
// higher-priority surface already claimed, collapses near-duplicates to one row per cluster, and
// then a shared used-key set lets the rail (Connections) exclude everything the column placed.
//
// This is a CHARACTERIZATION step (X3a): it reproduces the current behaviour EXACTLY, including the
// SILENT State-of-Play claims — SoP renders nowhere yet its selected keys are still in `placed`, so
// they are still withheld from the feed (and counted by sopClaimedCount). Ranking/ordering stays a
// caller closure (`rank`) so the impure helpers (scoreStory, interleave, geo-mix) keep FeedPage's
// scope and the output is byte-for-byte the same. X3b layers new rules on top; X3c removes the SoP
// claims once the composer places everything explicitly.

// Precedence of the feed column, highest first. Each entry is a Set of storyKeys already placed.
// A story in any of them is withheld from the deduped feed (so it appears once, in the top surface).
export function composePage({ feedItems = [], placed = [], storyKey, onePerCluster, rank } = {}) {
  const key = storyKey || (a => a);
  const isPlaced = k => placed.some(s => s && s.has && s.has(k));
  const base = onePerCluster(feedItems.filter(a => !isPlaced(key(a))));
  const dedupedFeed = typeof rank === 'function' ? rank(base) : base;
  return { dedupedFeed };
}

// The ONE shared used-key set: the feed column's placed surfaces + the deduped feed itself. The rail
// (Connections / Across) claims only from what is left, so a story never appears in both column and
// rail. Mirrors the old inline union exactly.
export function composeUsedSet({ placed = [], dedupedFeed = [], storyKey } = {}) {
  const key = storyKey || (a => a);
  const used = new Set();
  for (const s of placed) if (s && s.forEach) s.forEach(k => used.add(k));
  for (const a of dedupedFeed) used.add(key(a));
  return used;
}

// How many clusters State of Play CLAIMS per load while rendering nothing (SHOW_CATEGORY_SOP=false).
// Surfaced as __dbg.sop.claimedCount so the booth can see the size of the silent dependency X3c removes.
export function sopClaimedCount(sopShownKeys) {
  if (!sopShownKeys) return 0;
  return sopShownKeys.size != null ? sopShownKeys.size : (Array.isArray(sopShownKeys) ? sopShownKeys.length : 0);
}

// AV.2 A3 — every story's keys: the cluster rep, its nested members and the same-title copies dedupe()
// folded into `_dups`. Matching on all of them is what makes "one story, one place" hold across
// surfaces that each picked a DIFFERENT outlet's copy of the same story.
export function storyKeysOf(a, storyKey) {
  const key = storyKey || (x => x);
  const out = new Set();
  const walk = (x, depth) => {
    if (!x || depth > 3) return;
    out.add(key(x));
    for (const m of x._clusterMembers || []) if (m && m !== x) walk(m, depth + 1);
    for (const d of x._dups || []) if (d && d !== x) walk(d, depth + 1);
  };
  walk(a, 0);
  return [...out];
}

// AV.2 A3 — the final ASSEMBLY of a page, main column AND rail, in explicit precedence order:
//   hero → secondary (Top Stories) → Top Headlines → For Me → Also Moving → Moves & injuries →
//   Latest (remainder) → (Connections claims from `used` afterwards).
// slots: [{ id, rows, keysOf(row) → [keys], keep?:bool }]. A row any of whose keys an EARLIER slot
// already placed is dropped from its slot (`keep:true` slots — Top Stories — are never trimmed, they
// only claim). Returns { slots:{id:rows}, used:Set, dropped:[{id,key}] }. Pure.
export function composeLayout(slots = []) {
  const used = new Set();
  const out = {};
  const dropped = [];
  for (const s of slots) {
    if (!s) continue;
    const kept = [];
    for (const row of s.rows || []) {
      const keys = (s.keysOf ? s.keysOf(row) : [row]).filter(Boolean);
      if (!s.keep && keys.some(k => used.has(k))) { dropped.push({ id: s.id, key: keys[0] }); continue; }
      keys.forEach(k => used.add(k));
      kept.push(row);
    }
    out[s.id] = s.arrange ? s.arrange(kept) : kept; // R142: the order inside a slot, once repeats are out
  }
  return { slots: out, used, dropped };
}
