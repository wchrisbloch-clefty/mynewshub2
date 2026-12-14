// W2 (AV) — Sports Trending as a ranked ENTITY list (PURE, unit-tested). Replaces the corny keyword
// cloud (generic words + ☆ stars + dashed borders). Extracts the distinctive entities people actually
// search — proper-noun people/teams/events — from the loaded sports headlines, drops a stoplist of
// generic sport words (league names, sport names, "college", "playoff", "betting", "season", "week",
// "game", "team", "coach"…), and returns up to `max` rows with a proportional weight for a thin bar.

// Generic sport words that must never be a trending entity.
const STOP = new Set([
  'nfl', 'nba', 'mlb', 'nhl', 'ncaa', 'cfb', 'cbb', 'mls', 'wnba', 'pga', 'ufc',
  'football', 'basketball', 'baseball', 'hockey', 'soccer', 'golf', 'tennis', 'racing',
  'college', 'playoff', 'playoffs', 'betting', 'sports', 'sport', 'season', 'week', 'game', 'games',
  'team', 'teams', 'coach', 'coaches', 'league', 'match', 'matchup', 'standings', 'schedule',
  'news', 'update', 'report', 'rankings', 'ranking', 'poll', 'odds', 'score', 'scores', 'today',
  'win', 'loss', 'wins', 'losses', 'vs', 'draft', 'trade', 'star', 'stars',
  // AV.2 A6 (D9 Trending): broadcast / listing words are never a trending entity.
  'time', 'live', 'stream', 'live stream', 'tv', 'channel', 'tv channel', 'highlights', 'preview', 'recap',
  'watch', 'how to watch', 'kickoff', 'tipoff', 'final', 'halftime', 'weekend', 'tonight',
]);

const norm = s => String(s || '').toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, ' ').trim();

// Distinctive entities in one title: multi-word Capitalised phrases (people/teams/orgs) plus
// single Capitalised proper nouns ≥4 chars. Lowercased + stoplisted.
function entitiesOf(title) {
  const out = [];
  const text = String(title || '');
  const multi = /\b([A-Z][a-zA-Z0-9.&'-]+(?:\s+[A-Z][a-zA-Z0-9.&'-]+)+)\b/g;
  let m; const covered = [];
  // A6: a phrase made only of stop words ("Live Stream", "Tv Channel") is not an entity either.
  while ((m = multi.exec(text))) { const p = norm(m[1]); if (p && !STOP.has(p) && !p.split(' ').every(w => STOP.has(w))) { out.push(p); covered.push(p); } }
  const single = /\b([A-Z][a-zA-Z]{3,})\b/g;
  while ((m = single.exec(text))) {
    const w = norm(m[1]);
    if (STOP.has(w)) continue;
    if (covered.some(c => c.split(' ').includes(w))) continue; // already part of a multi-word entity
    out.push(w);
  }
  return out;
}

export function rankTrendingEntities(items, { max = 6 } = {}) {
  const freq = new Map();
  for (const a of items || []) {
    const seen = new Set(); // one story contributes an entity at most once
    for (const e of entitiesOf((a && a.title) || '')) {
      if (seen.has(e)) continue; seen.add(e);
      freq.set(e, (freq.get(e) || 0) + 1);
    }
  }
  const ranked = [...freq.entries()]
    .filter(([e, n]) => n >= 2 && e.length >= 4) // needs ≥2 stories to "trend"
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, max);
  const top = ranked.length ? ranked[0][1] : 1;
  // Title-case the display label from the normalized key.
  const tc = s => s.replace(/\b\w/g, c => c.toUpperCase());
  return ranked.map(([e, n]) => ({ term: tc(e), key: e, count: n, weight: Math.max(0.12, n / top) }));
}
