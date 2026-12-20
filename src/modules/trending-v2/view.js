// AL2 — pure view helpers for the Trending surface (unit-tested in trending-view.test.mjs).
// Keeps the component thin: status, fallback "Heating up" lane, and the copy strings.

// Given the per-signal debug results, decide the surface status.
// 'error' only when EVERY external signal failed (so we fall back to our own clusters);
// 'ok' otherwise (even if a lane is empty — that's a message, not an error).
export function trendingStatus(sig) {
  const s = sig || {};
  const names = ['googleTrends', 'wikipedia', 'hn'];
  const tried = names.filter((n) => s[n]);
  if (!tried.length) return 'loading';
  const anyOk = tried.some((n) => s[n] && s[n].ok && (s[n].count || 0) > 0);
  return anyOk ? 'ok' : 'error';
}

// "Heating up" = our OWN in-feed clusters, ranked by distinct-outlet count, for when the
// external trend sources are unreachable. Never empty-crashes; caps the list.
export function heatingUp(clusters, max = 8) {
  return (clusters || [])
    .filter((c) => c && c.title && (c.outlets || 0) >= 2)
    .sort((a, b) => (b.outlets || 0) - (a.outlets || 0))
    .slice(0, max)
    .map((c) => ({ term: c.title, tier: 'heating', why: `${c.outlets} outlets`, key: c.key }));
}

// Copy strings (one place, so the component and tests agree).
export const TRENDING_COPY = {
  errorRetry: 'Couldn’t reach trend sources',
  beyondEmpty: 'Nothing outside your interests is trending right now',
  inEmpty: 'Nothing trending in your interests yet',
  stripEmpty: 'Nothing trending in your lanes right now', // R10: a Trending module never renders a blank body
};

// Cache age in whole minutes from a stored timestamp (for the ?debug block). null when unknown.
export function cacheAgeMin(fetchedAt, now = Date.now()) {
  if (!fetchedAt) return null;
  return Math.max(0, Math.round((now - fetchedAt) / 60000));
}
