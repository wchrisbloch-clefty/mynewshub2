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

// Neighbourhood table: [regex, weight, key]. Regexes are specific to CB's Houston blocks and are
// matched AFTER the guards have blanked their known false-positive phrases.
const FOCUS = [
  [/\bbellaire\b/, 3, 'Bellaire'],
  [/\bwest university(?: place)?\b|\bwest u\b/, 3, 'West University'],
  [/\briver oaks\b/, 3, 'River Oaks'],
  [/\bmeyerland\b/, 3, 'Meyerland'],
];
const SECONDARY = [
  [/\b(the heights|houston heights|greater heights)\b/, 2, 'The Heights'],
  [/\b(the )?galleria\b/, 2, 'Galleria'],
  [/\bmemorial\b/, 2, 'Memorial'],
];

// Blank the known false positives before neighbourhood matching.
function guard(text) {
  return text
    .replace(/\bbellaire,\s*ohio\b/g, ' ')      // Bellaire, Ohio ≠ CB's Bellaire, TX
    .replace(/\bmemorial day\b/g, ' ')           // the holiday, not the neighbourhood
    .replace(/\bmemorial hermann\b/g, ' ')       // the hospital system, not the neighbourhood
    .replace(/\bmemorial (day )?weekend\b/g, ' ');
}

/** CB-neighbourhood boost for a story. Returns { boost, hit } (boost 0 when no in-area match). */
export function neighbourhoodBoost(item) {
  const raw = norm((item && item.title) + ' ' + ((item && item.desc) || ''));
  const t = guard(raw);
  let boost = 0, hit = null;
  for (const [re, w, key] of [...FOCUS, ...SECONDARY]) {
    if (re.test(t)) { if (w > boost) { boost = w; hit = key; } }
  }
  return { boost, hit };
}

/** Does this story carry a genuine Houston-local signal (metro/county/suburb OR a neighbourhood)? */
export function houstonLocalSignal(item) {
  if (!item) return false;
  const raw = norm((item.title || '') + ' ' + (item.desc || ''));
  if (METRO_RE.test(raw)) return true;
  return neighbourhoodBoost(item).boost > 0;
}

export const NEIGHBOURHOODS = { FOCUS: FOCUS.map(x => x[2]), SECONDARY: SECONDARY.map(x => x[2]) };
