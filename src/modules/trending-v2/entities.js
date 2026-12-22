// W2 (AV) — Sports Trending as a ranked ENTITY list (PURE, unit-tested). Replaces the corny keyword
// cloud (generic words + ☆ stars + dashed borders). Extracts the distinctive entities people actually
// search — proper-noun people/teams/events — from the loaded sports headlines, drops a stoplist of
// generic sport words (league names, sport names, "college", "playoff", "betting", "season", "week",
// "game", "team", "coach"…), and returns up to `max` rows with a proportional weight for a thin bar.

// Generic sport words that must never be a trending entity.
export const STOP_WORDS = new Set([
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

const norm = s => String(s || '').toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, ' ').trim();

// Distinctive entities in one title: multi-word Capitalised phrases (people/teams/orgs) plus
// single Capitalised proper nouns ≥4 chars. Lowercased + stoplisted.
export function entitiesOf(title) {
  const out = [];
  if (PROMO_TITLE_RE.test(String(title || ''))) return []; // R51: promo/betting ad contributes nothing
  const text = String(title || '').replace(LIST_RE, ' '); // R51: list mentions removed before extraction
  const multi = /\b([A-Z][a-zA-Z0-9.&'-]+(?:\s+[A-Z][a-zA-Z0-9.&'-]+)+)\b/g;
  let m; const covered = [];
  // A6: a phrase made only of stop words ("Live Stream", "Tv Channel") is not an entity either.
  while ((m = multi.exec(text))) {
    // R56: trim stop words off the ends ("What Eisenkot" → eisenkot) and short tail tokens ("Red Cross HQ"
    // → red cross), so one topic is one key; credit a phrase's leading name too ("Xbox Live" → xbox).
    let ws = norm(m[1]).split(' ');
    while (ws.length && STOP_WORDS.has(ws[0])) ws.shift();
    while (ws.length > 1 && (STOP_WORDS.has(ws[ws.length - 1]) || ws[ws.length - 1].replace(/[^a-z]/g, '').length <= 2)) ws.pop();
    const p = ws.join(' ');
    if (!p || STOP_WORDS.has(p) || ws.every(w => STOP_WORDS.has(w))) continue;
    out.push(p); covered.push(p);
    if (ws.length > 1 && ws[0].length >= 4 && !STOP_WORDS.has(ws[0])) out.push(ws[0]);
  }
  const single = /\b([A-Z][a-zA-Z]{3,})\b/g;
  while ((m = single.exec(text))) {
    const w = norm(m[1]);
    if (STOP_WORDS.has(w)) continue;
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
// R66: the word-count engines (rankTrendingEntities, topicTrends) are gone — a row is a TOPIC now, built in
// threads/topics.js. This file keeps the shared vocabulary (stop words, name extraction, clipped reasons).
export const SOLO_NAMES = new Set(['trump', 'biden', 'harris', 'vance', 'musk', 'putin', 'xi', 'netanyahu', 'zelensky', 'obama', 'pelosi', 'schumer']);
