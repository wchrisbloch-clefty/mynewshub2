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

// (c) Same-event merge. Two Top Stories candidates are one event when they are ≤6 h apart, share a
// specific named entity (≥5 letters, not a name that heads many unrelated stories) AND share either
// the topic key or another distinctive title word. Union-find, so "chip bills ↔ Nvidia ↔ Kennedy ↔
// Lutnick ↔ Scott" becomes one story; two Senate stories with no shared name stay apart.
const COMMON = new Set('trump biden harris vance musk putin america american states united china russia ukraine israel texas california'.split(' '));
const STOP = new Set('about after amid says said over with from this that will senate house bill bills vote votes their what when into'.split(' '));
const words = t => new Set((String(t || '').toLowerCase().match(/[a-z]{5,}/g) || []).filter(w => !STOP.has(w)));
export function mergeSameEvent(rows, { hours = 6 } = {}) {
  const n = rows.length;
  const ent = rows.map(r => new Set([...entityTokens(r.title || '')].filter(e => e.length >= 5 && !COMMON.has(e))));
  const wd = rows.map(r => words(r.title));
  const tk = rows.map(r => topicKeyOf(r.title));
  const ts = rows.map(r => new Date(r.pubDate).getTime());
  const parent = rows.map((_, i) => i);
  const links = []; // R7: every merge edge, for the booth's mergedEvents[] audit
  const find = x => { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; };
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    if (Number.isFinite(ts[i]) && Number.isFinite(ts[j]) && Math.abs(ts[i] - ts[j]) > hours * 3600e3) continue;
    const shared = [...ent[i]].filter(e => ent[j].has(e));
    if (!shared.length) continue;
    const otherW = [...wd[i]].find(w => wd[j].has(w) && !shared.includes(w));
    if (otherW || (tk[i] && tk[i] === tk[j])) { links.push({ i, j, entity: shared[0], via: otherW ? `word:${otherW}` : `topic:${tk[i]}` }); const a = find(i), b = find(j); if (a !== b) parent[b] = a; }
  }
  const groups = new Map();
  rows.forEach((r, i) => { const g = find(i); if (!groups.has(g)) groups.set(g, []); groups.get(g).push(r); });
  return [...groups.values()].map(rs => {
    const idx = new Set(rs.map(r => rows.indexOf(r)));
    const lk = links.filter(l => idx.has(l.i) && idx.has(l.j)).map(l => ({ a: (rows[l.i].title || '').slice(0, 90), b: (rows[l.j].title || '').slice(0, 90), entity: l.entity, via: l.via }));
    return { keys: rs.map(r => r.key), rows: rs, members: rs.flatMap(r => r.members || []), links: lk };
  });
}
