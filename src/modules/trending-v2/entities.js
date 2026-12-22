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
export const ENTITY_MIN_STORIES = 3, ENTITY_MIN_OUTLETS = 2;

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
    .sort((a, b) => b[1] - a[1] || b[0].length - a[0].length || a[0].localeCompare(b[0]))
    // R56: overlapping keys are ONE topic — keep the stronger (more stories; tie → the longer phrase)
    .filter(([e, n], i, arr) => !arr.some(([e2, n2], j) => j !== i && e2 !== e && (` ${e2} `.includes(` ${e} `) || ` ${e} `.includes(` ${e2} `)) && (n2 > n || (n2 === n && e2.length > e.length))))
    .slice(0, max);
  const top = ranked.length ? ranked[0][1] : 1;
  // Title-case the display label from the normalized key.
  const tc = s => s.replace(/\b\w/g, c => c.toUpperCase());
  return ranked.map(([e, n]) => ({ term: tc(e), key: e, count: n, outlets: (outletsOf.get(e) || new Set()).size, weight: Math.max(0.12, n / top), reason: reasonLine((newest.get(e) || {}).title) }))
    .filter((r) => r.reason && r.reason.toLowerCase() !== r.key); // R10: a bare word with no reason is dropped
}

// R56 — TOPIC rows for every page's Trending strip, from the page's own news window (the external
// signal pool — Google Trends 10, Wikipedia 25, HN 2-3 — mostly died on the gates, so Home showed 0 rows
// while ~1,850 clusters sat in the window). Same engine as Sports (R51 rules: ≥3 distinct stories from
// ≥2 outlets, no promo/betting headlines, no list mentions, no openers/generic words). A lone famous name
// ("Trump") is not a topic by itself; Alt-view outlets alone never create one; the category label comes
// from the SUPPORTING stories, never from the page. Ordered by outlets × velocity.
export const SOLO_NAMES = new Set(['trump', 'biden', 'harris', 'vance', 'musk', 'putin', 'xi', 'netanyahu', 'zelensky', 'obama', 'pelosi', 'schumer']);
export function topicTrends(items, { max = 10, isAlt = () => false, now = Date.now(), exclude = null, keyOf = null } = {}) {
  const pool = (items || []).filter(a => a && a.title && !isAlt(a.source));
  const H = 3600e3;
  const rows = [];
  for (const r of rankTrendingEntities(pool, { max: 40 })) {
    if (!r.key.includes(' ') && SOLO_NAMES.has(r.key)) continue;
    const re = new RegExp(`\\b${r.key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
    const sup = pool.filter(a => re.test(a.title));
    if (!sup.length) continue;
    const cats = new Map(); for (const a of sup) cats.set(a.cat, (cats.get(a.cat) || 0) + 1);
    const cat = [...cats.entries()].sort((x, y) => y[1] - x[1])[0][0] || null;
    const times = sup.map(a => new Date(a.pubDate).getTime()).filter(Number.isFinite);
    const since = times.length ? Math.max(1, Math.round((now - Math.min(...times)) / H)) : null;
    const recent = times.filter(t => now - t <= 3 * H).length;
    const velocity = sup.length ? recent / sup.length : 0;
    if (exclude && keyOf && exclude.has(keyOf(r.term))) continue;
    rows.push({ term: r.term, cat, outlets: r.outlets, _topic: true, signals: ['news'], extCount: 2, matchedKey: r.key, matchedTitle: r.reason,
      why: `${r.reason} · ${r.count} stories · ${r.outlets} outlets${since ? ` · since ${since}h` : ''}`, _score: r.outlets * (1 + velocity), stories: r.count });
  }
  return rows.sort((a, b) => b._score - a._score).slice(0, max);
}
