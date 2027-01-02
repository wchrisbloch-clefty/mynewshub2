// ADD-7.1: entity + event-class clustering — the shared primitive behind "same story, one row".
// Used by clustering (sameStory / clusterStories) and breaking (breakingClusterKey), so the Buffett /
// John Wayne / energy-bill / Huang duplicates collapse everywhere. Compact by design (the initial
// chunk is near the +0.8% cap): one small stoplist, reused by both callers.

// Common title words that are capitalised but are NOT named entities (title-case headlines capitalise
// everything, which would otherwise pollute entity overlap). Kept deliberately small.
const COMMON = new Set(('the a an preliminary of to in on at for and or but with from by as is are was be says said after over amid before '
  + 'could would should will us uk house senate congress wanted remembered teacher legendary billionaire investor ceo '
  + 'president officials dies dead death passes passed approves approved signs strips stripped testifies testimony '
  // R13: "Wall Street" is a market byword, not a subject — as two capitalised tokens (and a shared
  // two-word name) it merged a Motley Fool dividend pitch with unrelated Bloomberg/CNBC stories.
  + 'wall street').split(/\s+/).filter(Boolean));
// AV.2 J1c (B1): spelling variants of one name → one token (transliterations differ by outlet).
const ALIAS = { zelenskyy: 'zelensky', zelenskiy: 'zelensky', zelenskyi: 'zelensky', zelenskii: 'zelensky', zelenski: 'zelensky' };
import { memo1 } from './memo.js'; // R68
import { isShow } from '../importance/formats.js';
import { offStrike } from '../importance/roundup.js'; // R139
// R113: what two headlines may be compared on. A holiday ("Christmas Eve") or a set phrase ("Wall Street") names no event,
// and a show or issue title (R109: "X & Y | 12.23.26") covers several, so none of it is evidence that two stories are one.
const SET_PHRASE = /\b(?:nye|new year(?:[’']?s)? [a-z]+[’']? eve|(?:merry |happy )?(?:christmas|xmas|thanksgiving|halloween|easter|hanukkah|kwanzaa|new year(?:[’']?s)?|(?:independence|labor|memorial|veterans|presidents?|boxing|valentine|mother|father)(?:[’']?s)?(?= day))(?:[’']s)?(?: (?:eve|day|week(?:end)?))?|holidays?(?: (?:recess|season|break|week(?:end)?))?|wall street|white house|(?:upper-?|lower-?|\b)(?:[- ])?middle[- ]class|supreme court)\b/gi;
// R174: "STAT+: " says a story is behind a paywall, it is no part of the headline
const linkable = t => (isShow(t) ? '' : String(t || '').replace(/^[A-Z]\w+\+: /, ''));
export const markPhrases = t => linkable(t).replace(SET_PHRASE, m => m.replace(/[a-z]+/gi, '$&zq')); // for word pairs, see bigrams
export const linkText = memo1(t => linkable(t).replace(SET_PHRASE, ' ').replace(/ {2,}/g, ' '));
// …but two headlines about what one institution did ("Supreme Court") are one event when they share two real words besides it.
export const phraseOf = memo1(t => (/\b(?:supreme court|white house)\b/i.exec(linkable(t)) || [''])[0].toLowerCase());
const DULL = /^(hears?|heard|cases?|rules?|rulings?|appeals?|plans?|challenges?|judges?|justices?|officials?|agrees|takes|before|sources|reports?|tuesday|latest)$/;
const restOf = memo1(t => [...topicTokens(linkText(t))].filter(w => !DULL.test(w)));
export const samePhraseEvent = (ta, tb) => { const p = phraseOf(ta); if (!p || p !== phraseOf(tb)) return false; const a = restOf(ta), b = restOf(tb), n = a.filter(w => b.includes(w)).length; return n > 1 && n * 3 >= Math.min(a.length, b.length); };
const HONORIFICS = new Set(['sir', 'mr', 'mrs', 'ms', 'dr', 'sen', 'rep', 'gov', 'pres', 'president']);

// Named-entity tokens: capitalised, length > 1, not a common word or honorific. "BAJA" (all-caps) and
// short proper nouns are kept.
// AV.2 J1b: per-title memo (bounded) — clustering compares every pair, and these regex passes were
// recomputed for each pair. Pure functions of the title, so caching is safe. Callers must not mutate
// the returned Sets.
const _memo = fn => { const f = memo1(fn); return title => f(String(title || '')); };
export const entityTokens = _memo(_entityTokensRaw);
export const linkNames = title => entityTokens(linkText(title)); // the names that may join two stories
function _entityTokensRaw(title) {
  const caps = (String(title || '').match(/\b[A-Z][a-zA-Z.'’-]*\b/g) || [])
    .map(w => w.replace(/[.'’-]+$/, '').toLowerCase().replace(/['’]s$/, '')) // AV.2 J1c: "Trump's" = "trump"
    .map(w => ALIAS[w] || w)
    .filter(w => w.length > 1 && !HONORIFICS.has(w) && !COMMON.has(w));
  return new Set(caps);
}

// Significant lowercase topic tokens (content words), for the event-class + shared-topic path used by
// bills/votes where named entities differ (BAJA vs Trump vs House). length >= 4 + a tiny stop; the
// required shared event class keeps this from merging unrelated stories.
const TOPIC_STOP = new Set(['anti', 'that', 'this', 'with', 'from', 'over', 'after', 'their', 'there', 'would', 'could', 'will', 'have', 'into', 'amid', 'says', 'said', 'more', 'most', 'than', 'what', 'when', 'where']);
export const topicTokens = _memo(_topicTokensRaw);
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
export const eventClass = _memo(_eventClassRaw);
function _eventClassRaw(title) {
  for (const v of VERB_CLASSES) { if (v.re.test(title)) return v.tag; }
  return '';
}

const CIVIC = /^(senate|senators?|house|congress|congressional|lawmakers?|bills?|votes?|vote[ds]|law|laws|acts?|measures?|legislation|committee|panel|hearing|federal|government|administration|officials?|white|state|states|court|unanimously|late|night)$/;
const LEGIS = /^(bills?|acts?|measures?)$/;
function distinct(set) { const o = new Set(); for (const x of set) if (!CIVIC.test(x)) o.add(x); return o; }
function sharedCount(a, b) { let n = 0; for (const x of a) if (b.has(x)) n++; return n; }

// AV.2 J1c (B1): NON-NAME content words of a title — topic tokens minus named entities minus the
// event-class verbs themselves. "Trump signs order on federal hiring freeze" → order/federal/hiring/freeze.
const VERB_WORD = new RegExp(VERB_CLASSES.map(v => v.re.source).join('|'), 'i');
export const contentTokens = memo1((title) => {
  title = linkText(title); const ents = entityTokens(title);
  const out = new Set();
  for (const t of topicTokens(title)) if (!ents.has(t) && !VERB_WORD.test(t)) out.add(t);
  return out;
});
// Two DIFFERENT subjects: each title carries ≥2 names the other lacks ("Lions place Penei Sewell on
// IR" vs "Lions place Amon-Ra St. Brown on IR" — same team, same verb, different players).
// A shared full two-word name ("Drew Mestemaker") means the same subject — never a conflict.
const namePairs = memo1((title) => {
  const words = linkText(title).split(/[\s—–:;,]+/);
  const out = new Set();
  for (let i = 0; i + 1 < words.length; i++) {
    const x = (words[i].match(/^[A-Z][a-zA-Z.'’-]*$/) || [])[0], y = (words[i + 1].match(/^[A-Z][a-zA-Z.'’-]*$/) || [])[0];
    if (!x || !y) continue;
    const ex = entityTokens(x), ey = entityTokens(y);
    if (ex.size && ey.size) out.add([...ex][0] + ' ' + [...ey][0]);
  }
  return out;
});
export const sharesFullName = (ta, tb) => { const pb = namePairs(tb); for (const p of namePairs(ta)) if (pb.has(p)) return true; return false; };
export function entityConflict(a, b) {
  if (sharesFullName(a && a.title, b && b.title)) return false;
  const ea = linkNames(a && a.title), eb = linkNames(b && b.title);
  let ua = 0, ub = 0;
  for (const x of ea) if (!eb.has(x)) ua++;
  for (const x of eb) if (!ea.has(x)) ub++;
  return ua >= 2 && ub >= 2;
}
// A transcript / interview page is the SAME story as a same-day piece quoting that person.
// R14 (b): source material — a transcript, full text/interview or Sunday-show page. Never joins a news
// cluster (and a news story never joins it); two such pages may still cluster with each other.
const SOURCE_MATERIAL_RE = /\b(transcript|full (?:text|interview|remarks|video)|face the nation|meet the press|fox news sunday|state of the union with|this week with)\b/i;
export const isSourceMaterial = memo1((title) => SOURCE_MATERIAL_RE.test(String(title || '')));

// R76: the word half of rules 2 + 3 below, on per-title sets computed once.
const distinctTokens = memo1(title => distinct(contentTokens(title)));
const legisTokens = memo1(title => [...contentTokens(title)].filter(x => LEGIS.test(x)));
export function sameEventWords(ta, tb) {
  const d = sharedCount(distinctTokens(ta), distinctTokens(tb));
  return d >= 2 || (d >= 1 && legisTokens(ta).some(x => contentTokens(tb).has(x)));
}

// Are a and b the same event? (AV.2 J1c rewrite — a shared name + verb class is NOT enough.)
//   1. ≥2 shared names and no subject conflict (Warren + Buffett; Trump + Zelensky + Moscow);
//   2. one shared name + the same event class + ≥2 shared non-name content words;
//   3. the same event class + ≥2 shared non-name content words (bills / votes with different sponsors);
//   4. a transcript/interview page + a quote piece sharing a specific person's name.
// Word order never matters (sets). Two different events about one person stay apart
// ("Trump signs order on hiring freeze" ≠ "Trump pardons former congressman").
export function strongEntityMatch(a, b, { hours = 12, timeChecked = false } = {}) {
  if (!a || !b || !a.title || !b.title) return false;
  if (!timeChecked) { // AV.2 J1b: clusterStories already applied its (tighter) 6h window
    const ta = new Date(a.pubDate).getTime(), tb = new Date(b.pubDate).getTime();
    if (Number.isFinite(ta) && Number.isFinite(tb) && Math.abs(ta - tb) > hours * 3600e3) return false;
  }
  const ea = linkNames(a.title), eb = linkNames(b.title);
  const sharedEnt = sharedCount(ea, eb);
  if (sharedEnt >= 2 && sharedEnt - offStrike(a.title, b.title) >= 2 && !entityConflict(a, b)) return true;
  const evA = eventClass(a.title), evB = eventClass(b.title);
  const sameEv = !!(evA && evA === evB);
  // R1: institutional words ("Senate", "bill", "vote") are shared by every story from one chamber on
  // one day — they are not evidence of the SAME event, so they don't count toward the 2 shared tokens.
  if (sameEv) { // rules 2 + 3
    // a shared legislative noun ("bill"/"act") counts only beside a distinctive shared token ("energy bill")
    if (sameEventWords(a.title, b.title)) return true;
  }
  // R14 (b): rule 4 (transcript + quote piece) is RETIRED — a transcript / Sunday-show page is source
  // material and never joins a news cluster (live: "Transcript: Sen. John Kennedy on Face the Nation"
  // rode into a Senate export-control cluster). See isSourceMaterial / clusterStories.
  return false;
}

// breakingClusterKey helper: leading named entity + verb class (for cross-outlet Breaking dedupe).
export function breakingKey(item) {
  const title = (item && item.title) || '';
  const ev = eventClass(title);
  const ent = [...entityTokens(title)].slice(0, 2).join(' ');
  return (ent && ev) ? `${ent}|${ev}` : '';
}
