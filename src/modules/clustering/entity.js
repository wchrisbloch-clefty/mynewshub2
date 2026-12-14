// ADD-7.1: entity + event-class clustering — the shared primitive behind "same story, one row".
// Used by clustering (sameStory / clusterStories) and breaking (breakingClusterKey), so the Buffett /
// John Wayne / energy-bill / Huang duplicates collapse everywhere. Compact by design (the initial
// chunk is near the +0.8% cap): one small stoplist, reused by both callers.

// Common title words that are capitalised but are NOT named entities (title-case headlines capitalise
// everything, which would otherwise pollute entity overlap). Kept deliberately small.
const COMMON = new Set(('the a an of to in on at for and or but with from by as is are was be says said after over amid before '
  + 'could would should will us uk house senate congress wanted remembered teacher legendary billionaire investor ceo '
  + 'president officials dies dead death passes passed approves approved signs strips stripped testifies testimony').split(/\s+/).filter(Boolean));
const HONORIFICS = new Set(['sir', 'mr', 'mrs', 'ms', 'dr', 'sen', 'rep', 'gov', 'pres', 'president']);

// Named-entity tokens: capitalised, length > 1, not a common word or honorific. "BAJA" (all-caps) and
// short proper nouns are kept.
// AV.2 J1b: per-title memo (bounded) — clustering compares every pair, and these regex passes were
// recomputed for each pair. Pure functions of the title, so caching is safe. Callers must not mutate
// the returned Sets.
const _CAP = 6000;
const _entityTokensCache = new Map(), _topicTokensCache = new Map(), _eventClassCache = new Map();
function _memo(cache, title, fn) {
  const k = String(title || '');
  if (cache.has(k)) return cache.get(k);
  const v = fn(title);
  if (cache.size >= _CAP) cache.clear();
  cache.set(k, v);
  return v;
}
export function entityTokens(title) { return _memo(_entityTokensCache, title, _entityTokensRaw); }
function _entityTokensRaw(title) {
  const caps = (String(title || '').match(/\b[A-Z][a-zA-Z.'’-]*\b/g) || [])
    .map(w => w.replace(/[.'’-]+$/, '').toLowerCase())
    .filter(w => w.length > 1 && !HONORIFICS.has(w) && !COMMON.has(w));
  return new Set(caps);
}

// Significant lowercase topic tokens (content words), for the event-class + shared-topic path used by
// bills/votes where named entities differ (BAJA vs Trump vs House). length >= 4 + a tiny stop; the
// required shared event class keeps this from merging unrelated stories.
const TOPIC_STOP = new Set(['that', 'this', 'with', 'from', 'over', 'after', 'their', 'there', 'would', 'could', 'will', 'have', 'into', 'amid', 'says', 'said', 'more', 'most', 'than', 'what', 'when', 'where']);
export function topicTokens(title) { return _memo(_topicTokensCache, title, _topicTokensRaw); }
function _topicTokensRaw(title) {
  return new Set(String(title || '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(w => w.length >= 4 && !TOPIC_STOP.has(w)));
}

export const VERB_CLASSES = [
  { tag: 'death', re: /\b(dies|died|dead|death|passes away|passed away|obituary|killed)\b/i },
  { tag: 'pass', re: /\b(passes|passed|approves|approved|signs|signed|enacts|enacted|clears|cleared)\b/i },
  { tag: 'strip', re: /\b(strips?|stripped|removes?|removed|renames?|renamed|revokes?|revoked)\b/i },
  { tag: 'testify', re: /\b(testifies|testified|testimony|testify)\b/i },
  { tag: 'resign', re: /\b(resigns?|resigned|steps? down|stepped down|ousted)\b/i },
  { tag: 'arrest', re: /\b(arrested|indicted|charged|detained)\b/i },
  { tag: 'disaster', re: /\b(earthquake|explosion|evacuat\w+|wildfire|tornado|hurricane|flood\w*)\b/i },
  { tag: 'hospital', re: /\b(hospitalized|hospitalised)\b/i },
];
export function eventClass(title) { return _memo(_eventClassCache, title, _eventClassRaw); }
function _eventClassRaw(title) {
  for (const v of VERB_CLASSES) { if (v.re.test(title)) return v.tag; }
  return '';
}

function jaccardSet(a, b) { if (!a.size || !b.size) return 0; let inter = 0; for (const x of a) if (b.has(x)) inter++; return inter / (a.size + b.size - inter); }
function sharedCount(a, b) { let n = 0; for (const x of a) if (b.has(x)) n++; return n; }

// Are a and b the same event? Entity overlap (Jaccard >= 0.5) within `hours`, OR a shared named entity
// plus a shared event class, OR a shared event class plus >= 2 shared topic tokens (bills/votes).
export function strongEntityMatch(a, b, { hours = 12, timeChecked = false } = {}) {
  if (!a || !b || !a.title || !b.title) return false;
  if (!timeChecked) { // AV.2 J1b: clusterStories already applied its (tighter) 6h window
    const ta = new Date(a.pubDate).getTime(), tb = new Date(b.pubDate).getTime();
    if (Number.isFinite(ta) && Number.isFinite(tb) && Math.abs(ta - tb) > hours * 3600e3) return false;
  }
  const ea = entityTokens(a.title), eb = entityTokens(b.title);
  if (jaccardSet(ea, eb) >= 0.5) return true;
  const sharedEnt = sharedCount(ea, eb);
  if (sharedEnt >= 2) return true;                               // two named entities in common (Warren+Buffett)
  const evA = eventClass(a.title), evB = eventClass(b.title);
  if (sharedEnt >= 1 && evA && evA === evB) return true;         // one entity + same event verb
  if (evA && evA === evB && sharedCount(topicTokens(a.title), topicTokens(b.title)) >= 2) return true; // bill/vote topic
  return false;
}

// breakingClusterKey helper: leading named entity + verb class (for cross-outlet Breaking dedupe).
export function breakingKey(item) {
  const title = (item && item.title) || '';
  const ev = eventClass(title);
  const ent = [...entityTokens(title)].slice(0, 2).join(' ');
  return (ent && ev) ? `${ent}|${ev}` : '';
}
