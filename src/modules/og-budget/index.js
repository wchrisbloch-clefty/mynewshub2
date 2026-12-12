// T5 + V3.3 — og:image enrichment budget (PURE, unit-tested). A rolling 60s window ≈ one page load.
// Two ceilings: ≤24 /api/extract calls GLOBALLY across all categories (so a multi-category load can't
// fire ~127 calls), AND ≤8 per category (V3.3 — so one category can't spend the whole budget and leave
// the others imageless). ogBudgetTake(n, cat) reserves up to n, bounded by whichever ceiling binds.
export const OG_BUDGET_MAX = 24, OG_BUDGET_WINDOW = 60e3, OG_PER_CAT_MAX = 8;
let _ogBudget = { count: 0, at: 0, byCat: {} };

export function ogBudgetTake(n, cat, now = Date.now()) {
  if (now - _ogBudget.at > OG_BUDGET_WINDOW) _ogBudget = { count: 0, at: now, byCat: {} };
  const catUsed = cat ? (_ogBudget.byCat[cat] || 0) : 0;
  const catRoom = cat ? Math.max(0, OG_PER_CAT_MAX - catUsed) : Infinity; // V3.3: per-category ceiling
  const take = Math.max(0, Math.min(n | 0, OG_BUDGET_MAX - _ogBudget.count, catRoom));
  _ogBudget.count += take;
  if (cat) _ogBudget.byCat[cat] = catUsed + take;
  return take;
}

// X6: enrichments served for FREE from the 24h cache / negative-host cache (no /api/extract). Split
// out so the report shows attemptedNonCached (real network spends) vs cachedFree (served free).
let _cachedFree = 0;
export function ogNoteCached(n = 1) { _cachedFree += Math.max(0, n | 0); }

// Snapshot for the ?debug report (never mutates state).
export function ogBudgetState() {
  return { attempted: _ogBudget.count, attemptedNonCached: _ogBudget.count, cachedFree: _cachedFree, max: OG_BUDGET_MAX, perCatMax: OG_PER_CAT_MAX, byCat: { ..._ogBudget.byCat } };
}

// Tests only — reset the rolling window deterministically.
export function __resetOgBudget() { _ogBudget = { count: 0, at: 0, byCat: {} }; _cachedFree = 0; }
