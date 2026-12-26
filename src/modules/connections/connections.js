// ─── CONNECTIONS (G6) — cross-category bridge detector. PURE, AI-FREE, no network. ──
// A "connection" is a set of already-loaded stories that bridges >= 2 categories via
// >= 2 shared entities/keyword phrases, with >= 2 distinct outlets total. Single common
// words and generic terms never count (see CONNECTION_STOPLIST — the one editable list).
// Ranking is recency + outlet count only; breadth NEVER changes a trust tier.

// The ONE editable stoplist of generic phrases/tokens that must never act as a bridge.
export const CONNECTION_STOPLIST = new Set([
  'this week', 'last week', 'next week', 'this year', 'last year', 'new report', 'new study',
  'breaking news', 'top stories', 'read more', 'click here', 'first time', 'years ago',
  'new york times', 'associated press', 'getty images', 'the new', 'united states',
  'new data', 'new rules', 'white house press', 'press conference',
  // generic single tokens
  'news', 'report', 'update', 'market', 'markets', 'today', 'world', 'people', 'time',
  'year', 'week', 'day', 'story', 'video', 'photo', 'live', 'breaking', 'america',
  // X5.5i: generic tokens that were bridging unrelated stories ("energy, times" / "cup, nba").
  // Plurals/league abbreviations and vertical names are not entities that connect two stories.
  'times', 'cup', 'nba', 'nfl', 'mlb', 'nhl', 'ncaa', 'energy', 'says', 'said',
]);

import { isTopic, isName, reOf } from '../names/index.js'; // R128
// names so common on any day that they connect only together with another name
const EVERYWHERE = /^(?:trump|white house|congress|senate|house|texas?|texans?|houston|america|americans?|washington|democrats?|republicans?|u\.?s\.?|us|new york)$/;
// Only the stories that carry a shared real name in their own headline belong to the connection. A film list that says
// "pre-Anthropic" in its summary does not.
export function carriers(shared, members, known) {
  const texts = members.flatMap(m => [m.title || '', m.desc || '']), res = shared.filter(e => !EVERYWHERE.test(e) && isName(e, texts, known)).map(e => reOf(e, true));
  return members.filter(m => res.some(re => re.test(m.title || '')));
}
// One story told in two sections is not a connection.
// A game report in the News feed is still a sports story.
const sideOf = m => (m.cat === 'general' && SPORTS_RE.test(m.title || '') ? 'sports' : laneOf(m.cat)), sides = l => new Set(l.map(sideOf)).size;
// Same story = the headlines share the names AND what happened: 4 in 10 of the shorter one's other words.
const bag = (m, res) => new Set(res.reduce((t, re) => t.replace(re, ' '), String(m.title || '')).toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(w => w.length > 3 && !/^(?:says?|said|after|with|from|this|that|their|they|what|when|have|will|about|over|into|christmas|here|watch)$/.test(w)).map(w => w.slice(0, 5)));
function oneStory(l, shared) {
  const res = shared.map(e => new RegExp('(?:\\p{Lu}\\p{Ll}+ )?(?:' + reOf(e, true).source + '|' + reOf(e, false).source + ')', 'gu')), b = l.map(m => bag(m, res)), near = (i, j) => { let n = 0; for (const w of b[i]) if (b[j].has(w)) n++; return n > 0 && n >= 0.4 * Math.min(b[i].size, b[j].size); };
  const seen = new Set([0]), q = [0]; while (q.length) { const i = q.pop(); for (let j = 0; j < l.length; j++) if (!seen.has(j) && near(i, j)) { seen.add(j); q.push(j); } } return seen.size === l.length;
}
// A connection shares a company, a person, a product, or a place with an event: one real name at least, and a second thing that is not its twin.
export function goodPair(shared, members, known) {
  const [a, b] = shared; if (a.startsWith(b.slice(0, 4)) && Math.abs(a.length - b.length) < 3 || (isTopic(a) && isTopic(b))) return false;
  const texts = members.flatMap(m => [m.title || '', m.desc || '']), n = shared.filter(e => isName(e, texts, known)), strong = n.filter(e => !EVERYWHERE.test(e));
  // and the headlines themselves say it, on both sides
  if (!strong.some(e => { const re = reOf(e, true); return new Set(members.filter(m => re.test(m.title || '')).map(m => laneOf(m.cat))).size > 1; })) return false;
  return n.length > 1 ? true : strong.length > 0 && !EVERYWHERE.test(shared.find(e => !n.includes(e)));
}

import { labelOf } from '../editor/labels.js';
import { drain } from '../perf/sliced.js';
import { isSatire } from '../satire/index.js';
import { CELEB_RE, SPORTS_RE } from '../lanes/index.js';

const OBIT_RE = /\b(dies|died|dead at|obituary|passes away|passed away|death of)\b/i;
const laneOf = c => (/^(business|finance)$/.test(String(c)) ? 'business' : c);
// Is entity e written as a proper noun (Capitalised) in this title? (case-sensitive word match)
const properIn = (e, title) => {
  const words = String(e || '').split(' ').filter(Boolean);
  if (!words.length) return false;
  const re = new RegExp('\\b' + words.map(w => w[0].toUpperCase() + w.slice(1).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + 's?').join('\\s+') + '\\b');
  return re.test(String(title || ''));
};

const norm = s => (s || '').toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, ' ').trim();

// K5: collapse entity ALIASES to one canonical form BEFORE the >=2-shared-entities rule,
// so "president trump" and "trump" are ONE entity (not two) and can't fake a bridge.
// Strip a leading honorific/title, then — for a 2-word "First Last" — key on the last name
// (surname), which is how the same person is referred to across outlets. Single tokens and
// multi-word org/place names are left as-is.
const TITLE_PREFIX = /^(president|vice president|vp|senator|sen|representative|rep|congress(man|woman)|governor|gov|mayor|secretary|sec|attorney general|justice|judge|chief|ceo|cfo|coach|dr|mr|mrs|ms|prof|professor|former|ex|prime minister|pm|king|queen|pope|chairman|chairwoman|chair)\s+/;
const SURNAME_STOP = new Set(['white house','new york','los angeles','san francisco','united states','wall street','supreme court','world cup','super bowl']);
// AV.2 B5: a light stem so a plural can't slip past the stoplist ("cups" → "cup", "markets" → "market").
const stem = w => (w.length > 3 && /s$/.test(w) && !/(ss|us|is)$/.test(w)) ? w.slice(0, -1) : w;
export function canonEntity(e) {
  let s = norm(e);
  if (SURNAME_STOP.has(s)) return s;
  if (!s.includes(' ')) s = stem(s);
  const stripped = s.replace(TITLE_PREFIX, '');
  const words = stripped.split(' ').filter(Boolean);
  // "First Last" person name -> surname (shared across "trump" / "president trump" / "donald trump")
  if (words.length === 2 && /^\p{L}+$/u.test(words[0]) && /^\p{L}+$/u.test(words[1])) return isTopic(words[1]) ? stripped : words[1]; // R128: "Bloom Energy" is a company, not the word "energy"
  return stripped || s;
}

// Build the entity set for one article from: (1) known multi-word keyword phrases present,
// (2) distinctive single-word keywords present, (3) multi-word Capitalised phrases (orgs/
// places). Generic/stoplisted terms are dropped; bare generic single words never qualify.
export function articleEntities(a, { kwMulti, kwSingle, singles = null }) {
  const text = `${a.title || ''}. ${a.desc || ''}`;
  const lower = ' ' + norm(text) + ' ';
  const ents = new Set();
  // (1) known multi-word phrases (literal)
  for (const kw of kwMulti) { if (lower.includes(' ' + kw + ' ') || lower.includes(' ' + kw + ',') || lower.includes(' ' + kw + '.')) ents.add(kw); }
  // (2) distinctive single-word keywords (literal word match)
  if (singles) { const low = text.toLowerCase(); for (const [kw, re] of singles) if (low.includes(kw) && re.test(text)) ents.add(kw); }
  else for (const kw of kwSingle) { const re = new RegExp('\\b' + kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i'); if (re.test(text)) ents.add(kw); }
  // (3) multi-word Capitalised phrases (proper nouns)
  const re2 = /(?<![\p{L}\p{N}])(\p{Lu}[\p{L}\p{N}]+(?:\s+\p{Lu}[\p{L}\p{N}]+)+)/gu; // letters with accents too: 'El Niño' is not 'El Ni'
  let m;
  while ((m = re2.exec(text))) { const p = norm(m[1]); if (p && !CONNECTION_STOPLIST.has(p)) ents.add(p); }
  // drop anything stoplisted
  for (const e of [...ents]) if (CONNECTION_STOPLIST.has(e)) ents.delete(e);
  // K5: canonicalize so aliases collapse to ONE entity, both within and across articles.
  // Known keyword phrases (kwMulti, e.g. "data center") are protected and never collapsed;
  // only free proper-noun names are reduced (president trump / donald trump / trump -> trump).
  const kwSet = new Set(kwMulti);
  const canonOf = e => kwSet.has(e) ? e : canonEntity(e);
  const out = new Set();
  for (const e of ents) { const c = canonOf(e); if (c && !/^[ivxl]+$|\b(?:christmas|thanksgiving|new year)\b/.test(c) && !CONNECTION_STOPLIST.has(c)) out.add(c); }
  return out;
}

// items: flat array of articles, each { title, desc, source, pubDate, cat, link, _clusterSize? }.
// kw: the DEFAULT_KW map (or any {cat:[phrases]}). Returns up to `max` connections.
export function findConnections(items, opts) { return drain(findConnectionsGen(items, opts)); }
export function* findConnectionsGen(items, { // R68: sliced
  kw = {}, max = 3, catLabel = (c) => c } = {}) {
  const flatKw = [...new Set(Object.values(kw).flat().map(norm).filter(Boolean))];
  const kwMulti = flatKw.filter(k => k.includes(' '));
  const kwSingle = flatKw.filter(k => !k.includes(' ') && k.length >= 2);
  const kwMultiSet = new Set(kwMulti), known = new Set(Object.values(kw).flat().filter(k => /^[A-Z]/.test(k)).map(norm));

  // Satire (The Onion, Babylon Bee, …) never bridges — excluded by rule (I0.8).
  yield; const src = []; let _s = 0; for (const a of items || []) { if (++_s % 40 === 0) yield; const l = a && labelOf(a); if (a && a.link && a.cat && !isSatire(a) && (!l || l[0] === 'news')) src.push(a); }
  const singles = kwSingle.map(kw => [kw, new RegExp('\\b' + kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i')]); // compiled once, not per article
  const arts = []; for (const a of src) { arts.push({ ...a, _ents: articleEntities(a, { kwMulti, kwSingle, singles }) }); if (arts.length % 5 === 0) yield; }

  // Index articles by each unordered entity PAIR that co-occurs in an article. A shared
  // pair across articles guarantees the >= 2 shared-entities rule by construction.
  const byPair = new Map();
  let _n = 0;
  for (const a of arts) {
    if (++_n % 60 === 0) yield;
    const es = [...a._ents];
    for (let i = 0; i < es.length; i++) for (let j = i + 1; j < es.length; j++) {
      const key = [es[i], es[j]].sort().join(' + ');
      if (!byPair.has(key)) byPair.set(key, []);
      byPair.get(key).push(a);
    }
  }

  const connections = [];
  const seen = new Set();
  for (const [pair, all] of byPair) {
    let members = all;
    if (++_n % 80 === 0) yield;
    // AV.2 B5: Business and Markets are ONE nav tab ("Business & Markets") — never a bridge between them.
    const cats = [...new Set(members.map(m => laneOf(m.cat)))];
    const outlets = [...new Set(members.map(m => m.source).filter(Boolean))];
    if (cats.length < 2) continue;          // (a) must bridge >= 2 categories
    if (outlets.length < 2) continue;       // (c) must have >= 2 distinct outlets
    // (b) >= 2 shared entities is guaranteed by the pair; collect any further common ones.
    const shared = pair.split(' + ');
    // AV.2 B5: a celebrity obituary / entertainment item never bridges (an actor's death is not a Pop
    // Culture ↔ Sports "connection"), and ≥1 shared entity must be a PROPER NOUN in a member's title.
    if (members.some(m => /^(popculture|comedy|entertainment)$/.test(String(m.cat)) && (OBIT_RE.test(m.title || '') || CELEB_RE.test(m.title || '')))) continue;
    if (!shared.some(e => kwMultiSet.has(e) || members.some(m => properIn(e, m.title)))) continue; // a tracked multi-word topic counts too
    if (!goodPair(shared, members, known)) continue; // R128
    members = carriers(shared, members, known); if (sides(members) < 2 || new Set(members.map(m => laneOf(m.cat))).size < 2 || new Set(members.map(m => m.source)).size < 2 || oneStory(members, shared)) continue;
    // dedup by member-set signature
    const sig = members.map(m => m.link).sort().join('|');
    if (seen.has(sig)) continue; seen.add(sig);
    const lead = members.slice().sort((x, y) => new Date(y.pubDate) - new Date(x.pubDate))[0];
    const catsByCount = cats.slice().sort((c1, c2) => members.filter(m => laneOf(m.cat) === c2).length - members.filter(m => laneOf(m.cat) === c1).length);
    connections.push({
      key: pair,
      bridge: `${catLabel(catsByCount[0])} ↔ ${catLabel(catsByCount[1])}`,
      categories: catsByCount,
      shared,                 // the shared entities (>= 2)
      outlets: outlets.length,
      members,
      lead,
      recency: new Date(lead.pubDate).getTime() || 0,
    });
  }

  // Rank by recency then outlet count, then keep greedily so EACH story appears in at
  // most ONE bridge (I0.8). When a higher-ranked bridge already claimed some of a
  // connection's members, strip those and re-validate: the trimmed bridge must still span
  // >=2 categories AND >=2 outlets AND keep the shared entity pair present in >=2 members.
  // This prevents one story fanning out across several overlapping bridges.
  connections.sort((a, b) => (b.recency - a.recency) || (b.outlets - a.outlets));
  const kept = [];
  const usedLinks = new Set();
  const usedEnts = new Set(); // W5: one connection per entity — a shared entity bridges at most once
  for (const c of connections) {
    // X5.5i: a real bridge needs ≥1 substantive (proper-noun-ish) shared entity — a multi-word phrase
    // or a token ≥4 chars. Two 3-letter league tags ("nba" + "cup") never connect two stories.
    if (!c.shared.some(e => e.includes(' ') || e.length >= 4)) continue;
    // W5: if either shared entity already anchors a kept bridge, skip (collapses the "two OpenAI
    // pairs" into one) — the higher-ranked bridge for that entity wins.
    if (c.shared.some(e => usedEnts.has(e))) continue;
    const freeMembers = c.members.filter(m => !usedLinks.has(m.link));
    const cats = [...new Set(freeMembers.map(m => laneOf(m.cat)))];
    const outlets = [...new Set(freeMembers.map(m => m.source).filter(Boolean))];
    if (freeMembers.length < 2 || cats.length < 2 || outlets.length < 2) continue;
    if (freeMembers.length < c.members.length && (!goodPair(c.shared, freeMembers, known) || sides(freeMembers) < 2 || oneStory(freeMembers, c.shared))) continue;
    const lead = freeMembers.slice().sort((x, y) => new Date(y.pubDate) - new Date(x.pubDate))[0];
    const catsByCount = cats.slice().sort((c1, c2) => freeMembers.filter(m => laneOf(m.cat) === c2).length - freeMembers.filter(m => laneOf(m.cat) === c1).length);
    kept.push({
      ...c,
      bridge: `${catLabel(catsByCount[0])} ↔ ${catLabel(catsByCount[1])}`,
      categories: catsByCount,
      outlets: outlets.length,
      members: freeMembers,
      lead,
      recency: new Date(lead.pubDate).getTime() || 0,
    });
    for (const m of freeMembers) usedLinks.add(m.link);
    for (const e of c.shared) usedEnts.add(e); // W5: claim this bridge's entities (one per entity)
    if (kept.length >= max) break;
  }
  return kept;
}
