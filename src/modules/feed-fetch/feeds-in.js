// R115 — how many of a category's feeds have answered (an empty, failed or timed-out answer is an answer). loadCat writes
// it, the Briefing reads it; nobody else is told, so a late feed costs the rest of the app nothing.
const m = {}, subs = new Set();
export const feedsIn = (cat, n, of) => { m[cat] = { in: n, of }; subs.forEach(f => f()); };
export const feedCounts = () => m;
export const onFeedsIn = f => { subs.add(f); return () => subs.delete(f); };
