// T3: favorite-team ("★ MY TEAMS") badge scoring. A Sports story earns the badge only when it
// matches a followed team by WHOLE WORD and is not a niche (horse-racing / golf) story unless the
// followed team actually plays that sport. This fixes CB's bug where "Kentucky" (UK Basketball /
// UK Football, match:"Kentucky") lit up a "Kentucky Derby" horse-racing doping story: the old code
// used a plain substring `.includes('kentucky')`, so the state name inside "Kentucky Derby" scored.
const NICHE_SPORTS = new Set(['racing', 'golf']);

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
    if (wordHit(text, m)) n++;
  }
  return n;
}
