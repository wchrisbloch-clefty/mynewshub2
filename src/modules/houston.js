// ADD-8: Houston-local relevance + CB's neighbourhood scoring.
//
// Problem: the Houston Local strip was "any story from a Houston SOURCE (KHOU/Chron/…)", so a
// syndicated NATIONAL story a local station re-runs — the Epstein files, an Alicia Keys concert —
// showed up as "Houston Local". A story counts as local only when it carries a Houston signal in its
// title/dek (a metro/county/suburb/neighbourhood name), or is otherwise hyperlocal.
//
// CB's neighbourhoods get a ranking BOOST so his blocks lead the strip: FOCUS Bellaire / West
// University Place / River Oaks / Meyerland (+3); SECONDARY the Heights / Galleria / Memorial (+2).
// False-positive guards: "Bellaire, Ohio" (there is one) is not CB's Bellaire; "Memorial Day" (the
// holiday) and "Memorial Hermann" (the hospital system) must not fire the Memorial-neighbourhood boost.

const norm = s => (' ' + String(s || '').toLowerCase() + ' ');

// Metro / county / suburb signals that make a story genuinely Houston-local.
const METRO_RE = /\b(houston|harris county|h-?town|galveston|fort bend|montgomery county|brazoria|sugar land|the woodlands|pearland|baytown|pasadena, ?(tex|tx)|katy, ?(tex|tx)|cypress, ?(tex|tx)|humble, ?(tex|tx)|spring, ?(tex|tx)|conroe|texas medical center|nrg stadium|minute maid|toyota center|bush intercontinental|hobby airport|buffalo bayou)\b/;

// A POSITIVE Houston-AREA context signal — used to confirm that an ambiguous neighbourhood word really
// refers to CB's Houston block and not a same-named place elsewhere. Houston-area terms ONLY: bare
// "Texas"/"TX" is deliberately NOT a signal (a Dallas or Frisco story is in Texas but not Houston), and
// neither is a bare "ISD" (every Texas district is an ISD) — only HISD / Houston ISD.
const HOUSTON_CTX_RE = /\b(houston|harris county|h-?town|galveston|fort bend|montgomery county|brazoria|sugar land|the woodlands|pearland|baytown|conroe|brays bayou|white oak bayou|buffalo bayou|texas medical center|nrg stadium|minute maid|toyota center|bush intercontinental|hobby airport|houston isd|\bhisd\b|\b(713|281|832)\b)\b/;

// A COMPETING non-Houston location — if present, an otherwise-ambiguous neighbourhood word (Bellaire,
// River Oaks, West U) is NOT CB's unless a Houston signal also appears. Other US states, a few world
// cities, AND major non-Houston TEXAS cities (so "Bellaire … Dallas, Texas" is not CB's Bellaire).
const OTHER_STATE_RE = /\b(alabama|alaska|arizona|arkansas|california|colorado|connecticut|delaware|florida|georgia|hawaii|idaho|illinois|indiana|iowa|kansas|kentucky|louisiana|maine|maryland|massachusetts|michigan|minnesota|mississippi|missouri|montana|nebraska|nevada|new hampshire|new jersey|new mexico|new york|north carolina|north dakota|ohio|oklahoma|oregon|pennsylvania|rhode island|south carolina|south dakota|tennessee|utah|vermont|virginia|washington|west virginia|wisconsin|wyoming|milan|london|paris|chicago|d\.?c\.?|dallas|austin|san antonio|fort worth|el paso|arlington|corpus christi|plano|frisco|lubbock|laredo|irving|mckinney|denton|waco|round rock|amarillo)\b/;

// Neighbourhood table: [regex, weight, key, mode].
//   'ctx'   — ambiguous word; counts ONLY with a positive Houston-AREA signal in the same text.
//   'state' — distinctive but duplicated elsewhere; counts UNLESS another state/city is named
//             (a positive Houston signal always confirms it).
//   'always'— unique to Houston; always counts.
const FOCUS = [
  [/\bbellaire\b/, 3, 'Bellaire', 'state'],
  [/\bwest university(?: place)?\b|\bwest u\b/, 3, 'West University', 'state'],
  [/\briver oaks\b/, 3, 'River Oaks', 'state'],
  [/\bmeyerland\b/, 3, 'Meyerland', 'always'],
];
const SECONDARY = [
  [/\b(the heights|houston heights|greater heights)\b/, 2, 'The Heights', 'ctx'],
  [/\b(the )?galleria\b/, 2, 'Galleria', 'ctx'],
  [/\bmemorial\b/, 2, 'Memorial', 'ctx'],
];

// Blank the known false positives before neighbourhood matching.
function guard(text) {
  return text
    .replace(/\blincoln memorial\b/g, ' ')       // DC monument, not the neighbourhood
    .replace(/\b(vietnam|war|veterans?|holocaust|9\/11|pearl harbor) memorial\b/g, ' ') // monuments
    .replace(/\bmemorial day\b/g, ' ')           // the holiday
    .replace(/\bmemorial (day )?weekend\b/g, ' ')
    .replace(/\bmemorial hermann\b/g, ' ');      // the hospital system
}

/** CB-neighbourhood boost for a story. Returns { boost, hit } (boost 0 when no in-area match). */
const known = new WeakMap(); // R76: read once per story (it ran on every page render)
const memo = (slot, fn) => item => {
  if (!item || typeof item !== 'object') return fn(item);
  let e = known.get(item); if (!e || e.t !== item.title || e.d !== item.desc) known.set(item, e = { t: item.title, d: item.desc });
  return slot in e ? e[slot] : (e[slot] = fn(item));
};
export const neighbourhoodBoost = memo('nb', item => {
  const raw = norm((item && item.title) + ' ' + ((item && item.desc) || ''));
  const t = guard(raw);
  const hasCtx = HOUSTON_CTX_RE.test(t);
  const hasOther = OTHER_STATE_RE.test(t);
  let boost = 0, hit = null;
  for (const [re, w, key, mode] of [...FOCUS, ...SECONDARY]) {
    if (!re.test(t)) continue;
    // mode gates the ambiguity:
    if (mode === 'ctx' && !hasCtx) continue;                 // Memorial/Galleria/Heights need Houston context
    if (mode === 'state' && hasOther && !hasCtx) continue;    // Bellaire/River Oaks/West U lose to another state
    if (w > boost) { boost = w; hit = key; }
  }
  return { boost, hit };
});

/** Does this story carry a genuine Houston-local signal (metro/county/suburb OR a neighbourhood)? */
export const houstonLocalSignal = memo('sig', item => {
  if (!item) return false;
  const raw = norm((item.title || '') + ' ' + (item.desc || ''));
  if (METRO_RE.test(raw)) return true;
  return neighbourhoodBoost(item).boost > 0;
});

export const NEIGHBOURHOODS = { FOCUS: FOCUS.map(x => x[2]), SECONDARY: SECONDARY.map(x => x[2]) };

// ADD-8 (4b/4c): the ordered area list for the Customize > Local "Your areas" setting, and the
// matched-area name for a story (for the row chip). CB's defaults = all areas, focus first.
export const ALL_AREAS = [...NEIGHBOURHOODS.FOCUS, ...NEIGHBOURHOODS.SECONDARY];
export function areaOf(item) { return neighbourhoodBoost(item).hit; }

// Area-aware boost: only areas the reader FOLLOWS float to the top of the strip. Passing no `areas`
// (or an empty set) means "all areas" (CB's default), so behaviour is unchanged until a reader edits
// the setting. Never changes houstonLocalSignal — deselecting an area dims its boost, never hides it.
export function followedBoost(item, areas) {
  const { boost, hit } = neighbourhoodBoost(item);
  if (!boost) return 0;
  if (!areas || (Array.isArray(areas) ? areas.length === 0 : areas.size === 0)) return boost;
  const has = Array.isArray(areas) ? areas.includes(hit) : areas.has(hit);
  return has ? boost : 0;
}
