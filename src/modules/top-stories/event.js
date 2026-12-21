// R2 — Top Stories topic spread + same-event merge (booth live report Dec 20: all six Top Stories were
// Capitol Hill, and three of them were angles of ONE event — the Lutnick Senate Banking hearing).
import { entityTokens } from '../clustering/entity.js';

// (b) Topic key: a story's beat. Only beats that produce many distinct same-day headlines need a key;
// everything else is null (no cap beyond the existing per-entity one).
const CONGRESS_RE = /\b(?:sen|rep)\.\s|\b(senate|senators?|congress(?:ional|man|woman)?|capitol hill|lawmakers|speaker johnson|house (?:votes?|passes|passed|approves|republicans|democrats|speaker|panel|committee))\b/i;
export function topicKeyOf(title) {
  const t = String(title || '');
  if (CONGRESS_RE.test(t)) return 'us-congress';
  return null;
}

// (c) Same-event merge — R14 rewrite. R2c linked two candidates on ONE shared name plus EITHER the
// topic key OR any other shared word; live, `topic:us-congress` alone fused a Senate export-control
// story with a Kennedy transcript and a Lutnick op-ed (14 members), and `word:trump` alone pulled a
// Tim Scott Epstein quote into another. A link now needs ONE of:
//   • an identical member article URL                                   → via `url:same+member`
//   • ≥2 shared non-name content words (stopwords + person names out)    → via `words:<w1>+<w2>`
//   • one shared named entity + one shared EVENT class                   → via `entity:<e>+event:<class>`
// A topic key or a person-name word is never enough on its own. Transcripts / Sunday-show pages /
// opinion never link (R14 b). Every `via` is a pair, so the booth can audit it.
const COMMON = new Set('trump biden harris vance musk putin america american states united china russia ukraine israel texas california'.split(' '));
// person names that head many unrelated stories — never content words, never the shared entity
export const NAME_WORDS = new Set('trump trumps biden harris vance musk putin obama pelosi schumer johnson mcconnell netanyahu zelensky xi'.split(' '));
const STOP = new Set(('about after amid says said over with from this that will senate house bill bills vote votes their what when into '
  + 'than they them were been have has had more most some just only also could would should being which while where there these those '
  + 'congress lawmakers senators senator rushes rush tighten tightens news report reports first last year years week today amid aftermath').split(' '));
const stem = w => (w.length > 4 && w.endsWith('s') && !w.endsWith('ss')) ? w.slice(0, -1) : w;
// In a SENTENCE-case headline the capitalised words are names (Lutnick, Nvidia) — entities, not content
// words. A Title Case headline capitalises everything, so there nothing can be told apart and only the
// stop/name lists apply.
function names(title) {
  const ws = String(title || '').match(/[A-Za-z][A-Za-z'’-]{3,}/g) || [];
  const caps = ws.filter(w => /^[A-Z]/.test(w)).length;
  if (!ws.length || caps / ws.length >= 0.6) return new Set();
  return new Set(ws.slice(1).filter(w => /^[A-Z]/.test(w)).map(w => stem(w.toLowerCase().replace(/[’']s$/, ''))));
}
export function contentWords(title) {
  const nm = names(title);
  return new Set((String(title || '').toLowerCase().replace(/[’']s\b/g, '').match(/[a-z]{4,}/g) || [])
    .map(stem).filter(w => !STOP.has(w) && !NAME_WORDS.has(w) && !nm.has(w)));
}
// event classes — different words for ONE kind of event (a hearing is "testimony", "dodging", "grilled")
const EVENT_CLASS = {};
for (const [cls, ws] of Object.entries({
  hearing: 'hearing testimony testify testifie testified dodging dodge dodged grilled grill grilling questioned questioning confirmation',
  'export-controls': 'export exports control controls',
  veto: 'veto vetoe vetoed', sanctions: 'sanction sanctions', tariffs: 'tariff tariffs', indictment: 'indicted indictment charged arraigned',
  shutdown: 'shutdown', impeachment: 'impeach impeachment impeached', subpoena: 'subpoena subpoenaed', resignation: 'resign resigns resigned resignation',
  strike: 'strike strikes airstrike airstrikes', ceasefire: 'ceasefire truce',
})) for (const w of ws.split(' ')) EVENT_CLASS[w] = cls;
const eventClasses = t => new Set((String(t || '').toLowerCase().match(/[a-z]+/g) || []).map(w => EVENT_CLASS[w] || EVENT_CLASS[stem(w)]).filter(Boolean));
import { isSourceMaterial } from '../clustering/entity.js';
const OPINION_TITLE = /\b(needs to go|must go|op-ed|opinion|column|editorial|letters?:)\b|[|｜]\s*[A-Z][\p{L}.'’-]+(?:\s+[A-Z][\p{L}.'’-]+){1,3}\s*$/u;
const sideOf = t => isSourceMaterial(t) || OPINION_TITLE.test(String(t || ''));
// R22: generic words never make a pair (live false merges rested on face+action, police+shot, student+
// school, killed+before, star+during, chip+stock, stock+market, name+change …). Plus, per feed, the top 3%
// most frequent content words (document frequency across the current rows) are treated as generic.
export const GENERIC_WORDS = new Set(('face action month police shot killed kill before star during student school stock market chip '
  + 'hundred annual change name death dead mother former federal launching launch online year arrest arrested charged charge home '
  + 'found woman man people new says amid area city county state officials report people million billion').split(' ').map(stem));
export function frequentWords(rows, { share = 0.03 } = {}) {
  const df = new Map();
  for (const r of rows || []) for (const w of contentWords(r && r.title)) df.set(w, (df.get(w) || 0) + 1);
  const ranked = [...df.entries()].filter(([, n]) => n > 1).sort((x, y) => y[1] - x[1]);
  return new Set(ranked.slice(0, Math.ceil(ranked.length * share)).map(([w]) => w));
}
const SPORTS_LANE = c => String(c || '').toLowerCase() === 'sports';
const SOFT_LANE = c => /^(popculture|comedy|entertainment|lifestyle|music|culture)$/i.test(String(c || ''));
const BIZ_LANE = c => /^(business|finance|bloom|tech)$/i.test(String(c || ''));
const laneOfCat = c => SPORTS_LANE(c) ? 'sports' : SOFT_LANE(c) ? 'soft' : BIZ_LANE(c) ? 'business' : 'news';
const HUB_RE = /^(ap|ap news|associated press|reuters|google news)\b/i;
export function linkVia(a, b, { frequent = null } = {}) {
  const ua = new Set((a.members || []).map(m => m && m.link).filter(Boolean));
  if ((b.members || []).some(m => m && m.link && ua.has(m.link))) return { entity: null, via: 'url:same+member' };
  if (sideOf(a.title) || sideOf(b.title)) return null;
  // R22 (c): no cross-lane link (sports / news / business / culture) unless a hub/wire source bridges them
  if (a.cat && b.cat && laneOfCat(a.cat) !== laneOfCat(b.cat) && !HUB_RE.test(String(a.source || '')) && !HUB_RE.test(String(b.source || ''))) return null;
  const wa = contentWords(a.title), wb = contentWords(b.title);
  const rare = w => !GENERIC_WORDS.has(w) && !(frequent && frequent.has(w));
  const sharedW = [...wa].filter(w => wb.has(w) && rare(w));
  const ea = [...entityTokens(a.title || '')].filter(e => e.length >= 5 && !COMMON.has(e) && !NAME_WORDS.has(e));
  const eb = new Set([...entityTokens(b.title || '')].filter(e => e.length >= 5 && !COMMON.has(e) && !NAME_WORDS.has(e)));
  const ent = ea.find(e => eb.has(e)) || null;
  if (sharedW.length >= 2) return { entity: ent, via: `words:${sharedW[0]}+${sharedW[1]}` };
  if (ent) { const ca = eventClasses(a.title), cb = eventClasses(b.title); const cls = [...ca].find(c => cb.has(c)); if (cls) return { entity: ent, via: `entity:${ent}+event:${cls}` }; }
  // R22 (d): a shared named entity counts as one of the two
  if (ent && sharedW.length >= 1 && !sharedW.includes(ent)) return { entity: ent, via: `entity:${ent}+word:${sharedW[0]}` };
  return null;
}
export function mergeSameEvent(rows, { hours = 6, frequent: freqIn = null } = {}) {
  const n = rows.length;
  const ts = rows.map(r => new Date(r.pubDate).getTime());
  const parent = rows.map((_, i) => i);
  const links = []; // R7: every merge edge, for the booth's mergedEvents[] audit
  const find = x => { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; };
  // R22 (b): NO transitive chaining. Rows are taken in order (the first of a group is its LEAD); a row
  // joins a group only if it links to the group's lead or to ≥2 of its members.
  // document frequency over the pool's STORIES (one row per cluster, so a story's own repeated words
  // aren't 'common'); a small row set can't tell the two apart, so it is skipped under 40 rows.
  const frequent = freqIn || (n >= 40 ? frequentWords(rows) : null);
  const pair = new Map(); const key = (i, j) => i < j ? `${i}|${j}` : `${j}|${i}`;
  const lk = (i, j) => { const k = key(i, j); if (!pair.has(k)) { const within = !(Number.isFinite(ts[i]) && Number.isFinite(ts[j]) && Math.abs(ts[i] - ts[j]) > hours * 3600e3); pair.set(k, within ? linkVia(rows[i], rows[j], { frequent }) : null); } return pair.get(k); };
  const groupsL = []; // [{lead, members:[idx]}]
  for (let i = 0; i < n; i++) {
    let joined = null;
    for (const g of groupsL) {
      const viaLead = lk(g.lead, i);
      const hits = g.members.filter(m => lk(m, i));
      if (viaLead || hits.length >= 2) { joined = g; for (const m of hits) { const l = lk(m, i); links.push({ i: m, j: i, entity: l.entity, via: l.via }); } break; }
    }
    if (joined) { joined.members.push(i); parent[i] = joined.lead; } else groupsL.push({ lead: i, members: [i] });
  }
  const groups = new Map();
  rows.forEach((r, i) => { const g = find(i); if (!groups.has(g)) groups.set(g, []); groups.get(g).push(r); });
  return [...groups.values()].map(rs => {
    const idx = new Set(rs.map(r => rows.indexOf(r)));
    const lk = links.filter(l => idx.has(l.i) && idx.has(l.j)).map(l => ({ a: (rows[l.i].title || '').slice(0, 90), b: (rows[l.j].title || '').slice(0, 90), entity: l.entity, via: l.via }));
    return { keys: rs.map(r => r.key), rows: rs, members: rs.flatMap(r => r.members || []), links: lk };
  });
}

// R14 (c): after clustering, two RENDERED rows (Top Stories / Top Headlines) that share ≥3 content
// words or ≥1 identical member URL are one story — keep the first (higher-ranked), drop the rest.
// `membersOf(row)` returns the row's member items (links). Returns { kept, collapsed:[{kept,dropped,via}] }.
export function collapseRendered(rows, { membersOf = r => r._members || r._clusterMembers || [r] } = {}) {
  const kept = [], collapsed = [];
  for (const r of rows || []) {
    const w = contentWords(r && r.title); const urls = new Set(membersOf(r).map(m => m && m.link).filter(Boolean));
    const dup = kept.find(k => { const kw = contentWords(k.title); let n = 0; for (const x of w) if (kw.has(x)) n++; if (n >= 3) return true; return membersOf(k).some(m => m && m.link && urls.has(m.link)); });
    if (dup) collapsed.push({ kept: String(dup.title || '').slice(0, 80), dropped: String(r.title || '').slice(0, 80) }); else kept.push(r);
  }
  return { kept, collapsed };
}
