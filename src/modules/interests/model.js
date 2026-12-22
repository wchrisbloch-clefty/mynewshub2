// AJ3: ONE Interests model — a PURE adapter OVER the existing stores (myTopics, followed teams,
// followed sources, voices, Houston areas). It never migrates or mutates those stores; it unions them
// for reading and layers a small `interestMeta` map { id -> {weight, muted, alert} } on top. Old saved
// data is never lost (unknown ids in meta are simply ignored; missing meta defaults to weight:follow).
import { wholeWordMatch } from '../text-match.js';

export const INTEREST_TYPES = ['topic', 'team', 'entity', 'source', 'place', 'keyword'];
const norm = (s) => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
export const interestId = (type, label) => `${type}:${norm(label)}`;

/**
 * Union the existing stores into one interests list. Inputs are the RAW existing stores (any may be
 * missing). `meta` is the interestMeta map. Returns [{ id, type, label, weight, muted, alert }].
 */
export function getInterests({ myTopics = [], teams = [], sources = [], voices = [], places = [], meta = {} } = {}) {
  const out = [];
  const seen = new Set();
  const push = (type, label) => {
    const lbl = String(label || '').trim();
    if (!lbl) return;
    const id = interestId(type, lbl);
    if (seen.has(id)) return; seen.add(id);
    const m = meta[id] || {};
    out.push({ id, type, label: lbl, weight: m.weight === 'love' ? 'love' : 'follow', muted: !!m.muted, alert: !!m.alert });
  };
  for (const t of myTopics) push('topic', typeof t === 'string' ? t : (t && (t.label || t.name)));
  for (const t of teams) push('team', t && (t.team || t.name || t.label || t));
  for (const s of sources) push('source', typeof s === 'string' ? s : (s && (s.name || s.label)));
  for (const v of voices) push('entity', v && (v.name || v.handle || v.label));
  for (const p of places) push('place', typeof p === 'string' ? p : (p && (p.label || p.name)));
  // R49 H4: a topic muted straight from a story row or Trending need not be followed first — without
  // this the mute was saved but never read, so it did nothing. `adhoc` marks that explicit mute; other
  // meta for an interest that no longer exists stays ignored.
  for (const id of Object.keys(meta)) if (meta[id] && meta[id].muted && meta[id].adhoc && id.startsWith('topic:')) push('topic', id.slice(6));
  return out;
}

/** Set a meta field for an interest id (pure: returns a NEW meta map). */
export function setMeta(meta, id, patch) {
  const cur = meta[id] || {};
  const next = { ...cur, ...patch };
  // prune defaults so the map stays small
  if (next.weight === 'follow') delete next.weight;
  if (!next.muted) delete next.muted;
  if (!next.alert) delete next.alert;
  const m = { ...meta };
  if (Object.keys(next).length) m[id] = next; else delete m[id];
  return m;
}
/** Cycle Follow → Love → Mute → Follow (the tap-to-cycle control). Returns a NEW meta map. */
export function cycleMeta(meta, id) {
  const m = meta[id] || {};
  if (m.muted) return setMeta(meta, id, { muted: false, weight: 'follow' });     // Mute → Follow
  if (m.weight === 'love') return setMeta(meta, id, { weight: 'follow', muted: true }); // Love → Mute
  return setMeta(meta, id, { weight: 'love' });                                   // Follow → Love
}

// ── Ranking: interest boost (capped +2 total; Love = 1.5x; mute downranks hard) ──
const LABELS_RE_CACHE = new WeakMap();
function matchesLabel(item, label) {
  const text = ((item && item.title) || '') + ' ' + ((item && item.desc) || '');
  return wholeWordMatch(text, label);
}
/**
 * Total interest boost for an item given the interests list. Each matching followed interest adds 1
 * (Love adds 1.5), summed then capped at +2. A matching MUTED interest returns a large negative sink
 * (unless `hardNews` — a Breaking-class story is never muted). Returns { boost, matched:[labels],
 * muted:bool }.
 */
// W4h: ambiguous Houston-area place follows — a bare neighbourhood word (Memorial, Heights, …) must
// not match a story just because the word appears (a "Memorial" zoo-monkey story is not Houston news).
// It counts only when the story also carries a local term OR comes from a local source.
const AMBIG_LOCAL = new Set(['memorial', 'heights', 'montrose', 'galleria', 'river oaks', 'bellaire', 'spring', 'katy', 'pearland', 'sugar land', 'the woodlands', 'midtown', 'downtown']);
const LOCAL_TERM = /\b(houston|harris county|texas|htx|bayou city|galveston|montgomery county|fort bend|greater houston)\b/i;
const LOCAL_SRC = /(khou|chron\b|houston chronicle|community impact|the buzz|abc13|click2houston|houston public media|culturemap|houston landing)/i;
function localContextOk(item) {
  const text = (((item && item.title) || '') + ' ' + ((item && item.desc) || ''));
  return LOCAL_TERM.test(text) || LOCAL_SRC.test(String((item && item.source) || ''));
}

export function interestBoost(item, interests = [], { cap = 2, hardNews = false } = {}) {
  let boost = 0; const matched = []; let muted = false;
  for (const it of interests) {
    if (it.label.length < 3) continue;
    if (!matchesLabel(item, it.label)) continue;
    if (AMBIG_LOCAL.has(norm(it.label)) && !localContextOk(item)) continue; // W4h: disambiguate local follows
    if (it.muted) { if (!hardNews) muted = true; continue; }
    boost += it.weight === 'love' ? 1.5 : 1;
    matched.push(it.label);
  }
  if (muted) return { boost: -100, matched, muted: true }; // hard downrank / collapse
  return { boost: Math.min(cap, boost), matched, muted: false };
}

// ── Suggestions from local reading history ──
/** Entities opened/saved >= threshold times become "Follow X?" suggestions (minus already-followed). */
export function suggestFromHistory(history = [], interests = [], { threshold = 3, limit = 6 } = {}) {
  const counts = new Map();
  for (const h of history) {
    const label = String((h && (h.entity || h.label || h)) || '').trim();
    if (label.length < 3) continue;
    counts.set(label, (counts.get(label) || 0) + 1);
  }
  const have = new Set(interests.map((i) => norm(i.label)));
  return [...counts.entries()]
    .filter(([label, n]) => n >= threshold && !have.has(norm(label)))
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([label, n]) => ({ label, count: n }));
}

export { norm as normInterest };
