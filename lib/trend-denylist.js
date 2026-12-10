// AR4.2 — trend hygiene, applied to every trend chip (Wikipedia / Google Trends / HN) before render.
//   isAdultTrend    — a SMALL explicit denylist (word-boundary), kills "Missionary position" noise.
//   isNonEnglishTrend — drops non-English queries when the UI is English ("servicio de ciudadanía…").
//   hasTrendContext — a chip earns its place only with CONTEXT: a matched news headline, ≥2
//                     corroborating signals, a seeded outlet count, or a Wikipedia/why description.
//                     Bare names and matchups with none ("dickert", "red wings vs devils") are dropped.

const ADULT = [
  'missionary position', 'sex position', 'sexual position', 'pornhub', 'xvideos', 'onlyfans', 'nsfw',
  'porn', 'pornographic', 'hentai', 'rule 34', 'deepthroat', 'masturbat', 'genitalia', 'incest',
  'bestiality', 'erotic', 'fetish', 'bdsm', 'nude leak', 'sex tape', 'camgirl', 'escort service',
];
const adultRe = new RegExp('\\b(' + ADULT.map(s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')\\b', 'i');
export function isAdultTrend(term) { return adultRe.test(String(term || '')); }

// Spanish/Portuguese function words + a high share of accented letters → non-English for an EN UI.
const ES_RE = /\b(de|la|el|los|las|una?|y|en|para|por|con|del|servicio|según|más|niño|estados unidos|ciudadan)\b/i;
export function isNonEnglishTrend(term) {
  const t = String(term || ''); if (!t) return false;
  const letters = t.replace(/[^A-Za-zÀ-ÿ]/g, ''); if (!letters) return false;
  const accented = (letters.match(/[À-ÿ]/g) || []).length / letters.length;
  const esHits = (t.match(ES_RE) || []).length;
  return accented > 0.25 || esHits >= 2;
}

export function hasTrendContext(t) {
  return !!(t && (t.matchedKey || t.matchedTitle || (t.extCount || 0) >= 2 || t.seeded || (t.outlets || 0) > 1));
}

// Keep rule for a lane that REQUIRES context (Beyond / Heating). In-your-world is interest-matched,
// so it is contextual by construction and only needs the adult/non-English/dedupe guards (keepLite).
export function keepLite(t, { exclude, keyOf } = {}) {
  if (!t || !t.term) return false;
  if (isAdultTrend(t.term) || isNonEnglishTrend(t.term)) return false;
  if (exclude && keyOf && exclude.has(keyOf(t.term))) return false; // AR4.1 cross-module dedupe
  return true;
}
export function keepTrend(t, opts = {}) { return keepLite(t, opts) && hasTrendContext(t); }
