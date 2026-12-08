// AI4.3 — LOCAL TEAMS panel selection (pure, unit-tested). For each default/followed team, the 2
// latest headlines from the already-loaded sports feed (no extra fetch). Text-only on every
// surface. Matching is a whole-word team-name (or nickname) hit in the title.
export const DEFAULT_LOCAL_TEAMS = [
  { team: 'Rockets', league: 'nba', names: ['Rockets', 'Houston Rockets'] },
  { team: 'Texans', league: 'nfl', names: ['Texans'] },
  { team: 'Astros', league: 'mlb', names: ['Astros'] },
  { team: 'Stars', league: 'nhl', names: ['Dallas Stars'] }, // "Stars" alone is too ambiguous
];

// AI4.3: match the CAPITALISED proper noun case-SENSITIVELY, so a common-word nickname used as a
// verb ("the market rockets higher", "the offense rockets down the field") never false-matches the
// team. A headline naming the team always capitalises it.
const wholeWord = (text, name) => new RegExp(`(^|[^A-Za-z0-9])${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^A-Za-z0-9]|$)`).test(text);

// teams: [{team, league, names?}]. Returns [{team, league, headlines:[{title,url,ageMin}]}],
// only teams that actually have ≥1 matching headline.
export function localTeamHeadlines(items, teams, { now = Date.now(), max = 2 } = {}) {
  const out = [];
  for (const t of teams || []) {
    const names = (t.names && t.names.length ? t.names : [t.team]);
    const seen = new Set();
    const heads = [];
    for (const a of items || []) {
      if (!a || !a.title || !a.link) continue;
      const title = a.title;
      if (!names.some((n) => wholeWord(title, n))) continue;
      const k = title.slice(0, 60).toLowerCase().replace(/\s+/g, '');
      if (seen.has(k)) continue; seen.add(k);
      const ms = a.pubDate ? new Date(a.pubDate).getTime() : 0;
      heads.push({ title, url: a.link, ageMin: ms ? Math.max(0, Math.round((now - ms) / 60000)) : null, _item: a });
    }
    heads.sort((x, y) => (x.ageMin ?? 1e9) - (y.ageMin ?? 1e9));
    if (heads.length) out.push({ team: t.team, league: t.league, headlines: heads.slice(0, max) });
  }
  return out;
}

// Merge the 4 defaults with the user's followed teams (dedup by team name); KY/other teams only
// appear when the user has followed them (they are not in the defaults).
export function localTeamList(followed = []) {
  const seen = new Set(DEFAULT_LOCAL_TEAMS.map((t) => t.team.toLowerCase()));
  const list = [...DEFAULT_LOCAL_TEAMS];
  for (const f of followed) {
    const name = f && (f.team || f.name);
    if (!name || seen.has(String(name).toLowerCase())) continue;
    seen.add(String(name).toLowerCase());
    list.push({ team: name, league: f.league || '', names: [String(name)] }); // case-sensitive proper noun
  }
  return list;
}
