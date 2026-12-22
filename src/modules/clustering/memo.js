// R68: ONE bounded per-key memo. Startup recomputed the same per-TITLE features (bigrams, cluster key,
// tokens) in every page pass; each is a pure function of its key, so it is computed once.
// Callers must not mutate the returned value. When full it starts over (no eviction bookkeeping).
export function memo1(fn, cap = 8000) {
  const m = new Map();
  return (k) => { let v = m.get(k); if (v === undefined) { if (m.size >= cap) m.clear(); v = fn(k); m.set(k, v); } return v; };
}
