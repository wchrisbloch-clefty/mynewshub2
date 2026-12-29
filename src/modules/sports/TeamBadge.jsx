// R143 — moved out of App.jsx as it was. Loads with the screens that draw a team mark: Sports, "+ Add", Edit my hub.
import { useState, useEffect } from 'react';
import { useScores } from '../../state/useScores.js';
import { DEBUG } from '../debug';

const dlog = (fn, ...a) => { if (DEBUG) import('../debug/app-log.js').then(m => m[fn](...a)).catch(() => {}); };
async function timed(url, ms) { const c = new AbortController(), t = setTimeout(() => c.abort(), ms); try { return await fetch(url, { signal: c.signal }); } finally { clearTimeout(t); } }

// ── ESPN public team logos (no API key). Resolve a followed team's crest from the
// ESPN teams endpoint (cached per league) and fall back to a clean initials tile if
// the league is unknown, the team isn't found, or the image errors. Sports only. ──
const ESPN_LEAGUE = { nfl:['football','nfl'], nba:['basketball','nba'], mlb:['baseball','mlb'], cfb:['football','college-football'], cbb:['basketball','mens-college-basketball'] };
const BY_PATH = { 'college-football': 'cfb', 'mens-college-basketball': 'cbb' };
const _logoCache = {};
function espnTeamLogos(leagueKey) {
  const map = ESPN_LEAGUE[leagueKey];
  if (!map) return Promise.resolve({});
  if (_logoCache[leagueKey]) return _logoCache[leagueKey];
  _logoCache[leagueKey] = (async () => {
    try {
      const r = await timed(`https://site.api.espn.com/apis/site/v2/sports/${map[0]}/${map[1]}/teams`, 9000);
      const d = await r.json();
      const teams = d?.sports?.[0]?.leagues?.[0]?.teams || [];
      const out = {};
      for (const t of teams) {
        const tm = t.team || {};
        const href = tm.logos?.[0]?.href || '';
        if (!href) continue;
        [tm.displayName, tm.shortDisplayName, tm.name, tm.nickname, tm.location].filter(Boolean).forEach(n => { out[n.toLowerCase()] = href; });
      }
      return out;
    } catch { return {}; }
  })();
  return _logoCache[leagueKey];
}
function teamInitials(name = '') {
  const words = String(name).replace(/[^A-Za-z0-9 ]/g, '').split(/\s+/).filter(Boolean);
  if (!words.length) return '?';
  if (words.length === 1) return words[0].slice(0, 3).toUpperCase();
  return words.slice(0, 3).map(w => w[0]).join('').toUpperCase();
}
// AV.2 A6 (D9-4/D10): ONE TeamBadge for chips, the My Teams box, scores and badges. It reads the SAME
// logo store the rail uses (team-logos.js → ESPN teams endpoint, matched by id/abbr, cached 24h) FIRST;
// the old by-name list fetch is only a fallback. Before, chips fetched ESPN by name on their own and
// showed monograms (TEX/ROC/AST/BRA/UB/UF/CF) while the rail showed real logos. Monogram ≥24px / ≥12px.
// R13: renamed TeamBadge — the ONE team mark on every Sports surface (My Teams strip, league chips,
// team page header, follow search, rail My Teams). `src` = a logo the caller already holds (the
// game object's crest); then the shared logo store (incl. a school's crest shared across sports);
// then the by-name list; monogram last.
export function TeamBadge({ name, league, size = 28, src: given = '' }) {
  const { logos = {} } = useScores();
  // same key as rail-select.teamLogoKey (league KEY : lowercased name)
  const lg = String(league || '').toLowerCase(), stored = logos[`${BY_PATH[lg] || lg}:${String(name || '').toLowerCase()}`] || '';
  const [url, setUrl] = useState('');
  const [err, setErr] = useState(false);
  useEffect(() => {
    let live = true; setErr(false); setUrl('');
    espnTeamLogos(league).then(map => {
      if (!live) return;
      const key = String(name || '').toLowerCase();
      let href = map[key];
      if (!href) { const hit = Object.keys(map).find(k => k && (k.includes(key) || key.includes(k))); if (hit) href = map[hit]; }
      if (href) setUrl(href);
    });
    return () => { live = false; };
  }, [name, league]);
  const src = given || stored || url;
  // R23: record each crest's load outcome for teamBadgeReport (DEBUG only)
  const note = st => dlog('badge', src, st);
  if (src && !err) return <img className="team-logo" style={{ width: size, height: size }} src={src} alt="" onLoad={() => note('loaded')} onError={() => { note('404'); setErr(true); }} loading="lazy"/>;
  const ph = Math.max(24, size);
  return <span className="team-logo team-logo-ph" style={{ width: ph, height: ph, fontSize: Math.max(12, Math.round(ph * 0.4)) }} aria-hidden="true">{teamInitials(name)}</span>;
}
