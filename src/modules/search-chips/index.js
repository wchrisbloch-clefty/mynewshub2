// R88: the suggestion chips under Search. They come from Trending's rows (one per event) and then from the names most
// outlets print, never from raw word pairs. Search is a plain "contains" match, so a chip is always a phrase that
// stands in the headlines: the part of the row's label (or its lead) that most of its stories print.
import { oneWordOk } from '../names/index.js'; // R130
import { isGenericTerm } from '../threads/topics.js';
import { outletFamily } from '../ranking/family.js';
import { runSliced, phase } from '../perf/sliced.js';

export const CHIPS_MAX = 6;
const plain = s => ` ${String(s || '').toLowerCase().replace(/[’]/g, "'").replace(/[^a-z0-9.'&]+/g, ' ').replace(/'s\b|\.(?=\s|$)/g, '').replace(/\s+/g, ' ').trim()} `;
const STOP = new Set('a an the and or but of to in on at by for from with as is are was were be been his her its their our your this that these those after before over under into amid near who what when where why how says say said new more most first last year week day today live here there will would could can may might has have had not no up down out off about than then now one two three set sets plan plans planned plans story video photos report reports sources breaking'.split(' '));
const ACT = /^(enter|make|take|get|give|find|keep|leave|leaves|meet|meets|tell|tells|told|hit|hits|cut|cuts|win|wins|dies|dead|brings?|snarls?|moves?|leans?|threatens?|faces?|draws?|warns?|orders?|buys?|buying|sells?|signs?|strikes?|kills?|killed|opens?|closes?|ends?|fires?|visits?|follows?|calls?|wants?|seeks?|backs?|joins?|vows?|approves?|receives?|extends?|pulls?|shot|fatally|illegally|\w{4,}(?:ing|ed))$/;
const KEEP = new Set(['trading', 'housing', 'shipping', 'building', 'spring', 'united', 'red']);
const word = w => w.length > 1 && !STOP.has(w) && (!ACT.test(w) || KEEP.has(w));
function phrases(text) {
  const w = plain(text).trim().split(' '), out = [];
  for (let n = 3; n >= 1; n--) for (let i = 0; i + n <= w.length; i++) { const p = w.slice(i, i + n); if (p.every(word) && !/^\d+$/.test(p[0]) && p.join('').length > 2) out.push(p.join(' ')); }
  return out;
}
const CALENDAR = /^(?:jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec|mon|tues?|wed|thu(?:rs)?|fri|sat|sun|xmas|christmas|thanksgiving|easter|halloween|hanukkah|kwanzaa|new year'?s?|holidays?|eve|day|season|week|weekend|merry|happy|january|february|march|april|june|july|august|september|october|november|december|(?:mon|tues|wednes|thurs|fri|satur|sun)day|\d+)$/; // R112: a date or a holiday alone is nothing to search for
export const calendarOnly = p => plain(p).trim().split(' ').every(w => CALENDAR.test(w)) || /^new year/i.test(p) && p.split(' ').length < 4;
const OPEN_END = /\b(?:colder|warmer|higher|lower|bigger|smaller|stronger|weaker|better|worse|larger|later|earlier|faster|slower|tougher|less|fewer|heavier|deeper|wider|planned|likely|able|due|ready)$/;
const COMMON = /^(chips?|crypto|stocks?|shares?|storms?|snow|talks|truce|deal|bill|vote|court|judge|police|agents?|investors?|stake|company|bank|banks|rates?|tariffs?|oil|gas|power|crash|fire|shooting|strikes?|ceasefire|mayor|governor|study|patients?|drugs?|ai)$/; // R99: one common word is never a chip
const usable = p => !!p && !calendarOnly(p) && !isGenericTerm(p) && !COMMON.test(p) && !OPEN_END.test(p);
// the phrase most of the row's headlines print; a longer one wins while it keeps 60% of the best count
export function chipOf(row) {
  const titles = [...(row.titles || [row.lead || row.term])].map(plain); let best = null;
  const cand = [...new Set([...phrases(row.term), ...phrases(row.compact || ''), ...phrases(row.lead || '')])].filter(usable).map(p => ({ p, n: titles.filter(t => t.includes(` ${p} `)).length, w: p.split(' ').length })).filter(c => c.n >= Math.min(2, titles.length));
  const top = Math.max(0, ...cand.map(c => c.n)); for (const c of cand) if (c.n >= top * 0.6 && (!best || c.w > best.w || (c.w === best.w && c.n > best.n))) best = c;
  return best && best.p;
}
// R121: a chip is printed the way the headlines print it ("Pope Leo", "OpenAI"); one inside a sentence-case headline knows best
export function asPrinted(p, titles) {
  if (!p) return p; const re = new RegExp(`(?<![\\p{L}\\p{N}])${p.split(' ').map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/'/g, "['’]")).join("(?:['’]s)?[^\\p{L}\\p{N}]+")}(?![\\p{L}\\p{N}])`, 'iu'), n = new Map();
  for (const t of titles) { const s = String(t || ''), m = re.exec(s); if (!m) continue; const w = s.split(/\s+/), k = m[0].replace(/\s+/g, ' '); n.set(k, (n.get(k) || 0) + (w.filter(x => /^[A-Z]/.test(x)).length > w.length * 0.7 ? 0.01 : m.index ? 1 : 0.1)); }
  return ([...n].sort((a, b) => b[1] - a[1])[0] || [p])[0];
}
// names in the news: runs of capitalised words inside sentence-case headlines, counted by outlet
export function* namesGen(arts) {
  const by = new Map(), shown = new Map(); let n = 0;
  for (const a of Object.values(arts || {}).flat()) {
    if (++n % 40 === 0) yield;
    const t = String((a && a.title) || '').replace(/[’]/g, "'"), ws = t.split(/\s+/); if (ws.length < 4) continue;
    if (ws.filter(w => /^[A-Z]/.test(w)).length > ws.length * 0.7) continue; // Title Case says nothing about names
    const fam = outletFamily(a.source, t); if (!fam) continue;
    for (const m of t.matchAll(/(?:^|\s)((?:[A-Z][\w.&'-]*)(?:\s[A-Z][\w.&'-]*){0,2})/g)) { const p = plain(m[1]).trim(); if (m.index === 0 && !p.includes(' ')) continue; if (p.length < 3 || !p.split(' ').every(word)) continue; let s = by.get(p); if (!s) by.set(p, s = new Set()); s.add(fam); if (!shown.has(p)) shown.set(p, m[1].replace(/'s$|[.,:;'"]+$/g, '')); }
  }
  yield; return [...by].filter(([p, s]) => s.size >= 3 && usable(p)).sort((x, y) => y[1].size - x[1].size).slice(0, 30).map(([p]) => shown.get(p));
}
const inside = (a, b) => b.toLowerCase().includes(a.toLowerCase());
export function* searchChipsGen(rows, arts) {
  phase('search-chips'); const out = [], all = Object.values(arts || {}).flat(); const add = (raw, from) => { const text = raw && raw.replace(/^['’‘"“”]+|['’‘"“”.,:;]+$/g, ''); if (!text || out.length >= CHIPS_MAX || !oneWordOk(text, all) || out.some(c => inside(text, c.text) || inside(c.text, text))) return; out.push({ text, from }); };
  for (const r of rows || []) { add(asPrinted(chipOf(r), r.printed || [r.lead, r.term]), `thread:${r.threadId}`); yield; }
  if (out.length < CHIPS_MAX) for (const p of yield* namesGen(arts)) add(p, 'entity');
  return out;
}
// ── wiring: Trending hands over the rows it drew; the chips follow, after the page has settled ──
let ROWS = null, again = null;
export function noteTrendRows(rows) { if (rows === ROWS) return; ROWS = rows; if (again) again(); }
export function feedChips(arts, set) {
  let dead = false, id = 0;
  const go = () => { clearTimeout(id); id = setTimeout(() => runSliced(searchChipsGen(ROWS, arts), { label: 'search-chips', cancelled: () => dead }).then(c => { if (dead || !c) return; if (typeof window !== 'undefined' && window.__dbg) window.__dbg.searchChips = c; const t = c.map(x => x.text); set(p => (p.join('|') === t.join('|') ? p : t)); }).catch(() => {}), 600); };
  again = go; go(); return () => { dead = true; clearTimeout(id); if (again === go) again = null; };
}
