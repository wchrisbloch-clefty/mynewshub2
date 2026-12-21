import { clusterStories } from '../clustering/index.js'; // R20 (a)
// W3 (AV) — Sports rail selection (PURE, unit-tested). Turns the data the app ALREADY has (the ESPN
// scoreboard store + the loaded feed) into the rail's modules. No fetch here. Missing fields are
// hidden by the caller (never guessed). ESPN response shapes are MOCKED in tests / NEEDS-DEVICE live.

const lc = s => String(s || '').toLowerCase();

// X1 (CB): matching is LEAGUE-SCOPED. A followed team only matches an event of its OWN league,
// then by id/abbr/name within that league. This is why "HOU" no longer resolves Texans (NFL),
// Rockets (NBA) and Astros (MLB) to the same game: the league gate runs first.
// Normalize a league value (ESPN path or short key) to the short key. Mirrors App's LEAGUES.
const _LK = { nfl:'nfl', nba:'nba', mlb:'mlb', cfb:'cfb', cbb:'cbb',
  'college-football':'cfb', 'mens-college-basketball':'cbb' };
export const leagueKey = v => _LK[lc(v)] || lc(v);

// Flatten scoresByLeague (keyed by league) into games each tagged with their league key,
// so teamInGame can compare leagues even after the flatten.
function flattenWithLeague(scoresByLeague = {}) {
  return Object.entries(scoresByLeague || {}).flatMap(([lg, list]) =>
    (list || []).filter(Boolean).map(g => (g.league ? g : { ...g, league: lg })));
}

function teamInGame(t, g) {
  // League gate first: if both sides declare a league and they differ, never a match.
  if (g.league && t.league && leagueKey(t.league) !== leagueKey(g.league)) return false;
  // Strongest signal: ESPN team id, when both the team and the game carry it (NEEDS-DEVICE live).
  if (t.id != null && (String(t.id) === String(g.homeId) || String(t.id) === String(g.awayId))) return true;
  const keys = [lc(t.match), lc(t.team), lc(t.name)].filter(k => k && k.length > 1);
  const fields = [lc(g.homeName), lc(g.awayName), lc(g.homeAbbr), lc(g.awayAbbr)];
  return keys.some(k => fields.some(f => f && (f === k || f.includes(k) || k.includes(f))));
}
function sideOf(t, g) { // 'home' | 'away' | null
  const keys = [lc(t.match), lc(t.team), lc(t.name)].filter(Boolean);
  if (keys.some(k => lc(g.homeName).includes(k) || lc(g.homeAbbr) === k)) return 'home';
  if (keys.some(k => lc(g.awayName).includes(k) || lc(g.awayAbbr) === k)) return 'away';
  return null;
}
const ts = g => new Date(g && g.date).getTime();

// Stable per-team key for the cached-logo map (league-scoped so two "Kentucky" teams differ).
export function teamLogoKey(t) { return leagueKey(t && t.league) + ':' + lc((t && (t.name || t.team || t.match)) || ''); }

// Per followed team (≤max): logo, name, record, and the next game or last result — or "Offseason"
// when the team has no games in the store at all.
export function myTeamsSnapshot(teams, scoresByLeague = {}, now = Date.now(), { max = 7 } = {}) {
  const all = flattenWithLeague(scoresByLeague);
  return (teams || []).slice(0, max).map(t => {
    const games = all.filter(g => teamInGame(t, g));
    const name = t.name || t.team || t.match || '';
    if (!games.length) return { name, league: t.league || '', logo: '', record: '', state: 'offseason' };
    const side = g => sideOf(t, g);
    const logo = (() => { for (const g of games) { const s = side(g); if (s === 'home' && g.homeLogo) return g.homeLogo; if (s === 'away' && g.awayLogo) return g.awayLogo; } return ''; })();
    const record = (() => { for (const g of games) { const s = side(g); if (s === 'home' && g.homeRecord) return g.homeRecord; if (s === 'away' && g.awayRecord) return g.awayRecord; } return ''; })();
    const live = games.find(g => g.state === 'in');
    const upcoming = games.filter(g => g.state === 'pre' && ts(g) >= now - 3600e3).sort((a, b) => ts(a) - ts(b))[0];
    const finals = games.filter(g => g.state === 'post').sort((a, b) => ts(b) - ts(a))[0];
    let next = null, last = null;
    if (live) next = { live: true, oppAbbr: side(live) === 'home' ? live.awayAbbr : live.homeAbbr, score: `${live.awayScore}-${live.homeScore}` };
    else if (upcoming) { const s = side(upcoming); next = { when: upcoming.date, home: s === 'home', oppAbbr: s === 'home' ? upcoming.awayAbbr : upcoming.homeAbbr }; }
    else if (finals) {
      const s = side(finals); const my = Number(s === 'home' ? finals.homeScore : finals.awayScore);
      const opp = Number(s === 'home' ? finals.awayScore : finals.homeScore);
      last = { result: my > opp ? 'W' : my < opp ? 'L' : 'T', score: `${Math.max(my, opp)}-${Math.min(my, opp)}`, oppAbbr: s === 'home' ? finals.awayAbbr : finals.homeAbbr };
    }
    return { name, league: t.league || '', logo, record, state: 'active', next, last };
  });
}

// Scores & schedule: live → today's upcoming → finals in the last 3h; followed teams first; ≤max.
export function scheduleRows(scoresByLeague = {}, followedTeams = [], now = Date.now(), { max = 8 } = {}) {
  const all = flattenWithLeague(scoresByLeague);
  const isFollowed = g => (followedTeams || []).some(t => teamInGame(t, g));
  const bucket = g => g.state === 'in' ? 0 : (g.state === 'pre' && ts(g) >= now ? 1 : (g.state === 'post' && ts(g) >= now - 3 * 3600e3 ? 2 : 3));
  return all
    .map(g => ({ g, b: bucket(g), fav: isFollowed(g) ? 0 : 1 }))
    .filter(x => x.b < 3)
    .sort((a, b) => a.b - b.b || a.fav - b.fav || (a.b === 1 ? ts(a.g) - ts(b.g) : ts(b.g) - ts(a.g)))
    .slice(0, max)
    .map(x => x.g);
}

// Moves & injuries: feed items whose title matches a transaction/injury lexicon; followed first; ≤max.
export const MOVES_RE = /\b(out for|questionable|doubtful|rules? out|ruled out|injured reserve|\bIR\b|day-to-day|tears? (?:an? )?acl|concussion|trade[ds]?|traded|signs?|signed|re-signs?|released|waived|suspend(?:ed|s)?|fir(?:e|es|ed|ing)|hir(?:e|es|ed|ing)|promoted|activated|placed on|transfer portal|retires?|retirement|opts out|contract extension)\b/i;
// X5.5f — a real move is DECLARATIVE and about a named team/player. Reject modal/speculative framings
// ("could/should/would/might trade", "targets", "buyout cost", "no plan to retire"), listicles that
// open with a number ("10 transfer portal targets", "3 teams that should…") and questions.
const MOVES_SPECULATION_RE = /\b(could|should|would|might|may|projected|predict(?:s|ed|ion)?|rumou?r(?:ed|s)?|reportedly|expected to|likely to|poised to|\btargets?\b|buyout cost|would cost|no plan to|plans? to|eyeing|linked to|candidates?|wish ?list|trade (?:bait|candidates?)|mock|if )\b/i;
export function movesInjuries(items, followedTeams = [], now = Date.now(), { max = 5 } = {}) {
  const seen = new Set(); const out = [];
  const declarative = a => {
    const title = a.title || '';
    if (!MOVES_RE.test(title)) return false;
    if (/^\s*\d/.test(title)) return false;            // listicle opening with a number
    if (/\?\s*$/.test(title)) return false;            // a question is not a transaction
    if (MOVES_SPECULATION_RE.test(title)) return false; // modal / speculation / "targets" / "buyout cost"
    // must name a team or player (a proper noun somewhere in the title)
    if (!/[A-Z][a-zA-Z.'’-]{2,}/.test(title)) return false;
    return true;
  };
  const scored = (items || [])
    .filter(a => a && a.title && declarative(a))
    .map(a => ({ a, fav: (followedTeams || []).some(t => lc(a.title).includes(lc(t.match) || '\u0000') || lc(a.title).includes(lc(t.name) || '\u0000')) ? 0 : 1, t: new Date(a.pubDate).getTime() || 0 }))
    .sort((x, y) => x.fav - y.fav || y.t - x.t);
  // R20 (a): one transaction, one row — the same-event clusterer runs on this module too ("Magic's Goga
  // Bitadze out for season with ruptured pectoral tendon" + "Magic's Bitadze out for season" were two rows).
  const clusterOf = new Map();
  for (const c of clusterStories(scored.map(x => x.a))) for (const m of (c._clusterMembers || [c])) clusterOf.set(m, c);
  const usedClusters = new Set();
  for (const { a } of scored) {
    const c = clusterOf.get(a); if (c && usedClusters.has(c)) continue; if (c) usedClusters.add(c);
    const k = (a.title || '').slice(0, 48).toLowerCase(); if (seen.has(k)) continue; seen.add(k); out.push(a); if (out.length >= max) break;
  }
  return out;
}
