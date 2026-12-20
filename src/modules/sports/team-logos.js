// X1 (CB) — followed-team LOGOS, resolved independently of today's games.
//
// DIAGNOSIS (why Rockets / UK Basketball / UK Football showed monograms): the only logo source
// was the live game object (g.homeLogo / g.awayLogo in rail-select.myTeamsSnapshot). A followed
// team with no game in the scoreboard store *today* — offseason, an off-night, or (in the sandbox)
// ESPN blocked at 403 so the store is empty — returned logo:'' and fell through to the monogram.
// Rockets/UK hit this on any day without an NBA / college game. Fix: fetch each team's logo from
// the ESPN *teams* endpoint ONCE and cache it 24h, so the logo no longer depends on a game today.
//
// PURE helpers (pickTeamLogo / teamIdFromUrl / espnLeaguePath) are unit-tested with a MOCKED ESPN
// teams response. The live fetch is best-effort and NEEDS-DEVICE (ESPN is 403 in the sandbox); on
// failure nothing is cached and the monogram fallback (24px circle, ≥12px text) still renders.
import { setTeamLogos } from '../../state/scoresStore.js';
import { leagueKey, teamLogoKey } from './rail-select.js';

const lc = s => String(s || '').toLowerCase();

// ESPN id embedded in a team's espnUrl, e.g. .../team/_/id/96/kentucky-wildcats -> "96".
export function teamIdFromUrl(url) { const m = /\/id\/(\d+)\b/.exec(url || ''); return m ? m[1] : ''; }
// Pro-team abbr embedded in espnUrl, e.g. .../team/_/name/hou/houston-texans -> "hou".
export function teamAbbrFromUrl(url) { const m = /\/name\/([a-z]{2,4})\b/.exec(url || ''); return m ? m[1] : ''; }

// sport + league PATH for the ESPN endpoint, derived from the team's league key (no hardcoded ids).
const _PATH = {
  nfl: ['football', 'nfl'], nba: ['basketball', 'nba'], mlb: ['baseball', 'mlb'],
  cfb: ['football', 'college-football'], cbb: ['basketball', 'mens-college-basketball'],
};
export function espnLeaguePath(league) { return _PATH[leagueKey(league)] || null; }

// Given an ESPN teams-list response and one followed team, return its logo href — matched by id
// (from espnUrl), then abbr, then name token, WITHIN the already-correct league. '' when none.
export function pickTeamLogo(teamsResp, team) {
  const list = (teamsResp && teamsResp.sports?.[0]?.leagues?.[0]?.teams || teamsResp?.teams || [])
    .map(x => x && (x.team || x)).filter(Boolean);
  if (!list.length) return '';
  const id = teamIdFromUrl(team.espnUrl);
  const abbr = teamAbbrFromUrl(team.espnUrl);
  const names = [lc(team.name), lc(team.team), lc(team.match)].filter(Boolean);
  const logoOf = t => t.logos?.[0]?.href || t.logo || '';
  if (id) { const hit = list.find(t => String(t.id) === id); if (hit) return logoOf(hit); }
  if (abbr) { const hit = list.find(t => lc(t.abbreviation) === abbr); if (hit) return logoOf(hit); }
  const hit = list.find(t => {
    const cand = [lc(t.displayName), lc(t.name), lc(t.location), lc(t.shortDisplayName), lc(t.nickname)].filter(Boolean);
    return names.some(n => cand.some(c => c === n || c.includes(n) || n.includes(c)));
  });
  return hit ? logoOf(hit) : '';
}

// R13: college teams of ONE school share one crest. ESPN's college ids are per SCHOOL (UK Basketball
// and UK Football both carry /id/96/ in their espnUrl), so a logo resolved for one sport is the logo
// for every followed team of that school. Live, the CBB teams list did not return Kentucky while the
// CFB list did — UK Basketball fell back to a "UB" monogram. Nothing is invented: the shared key is
// the id already in each team's espnUrl. PURE — returns { [teamLogoKey]: href } for the teams that
// have no logo yet and share a school id with one that does.
const COLLEGE = new Set(['cfb', 'cbb']);
export function shareSchoolLogos(teams, byKey) {
  const bySchool = new Map();
  for (const t of teams || []) {
    const id = COLLEGE.has(leagueKey(t && t.league)) ? teamIdFromUrl(t.espnUrl) : '';
    const href = byKey && byKey[teamLogoKey(t)];
    if (id && href && !bySchool.has(id)) bySchool.set(id, href);
  }
  const out = {};
  for (const t of teams || []) {
    const key = teamLogoKey(t);
    if (byKey && byKey[key]) continue;
    const id = COLLEGE.has(leagueKey(t && t.league)) ? teamIdFromUrl(t.espnUrl) : '';
    if (id && bySchool.has(id)) out[key] = bySchool.get(id);
  }
  return out;
}

const DAY = 24 * 3600e3;
const LS_KEY = 'teamLogos'; // { [teamLogoKey]: { href, at } }

function readCache() { try { return JSON.parse(localStorage.getItem(LS_KEY) || '{}') || {}; } catch { return {}; } }
function writeCache(obj) { try { localStorage.setItem(LS_KEY, JSON.stringify(obj)); } catch {} }

// Resolve logos for the followed teams. Fresh (<24h) cache entries publish immediately; the rest
// are fetched per league from the ESPN teams endpoint and cached. Fully best-effort: any failure
// leaves the team without a cached logo (the monogram shows). fetchImpl/now are test seams.
export async function fetchTeamLogos(teams, { fetchImpl, now = Date.now() } = {}) {
  const doFetch = fetchImpl || (typeof fetch !== 'undefined' ? fetch : null);
  const cache = readCache();
  const resolved = {};
  const stale = [];
  for (const t of (teams || [])) {
    const key = teamLogoKey(t);
    const c = cache[key];
    if (c && c.href && now - c.at < DAY) resolved[key] = c.href;
    else stale.push(t);
  }
  if (Object.keys(resolved).length) setTeamLogos(resolved);
  if (!stale.length || !doFetch) {
    const shared = shareSchoolLogos(teams, resolved);
    if (Object.keys(shared).length) setTeamLogos(shared);
    return { ...resolved, ...shared };
  }

  // Group stale teams by league so each endpoint is hit at most once.
  const byLeague = new Map();
  for (const t of stale) { const k = leagueKey(t.league); if (!byLeague.has(k)) byLeague.set(k, []); byLeague.get(k).push(t); }
  const next = { ...cache };
  const freshly = {};
  await Promise.allSettled([...byLeague.entries()].map(async ([lg, group]) => {
    const path = espnLeaguePath(lg); if (!path) return;
    try {
      const r = await doFetch(`https://site.api.espn.com/apis/site/v2/sports/${path[0]}/${path[1]}/teams`);
      if (!r || !r.ok) return;
      const resp = await r.json();
      for (const t of group) {
        const href = pickTeamLogo(resp, t);
        if (href) { const key = teamLogoKey(t); freshly[key] = href; next[key] = { href, at: now }; }
      }
    } catch {}
  }));
  // R13: a school's crest covers its other sports (UK Football's logo → UK Basketball).
  const shared = shareSchoolLogos(teams, { ...resolved, ...freshly });
  for (const [key, href] of Object.entries(shared)) { freshly[key] = href; next[key] = { href, at: now }; }
  if (Object.keys(freshly).length) { writeCache(next); setTeamLogos(freshly); }
  return { ...resolved, ...freshly };
}
