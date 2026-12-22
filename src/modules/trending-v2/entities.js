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
  // R51: question words / sentence openers / listing words are never an entity ("What", "Apps", "Best").
  'what', 'how', 'why', 'who', 'when', 'where', 'which', 'apps', 'app', 'best', 'top', 'new', 'latest', 'next',
  'here', 'this', 'that', 'these', 'those', 'after', 'before', 'inside', 'sources', 'source', 'insider', 'report',
  'every', 'year', 'years', 'classic', 'winners', 'winner', 'bonus', 'bonuses', 'promo', 'promos', 'code', 'codes',
  'sportsbook', 'sportsbooks', 'parlay', 'parlays', 'pick', 'picks', 'prediction', 'predictions', 'bets', 'bet',
]);
// R51: a sportsbook / betting promo or bonus ad is never an entity SOURCE (live: "Apps" from "Best AZ
// Sportsbook Promos & Apps", "Chiefs" from "Week 15 NFL betting promos: Get almost $4,000 in bonuses").
export const PROMO_TITLE_RE = /\b(promos?|bonus(es)?|betting|odds|sportsbooks?|parlays?|picks?|bet365|free bets?|wager\w*)\b/i;
// R51: a LIST mention ("down to Florida, Kentucky and Tennessee") does not count for any entity in it.
const LIST_RE = /\b[A-Z][\w.&'-]+(?:\s[A-Z][\w.&'-]+)?(?:,\s+[A-Z][\w.&'-]+(?:\s[A-Z][\w.&'-]+)?)+,?\s+(?:and|or)\s+[A-Z][\w.&'-]+(?:\s[A-Z][\w.&'-]+)?/g;
export const ENTITY_MIN_STORIES = 3, ENTITY_MIN_OUTLETS = 2;

const norm = s => String(s || '').toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, ' ').trim();

// Distinctive entities in one title: multi-word Capitalised phrases (people/teams/orgs) plus
// single Capitalised proper nouns ≥4 chars. Lowercased + stoplisted.
function entitiesOf(title) {
  const out = [];
  if (PROMO_TITLE_RE.test(String(title || ''))) return []; // R51: promo/betting ad contributes nothing
  const text = String(title || '').replace(LIST_RE, ' '); // R51: list mentions removed before extraction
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

// R10: every Sports Trending row needs a one-line REASON (live: bare "Miami", "Iowa", "Texas Tech",
// "Texas"). The reason is the newest headline carrying the entity, clipped at a word boundary; a row
// with no usable reason is dropped.
export function reasonLine(title, max = 64) {
  let t = String(title || '').replace(/\s+[-–|]\s+[^-–|]{2,40}$/, '').replace(/\s+/g, ' ').trim(); // drop a " - Publisher" tail
  if (t.length <= max) return t;
  const cut = t.slice(0, max); const sp = cut.lastIndexOf(' ');
  return (sp > 24 ? cut.slice(0, sp) : cut).replace(/[,:;\s-]+$/, '') + '…';
}
export function rankTrendingEntities(items, { max = 6 } = {}) {
  const freq = new Map();
  const newest = new Map(); // entity → { t, title }
  const outletsOf = new Map(); // R51: entity → Set(outlet)
  const storySeen = new Set();
  for (const a of items || []) {
    const sk = String((a && a.title) || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 80);
    if (!sk || storySeen.has(sk)) continue; storySeen.add(sk); // distinct stories only
    const seen = new Set(); // one story contributes an entity at most once
    const ts = new Date(a && a.pubDate).getTime() || 0;
    for (const e of entitiesOf((a && a.title) || '')) {
      if (seen.has(e)) continue; seen.add(e);
      freq.set(e, (freq.get(e) || 0) + 1);
      if (!outletsOf.has(e)) outletsOf.set(e, new Set()); outletsOf.get(e).add(String((a && a.source) || '?').toLowerCase());
      const cur = newest.get(e); if (!cur || ts > cur.t) newest.set(e, { t: ts, title: a.title });
    }
  }
  const ranked = [...freq.entries()]
    .filter(([e, n]) => n >= ENTITY_MIN_STORIES && (outletsOf.get(e) || new Set()).size >= ENTITY_MIN_OUTLETS && e.length >= 4) // R51: ≥3 distinct stories from ≥2 outlets
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, max);
  const top = ranked.length ? ranked[0][1] : 1;
  // Title-case the display label from the normalized key.
  const tc = s => s.replace(/\b\w/g, c => c.toUpperCase());
  return ranked.map(([e, n]) => ({ term: tc(e), key: e, count: n, outlets: (outletsOf.get(e) || new Set()).size, weight: Math.max(0.12, n / top), reason: reasonLine((newest.get(e) || {}).title) }))
    .filter((r) => r.reason && r.reason.toLowerCase() !== r.key); // R10: a bare word with no reason is dropped
}
