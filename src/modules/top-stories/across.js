// R136 — AI & Tech counts a story's outlets the way Trending does. The page's first pass joins only near-copies of one
// headline, inside its own list; the wide scan's rows are never joined at all. So "House passes chip export bill" and
// "Nvidia warns on chip export controls" were two one-outlet stories above a Trending row that said 3 outlets.
// Here Trending's own grouping (threads/topics.js) runs over every section already loaded, before the page draws.
// Loaded with the page, never on the first load. No requests. Node-tested (test/visual/tech-wide-r136.test.mjs).
import { clusterStoriesGen } from '../clustering/index.js';
import { topicRowsGen, sameThing } from '../threads/topics.js';
import { STOP_WORDS } from '../trending-v2/entities.js';
import { expandMembers } from '../importance/index.js';
import { outletFamily } from '../ranking/family.js';
import { isAlt } from '../ranking/index.js';
import { isPromoItem } from '../breaking/index.js';
import { excludeFromBreadth } from '../opinion/index.js';
import { softOf } from './entries.js';
import { isRoundup, filler } from '../importance/roundup.js'; // R139, R171
export { foldTechmeme } from './oneArticle.js'; // R133: only this page needs it

const H = 36e5; export const YOUNG_H = 12, COUNT_H = 72; // COUNT_H: how old a story Trending still counts
const at = m => new Date(m && m.pubDate).getTime() || 0, newest = a => Math.max(...expandMembers(a).map(at));
const words = t => new Set((String(t || '').toLowerCase().match(/[a-z0-9]{4,}/g) || []));
const share = (a, b) => { const x = words(a); let n = 0; for (const w of words(b)) if (x.has(w) && !STOP_WORDS.has(w)) n++; return n; };
export const outletsOf = ms => new Set(ms.filter(m => m && !isAlt(m.source)).map(m => outletFamily(m.source, m.title)).filter(Boolean)).size;

// → [{ lead: one of the page's rows, members: every story counted with it, n: outlets, entries: the page's rows among them }], widest first
export function* storiesAcross({ items, arts = {}, cat = 'tech', now = Date.now() }) {
  const page = items.filter(a => a && a.title && !isAlt(a.source) && !isRoundup(a) && now - newest(a) < COUNT_H * H), young = page.filter(a => now - newest(a) < YOUNG_H * H), fresh = new Set(young);
  if (!young.length) return [];
  // another section's story is looked at only when it shares two words with one of the page's young stories
  const by = new Map(), links = new Set(); let k = 0;
  for (const [i, a] of young.entries()) for (const m of expandMembers(a)) for (const w of words(m.title)) { let s = by.get(w); if (!s) by.set(w, s = new Set()); s.add(i); }
  for (const a of page) for (const m of expandMembers(a)) links.add(m.link);
  const others = []; yield;
  for (const [c, list] of Object.entries(arts)) if (c !== cat) for (const a of list || []) {
    if (++k % 40 === 0) yield;
    if (!a || !a.title || links.has(a.link) || !(now - at(a) < COUNT_H * H) || isAlt(a.source) || isPromoItem(a) || isRoundup(a)) continue;
    const hit = new Map(); let two = false; for (const w of words(a.title)) { for (const i of by.get(w) || []) { const n = (hit.get(i) || 0) + 1; hit.set(i, n); if (n > 1) two = true; } if (two) break; }
    if (two) { links.add(a.link); others.push(a.cat ? a : { ...a, cat: c }); }
  }
  const entryOf = new Map(); for (const a of page) for (const m of expandMembers(a)) if (!entryOf.has(m)) entryOf.set(m, a);
  const flat = []; for (const c of yield* clusterStoriesGen([...page, ...others])) { flat.push({ ...c, _clusterMembers: expandMembers(c), _dups: undefined }); if (flat.length % 40 === 0) yield; }
  const topics = yield* topicRowsGen(flat, { isAlt, now, max: 60 });
  // A Trending topic can be a name ("Red Cross") with several events under it, and a row is one event. So each of the
  // page's stories counts only the stories in its group that tell the same thing as it does.
  const out = [];
  for (const ms of [...topics.map(t => t.from), ...flat.map(c => c._clusterMembers)]) for (const lead of new Set(ms.map(m => entryOf.get(m)))) {
    if (!lead || !fresh.has(lead) || ms.length < 2) continue; yield;
    const own = expandMembers(lead), members = ms.filter(m => entryOf.get(m) === lead || own.some(o => sameThing(o.title, m.title) || share(o.title, m.title) > 2)), n = outletsOf(members);
    if (n > 1) out.push({ lead, members, n, entries: [...new Set(members.map(m => entryOf.get(m)).filter(Boolean))] });
  }
  return out.sort((a, b) => b.n - a.n);
}

// Opened straight on this page, the wide scan (part of what Trending counts) is still on its way when the feeds are in.
// The first drawing waits for it, 1.5 s at most; coming from another page nothing waits. `state()` → { feeds, others, scan }
export const WAIT_MS = 1500;
export async function settled(state) {
  if (state().others) return; let from = 0;
  for (;;) { const s = state(); if (s.scan) return; if (s.feeds) { from = from || Date.now(); if (Date.now() - from >= WAIT_MS) return; } await new Promise(r => setTimeout(r, 50)); }
}

// The page's rows with each such story as ONE row that carries all its outlets. `make(entry, members)` scores a row the
// usual way; `may(entry, members)` is the page's lane rule. Soft forms and Alt view never lead a row.
export function* joinRows({ rows, items, arts, cat, make, may, now = Date.now() }) {
  const used = new Set(), gone = new Set(), add = [];
  for (const g of yield* storiesAcross({ items, arts, cat, now })) {
    yield; if (used.has(g.lead)) continue; const mine = g.entries.filter(a => !used.has(a));
    const members = g.members.map(m => ({ source: m.source, pubDate: m.pubDate, cat: m.cat || cat, title: m.title, link: m.link, _opinion: excludeFromBreadth(m) }));
    const best = mine.filter(a => now - newest(a) < YOUNG_H * H && outletsOf(expandMembers(a)) && !softOf(a) && !filler(a.title) && may(a, g.members)).map(a => make(a, members)).sort((x, y) => y.importance - x.importance)[0];
    if (!best) continue;
    best._impParts = { ...best._impParts, outlets: g.n }; add.push(best); for (const a of mine) { used.add(a); for (const m of expandMembers(a)) gone.add(m.link); }
  }
  return [...add, ...rows.filter(r => !(r._members || [r]).some(m => gone.has(m.link)))];
}

// A story under twelve hours old that two or more outlets carry stands before every one-outlet story; among those the
// order they came in (the score) holds.
export function wideFirst(rows, now = Date.now()) {
  const wide = r => ((r._impParts || {}).outlets || 1) > 1, out = [];
  for (const r of rows) { const i = wide(r) && now - Math.max(...(r._members || [r]).map(at)) < YOUNG_H * H ? out.findIndex(x => !wide(x)) : -1; out.splice(i < 0 ? out.length : i, 0, r); }
  return out;
}
