// R143 — moved out of App.jsx as it was. Loads with what reads it: Sports, "+ Add", Edit my hub and the chat.
// Tier 3 (Phase 5): ~20 major programs per league for the team-chip rail.
// slug = name lowercased + hyphenated; query = name lowercased (substring match).
export const TEAM_CHIPS = {
  nfl: ['Chiefs','Eagles','Cowboys','49ers','Bills','Ravens','Lions','Dolphins','Packers','Bengals','Jets','Steelers','Vikings','Texans','Jaguars','Chargers','Rams','Seahawks','Patriots','Giants'],
  nba: ['Celtics','Lakers','Warriors','Nuggets','Bucks','Heat','Knicks','76ers','Suns','Mavericks','Timberwolves','Thunder','Cavaliers','Clippers','Rockets','Pacers','Kings','Magic','Bulls','Nets'],
  mlb: ['Dodgers','Yankees','Braves','Astros','Phillies','Orioles','Rangers','Cubs','Mets','Red Sox','Padres','Guardians','Brewers','Cardinals','Twins','Mariners','Blue Jays','Rays','Tigers','Royals'],
  cfb: ['Georgia','Alabama','Ohio State','Michigan','Texas','Oregon','Clemson','Notre Dame','Penn State','LSU','Tennessee','Florida State','USC','Oklahoma','Ole Miss','Kentucky','Auburn','Miami','Washington','Utah'],
  cbb: ['UConn','Kansas','Duke','Kentucky','North Carolina','Purdue','Houston','Gonzaga','Arizona','Tennessee','Baylor','Michigan State','UCLA','Marquette','Auburn','Creighton','Illinois','Alabama','Indiana','Villanova'],
};
const slug = name => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
// a team named in a chat question → its page
export function resolveDeepLink({ entities }) {
  for (const [lg, names] of Object.entries(TEAM_CHIPS)) { const hit = names.find(n => { const w = n.toLowerCase().split(' '); return w.some(x => entities.includes(x)) || entities.some(k => k.length > 3 && n.toLowerCase().includes(k)); }); if (hit) return `/sports/${lg}/${slug(hit)}`; }
  return null;
}
