// T3: favorite-team ("★ MY TEAMS") badge scoring. A Sports story earns the badge only when it
// matches a followed team by WHOLE WORD and is not a niche (horse-racing / golf) story unless the
// followed team actually plays that sport. This fixes CB's bug where "Kentucky" (UK Basketball /
// UK Football, match:"Kentucky") lit up a "Kentucky Derby" horse-racing doping story: the old code
// used a plain substring `.includes('kentucky')`, so the state name inside "Kentucky Derby" scored.
const NICHE_SPORTS = new Set(['racing', 'golf']);

// W4g: bare place-name team tokens are ambiguous (state/city, horses, politics, betting). When a
// followed team's match token is one of these, the story must ALSO carry a league-lexicon term AND
// none of an excluded-domain term, or it does not count — so "Kentucky Derby", a Crestwood stud-farm
// story, "Kentucky Sports Betting" and a state-legislature item never badge UK Basketball, while
// "Kentucky bracketology" / a Mark Pope coaching story do.
const AMBIG_PLACE = new Set(['kentucky', 'houston', 'texas', 'memphis', 'washington', 'carolina', 'indiana', 'georgia', 'phoenix', 'orlando', 'buffalo', 'dallas', 'denver', 'miami', 'jacksonville', 'portland', 'utah', 'minnesota']);
const LEAGUE_LEX = /\b(basketball|football|baseball|hockey|soccer|wildcats?|volunteers?|tigers?|coach|head coach|bracketolog\w*|recruit\w*|transfer portal|quarterback|wide receiver|lineup|roster|playoffs?|tournament|ncaa|nfl|nba|mlb|nhl|cfb|cbb|sec|big ten|acc|matchup|standings|defense|offense|touchdown|rebounds?|home runs?|buyout|signee|commits?|depth chart|freshman|sophomore|junior|senior|guard|forward|center|pitcher|striker|routs?|beats?|defeat\w*|upsets?|tops|edges|downs|advances?|wins?|loss|lost|win|upset|rally|comeback|overtime|halftime|vs\.?|versus|game|star)\b|\b\d{1,3}[-–]\d{1,3}\b/i;
const EXCL_DOMAIN = /\b(derby|racing|thoroughbred|horse|horses|stud|crestwood|stallion|breeders|sportsbook|betting|promo code|bonus bet|odds boost|legislature|governor|senate|house bill|lawmakers?|ballot|zoo)\b/i;

// R37: the subject must be VERIFIED (whole phrase, not another school) — see team-match.js
import { teamMatchEvidence } from './team-match.js';
function teamMatches(text, t) {
  if (!teamMatchEvidence(text, t)) return false;
  const m = (t.match || '').toLowerCase();
  if (!m || !wordHit(text, m)) return false;
  if (AMBIG_PLACE.has(m)) return LEAGUE_LEX.test(text) && !EXCL_DOMAIN.test(text);
  return true;
}

// Whole-word containment: `m` must be bounded by non-alphanumerics (or string ends) at both sides,
// so "clemson" does not match "clemsonville" and a team's short name matches as a real word.
function wordHit(text, m) {
  if (!m) return false;
  const isWord = c => c !== undefined && /[a-z0-9]/.test(c);
  let from = 0, i;
  while ((i = text.indexOf(m, from)) !== -1) {
    if (!isWord(text[i - 1]) && !isWord(text[i + m.length])) return true;
    from = i + 1;
  }
  return false;
}

export function isNicheStory(text, nicheKws) {
  return (nicheKws || []).some(k => text.includes(k));
}

// Number of followed teams a story genuinely matches (its MY-TEAMS score). teams: [{match, sport}].
export function favScore(item, teams, { nicheKws = [] } = {}) {
  const text = (((item && item.title) || '') + ' ' + ((item && item.desc) || '')).toLowerCase();
  const niche = isNicheStory(text, nicheKws);
  let n = 0;
  for (const t of teams || []) {
    const m = (t.match || '').toLowerCase();
    if (!m) continue;
    // A stick-and-ball team never badges a racing/golf story (the Kentucky-Derby false match).
    if (niche && !NICHE_SPORTS.has((t.sport || '').toLowerCase())) continue;
    if (teamMatches(text, t)) n++; // W4g: ambiguous place names require a league term, no excluded domain
  }
  return n;
}

// V1c (badge truth): the display NAME of the first followed team a story genuinely matches, for the
// "★ MY TEAMS · <team>" badge — or null when the story names no followed team (so the badge never
// appears on a story that doesn't actually name a team, e.g. the Thoroughbred racing hero). Same
// whole-word + niche-sport guards as favScore.
// R20 (b): the LABEL needs the team in the TITLE — "Jaguars' Travis Hunter climbs NFL rankings with
// clutch INT" wore "MY TEAMS · Texans" because the Texans were only in the summary. (No roster data is
// ingested, so a roster-player match is not available; the title must name the team.)
export function favTeamName(item, teams, { nicheKws = [] } = {}) {
  const text = ((item && item.title) || '').toLowerCase();
  const niche = isNicheStory(text, nicheKws);
  for (const t of teams || []) {
    const m = (t.match || '').toLowerCase();
    if (!m) continue;
    if (niche && !NICHE_SPORTS.has((t.sport || '').toLowerCase())) continue;
    if (teamMatches(text, t) || nickHit(text, t)) return t.name || t.team || (t.match ? t.match.replace(/\b\w/g, c => c.toUpperCase()) : null);
  }
  return null;
}
// R25: R20 moved the label to the TITLE, but follow records carry the FULL name as `match` ("Houston
// Texans") while headlines say "Texans'…" — the title-only check never fired for a real Texans story.
// The team NICKNAME (the record's `team`, else the last word of `match`) as a whole word counts too —
// unless it is an ambiguous place word (those keep the league-term guard via teamMatches).
function nickHit(text, t) {
  if (!teamMatchEvidence(text, t)) return false; // R37
  const nick = lc(t.team || String(t.match || '').trim().split(/\s+/).pop());
  if (!nick || nick.length < 4 || AMBIG_PLACE.has(nick)) return false;
  return wordHit(text, nick);
}
const lc = s => String(s || '').toLowerCase();
