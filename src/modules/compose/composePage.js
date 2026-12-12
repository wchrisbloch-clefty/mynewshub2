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
