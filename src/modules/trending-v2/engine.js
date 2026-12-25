// AJ2: Trending v2 — the PURE engine (no fetch, no React, no app state). Matching is by ENTITY, not
// token overlap, with an ambiguity guard so "Houston Texans" never trends a "Houston flooding" story.
// Scoring is independent-signal agreement; lanes split "In your world" vs "Beyond your world".
import { entityTokens } from '../clustering/entity.js';

// Entity tokens that are too ambiguous to match on ALONE (a common place, or a word that is also a
// company/fruit/etc.). A lone shared ambiguous token is NOT a match; it needs a second shared token.
const AMBIGUOUS = new Set([
  'houston', 'texas', 'washington', 'york', 'jordan', 'turkey', 'georgia', 'phoenix', 'memphis',
  'apple', 'amazon', 'alphabet', 'meta', 'oracle', 'shell', 'bp', 'orange', 'subway', 'visa',
  'paris', 'london', 'chicago', 'austin', 'dallas', 'boston', 'brooklyn', 'florida', 'ohio',
  // AV.2 J2 (B4): demonyms / generic adjectives never match on their own ("American Pie (song)" was
  // matched to "American Energy Snapshot" and labelled Energy).
  'american', 'america', 'national', 'united', 'states', 'world', 'global', 'international', 'federal', 'first', 'north', 'south', 'east', 'west', 'new', 'great', 'royal', 'british', 'european', 'chinese', 'russian',
]);
const isDistinctive = (tok) => tok.length >= 4 && !AMBIGUOUS.has(tok);

/** Entity-token overlap between a trend term's text and a cluster title (+optional dek). */
export function sharedEntities(trendText, clusterText) {
  const a = entityTokens(trendText || '');
  const b = entityTokens(clusterText || '');
  const shared = [];
  for (const t of a) if (b.has(t)) shared.push(t);
  return shared;
}

/**
 * Does a trend term match a cluster? True when they share >=1 DISTINCTIVE entity token, OR share >=2
 * entity tokens total (ambiguous tokens count toward the "2", so "Apple iPhone" vs "Apple unveils
 * iPhone" matches, but bare "Apple" vs "Apple pie recipe" does not).
 */
export function trendMatchesCluster(trendText, clusterText) {
  const shared = sharedEntities(trendText, clusterText);
  if (shared.length >= 2) return true;
  if (shared.length === 1 && isDistinctive(shared[0])) return true;
  return false;
}

// ── Scoring: independent-signal agreement ──────────────────────────────────────
// signals: a Set/array of signal ids present for this trend. Independent external signals are
// gtrends/wikipedia/hn/gdelt; "velocity" is our OWN feed (never counts as external agreement).
const EXTERNAL = ['gtrends', 'wikipedia', 'hn', 'gdelt'];
export function scoreTrend(signals = []) {
  const set = new Set(signals);
  const ext = EXTERNAL.filter((s) => set.has(s));
  if (ext.length >= 2) return { tier: 'worldwide', label: 'Trending worldwide', rank: 3 };
  if (ext.length === 1) return { tier: 'rising', label: 'Rising', rank: 2 };
  if (set.has('velocity')) return { tier: 'heating', label: 'Heating up', rank: 1 };
  return { tier: 'none', label: '', rank: 0 };
}

// A human "why" line from the signals + their detail (e.g. "Google Trends US + 14 outlets").
export function whyLine(signalDetail = {}) {
  const parts = [];
  if (signalDetail.gtrends) parts.push(`Google Trends ${signalDetail.gtrends}`);
  if (signalDetail.wikipedia) parts.push(`Wikipedia ${signalDetail.wikipedia}`);
  if (signalDetail.hn) parts.push('Hacker News');
  if (signalDetail.gdelt) parts.push('GDELT spike');
  if (signalDetail.velocity) parts.push(`${signalDetail.velocity} outlet${signalDetail.velocity === 1 ? '' : 's'}`);
  return parts.join(' + ');
}

// ── Lanes ───────────────────────────────────────────────────────────────────────
// "In your world" = matches an interest/follow label, or a Houston/energy focus term. Everything else
// that is trending but matches NOTHING the reader follows goes to "Beyond your world" (discovery).
// AN2: CB's standing focus areas — matched against trends even without an explicit follow, so
// "In your world" is rarely empty. Houston/energy + AI & tech + Kentucky/Louisville + his teams.
const FOCUS_RE = /\b(houston|harris county|bellaire|meyerland|river oaks|west university|energy|oil|gas|lng|refinery|pipeline|ercot|grid|a\.?i\.?|artificial intelligence|openai|anthropic|nvidia|semiconductor|kentucky|louisville|rockets|texans|astros|dallas stars)\b/i;
// AP10: exported predicates so the lane builder can SEED "In your world" from CB's own feed
// clusters (not only from external trend lists) when the global trends under-fill his lane.
export function inFocus(text) { return FOCUS_RE.test(String(text || '')); }
// R19 (b): the focus term a title qualified on ("pipeline", "gas") — the TOPIC of a lane row.
export function focusTermOf(text) { const m = String(text || '').match(FOCUS_RE); return m ? m[1].toLowerCase() : null; }
export function matchesInterests(text, interests = []) {
  const t = String(text || '').toLowerCase();
  const labels = (interests || []).map((i) => String(i.label || i).toLowerCase()).filter((l) => l.length >= 3);
  return labels.some((l) => t.includes(l) || trendMatchesCluster(text || '', l));
}
export function assignLane(trend, { interests = [] } = {}) {
  const text = (trend.term || '') + ' ' + (trend.matchedTitle || '');
  if (matchesInterests(text, interests) || FOCUS_RE.test(text)) return 'in';
  return 'beyond';
}

// ── In-feed velocity (S4): distinct-outlet growth vs a stored snapshot ~30-60 min ago ─────────────
// No polling: the snapshot ring is written on each NATURAL refresh. `clusters` = [{key, outlets:Set|n}].
export function updateVelocitySnapshot(ring = [], clusters = [], now = Date.now(), { keepMs = 2 * 3600e3 } = {}) {
  const counts = {};
  for (const c of clusters) counts[c.key] = typeof c.outlets === 'number' ? c.outlets : (c.outlets ? c.outlets.size : 0);
  const next = [...ring, { at: now, counts }].filter((s) => now - s.at <= keepMs);
  return next.slice(-12); // cap the ring
}
/** Outlet growth for a cluster vs the OLDEST snapshot in the window (default ≥20 min old). */
export function velocityFor(ring = [], key, nowCount, now = Date.now(), { minAgeMs = 20 * 60e3 } = {}) {
  const old = ring.find((s) => now - s.at >= minAgeMs);
  if (!old || old.counts[key] == null) return 0;
  return Math.max(0, nowCount - old.counts[key]);
}

// ── Region blend ─────────────────────────────────────────────────────────────────
// Combine per-geo Google-Trends term lists into one "World" list: a term's blend score is how many
// geos it appears in (agreement across countries), tie-broken by best per-geo rank.
export function blendRegions(byGeo = {}) {
  const agg = new Map();
  for (const [geo, terms] of Object.entries(byGeo)) {
    (terms || []).forEach((term, i) => {
      const k = String(term).toLowerCase();
      const cur = agg.get(k) || { term, geos: new Set(), bestRank: Infinity };
      cur.geos.add(geo); cur.bestRank = Math.min(cur.bestRank, i);
      agg.set(k, cur);
    });
  }
  return [...agg.values()]
    .map((v) => ({ term: v.term, geoCount: v.geos.size, bestRank: v.bestRank }))
    .sort((a, b) => b.geoCount - a.geoCount || a.bestRank - b.bestRank);
}
