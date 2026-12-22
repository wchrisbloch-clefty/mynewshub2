// R63-3 — who may lead Sports: a story with ≥2 outlets, or a VERIFIED My Teams match in its headline.
// Otherwise the best multi-outlet story takes the slot; only when the pool has none does a 1-outlet
// story stay (never an empty hero). Pure. → { hero, why }
export function sportsHero(pick, pool, { outletsOf, isMyTeam, rank }) {
  if (!pick) return { hero: null, why: 'empty' };
  const n = outletsOf(pick);
  if (n >= 2) return { hero: pick, why: `top importance, ${n} outlets` };
  if (isMyTeam(pick)) return { hero: pick, why: 'verified My Teams match' };
  const best = rank((pool || []).filter(a => outletsOf(a) >= 2));
  if (best) return { hero: best, why: `best multi-outlet story (${outletsOf(best)} outlets); passed over a 1-outlet pick: ${String(pick.title).slice(0, 60)}` };
  return { hero: pick, why: 'no multi-outlet or My Teams story in the pool' };
}
