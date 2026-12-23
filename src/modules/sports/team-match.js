// R37 — VERIFIED team-subject matching (pure, shared by the MY TEAMS badge, the Sports sort and the
// importance hub bonus). Live: "Dawson has 19 in Morehead State's 119-56 victory over Kentucky
// Christian" wore MY TEAMS · UK Basketball and led Sports. An alias matches only as a whole PHRASE and
// only when the words around it don't make it a different school:
//   "Kentucky" ≠ Kentucky Christian / State / Wesleyan / Derby, Eastern/Western/Northern/Southern Kentucky
//   "Houston"  ≠ Houston Christian / Baptist / Community College / Cougars, University of Houston
// → { alias, span:[start,end], verified } | null. Nothing is invented: aliases come from the follow record.
const NOT_AFTER = {
  kentucky: /^\s+(christian|state|wesleyan|derby|oaks|colonels|thoroughbreds|county|senate|house|legislature|lottery|bourbon)\b/i,
  houston: /^\s+(christian|baptist|community\s+college|cougars|astrodome|rodeo|methodist)\b/i,
  clemson: /^\s+(university\s+police)\b/i,
};
const NOT_BEFORE = {
  kentucky: /\b(eastern|western|northern|southern|central|east|west|north|south|university\s+of\s+the|lake)\s+$/i,
  houston: /\b(university\s+of|uh\s+|sam|tilson)\s+$/i,
};
const lc = s => String(s || '').toLowerCase();
export function aliasesOf(team) {
  const out = new Set();
  const match = lc(team && team.match).trim();
  const name = lc(team && (team.team || team.name)).trim();
  if (match) out.add(match);
  // the nickname: the record's own `team` ("Texans", "Rockets"), never a sport word ("UK Basketball" → none)
  if (name && !/\b(basketball|football|fb|bb|baseball|soccer|hockey)\b/.test(name)) out.add(name);
  // the full match's last word when it is a nickname ("houston texans" → "texans"; "atlanta braves" → "braves")
  const parts = match.split(/\s+/); if (parts.length >= 2) out.add(parts[parts.length - 1]);
  // a college whose match is the place name also matches "<place> wildcats/tigers" (the record says the school)
  if (name && /^(uk|clemson)/.test(name)) { if (match === 'kentucky') out.add('kentucky wildcats'); if (/^clemson/.test(name)) { out.add('clemson'); out.add('clemson tigers'); } }
  return [...out].filter(a => a.length >= 4);
}
// R76: a team's names and their patterns are built once per team, not once per story × team
const PATTERNS = new Map();
function patternsOf(team) {
  const k = `${team && team.match}|${team && team.team}|${team && team.name}`; let v = PATTERNS.get(k);
  if (!v) { if (PATTERNS.size > 300) PATTERNS.clear(); PATTERNS.set(k, v = aliasesOf(team).sort((a, b) => b.length - a.length).map(alias => [alias, new RegExp(`(^|[^a-z0-9])(${alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})(?=$|[^a-z0-9])`, 'g')])); }
  return v;
}
export function teamMatchEvidence(title, team) {
  const t = String(title || ''); const low = lc(t);
  for (const [alias, re] of patternsOf(team)) {
    if (!low.includes(alias)) continue;
    let m; re.lastIndex = 0;
    while ((m = re.exec(low))) {
      const start = m.index + m[1].length, end = start + alias.length;
      const key = alias.split(/\s+/)[0];
      const after = t.slice(end), before = t.slice(0, start);
      const blocked = alias === key && ((NOT_AFTER[key] && NOT_AFTER[key].test(after)) || (NOT_BEFORE[key] && NOT_BEFORE[key].test(before)));
      if (!blocked) return { alias, span: [start, end], verified: true };
    }
  }
  return null;
}
