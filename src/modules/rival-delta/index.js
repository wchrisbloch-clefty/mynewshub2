// C1 — RIVAL DELTA (QA). "What do rivals lead with that we don't?" Uses feeds the app ALREADY ingests
// as the reference — Google News Top stories (general), CNBC Top News (business/finance), ESPN / Yahoo
// Sports (sports) — no new fetches. For the active page: the reference feed's top 10 BY FEED ORDER
// (`_feedPos`, stamped at ingest), which of them are on our page (Top Stories / Top Headlines, matched
// by CLUSTER — same link, a shared cluster member, or a strong same-story title match), and which are
// missing ("not on your radar"). Pure + node-tested; the report field is `rivalDelta`.
import { sameStoryStrong } from '../clustering/index.js';
import { drain } from '../perf/sliced.js'; // R76: the debug-only comparison runs in slices too
import { linkVia } from '../top-stories/event.js'; // R53: parity uses the SAME matcher as clustering

// Reference feeds per page (exact feed NAMES from DEFAULT_FEEDS — nothing guessed).
export const RIVAL_REF = {
  general: ['Google News — Top stories'],
  business: ['CNBC Top News'], finance: ['CNBC Top News'],
  sports: ['ESPN', 'ESPN NFL', 'ESPN NBA', 'ESPN MLB', 'ESPN CFB', 'ESPN CBB', 'Yahoo Sports'],
};
const membersOf = a => [a, ...((a && a._members) || []), ...((a && a._clusterMembers) || []), ...((a && a._dups) || [])].filter(Boolean);

// items: every item of the page's category (carrying `_feedName` + `_feedPos`); ours: the rendered Top
// Stories + Top Headlines items (each with its members). → null when the page has no reference feed.
// R34: WHY a reference story is missing from our page (report only — no behaviour change). First match wins:
//   not-ingested       — no item of ours (any feed on this page) is the same story;
//   older-than-window  — the reference item is older than the Top Stories window;
//   dropped:<rule>     — a page rule dropped it (topStoriesDropped / headlineRejects / importanceOmitted);
//   merged-into:<t>    — it was merged into another story (mergedEvents);
//   other-lane         — it belongs to another lane (laneOk says no);
//   ranked-below-slot  — eligible, just ranked below the visible slots.
export const whyMissing = (a, o) => drain(whyMissingGen(a, o));
export function* whyMissingGen(a, { now = Date.now(), windowH = 24, pageItems = [], dropped = [], merged = [], laneOk = null } = {}) {
  const t = new Date(a && a.pubDate).getTime();
  const others = (pageItems || []).filter(x => x && x !== a && x._feedName !== a._feedName);
  let n = 0, ours = false; for (const x of others) { if (++n % 8 === 0) yield; if (sameStoryStrong(a, x)) { ours = true; break; } }
  if (!ours) return 'not-ingested';
  if (Number.isFinite(t) && now - t > windowH * 3600e3) return 'older-than-window';
  let d = null; for (const x of dropped || []) { if (++n % 8 === 0) yield; if (x && x.title && sameStoryStrong(a, { title: x.title, pubDate: a.pubDate })) { d = x; break; } }
  if (d) return `dropped:${d.reason || 'rule'}`;
  yield; const m = (merged || []).find(g => (g.memberTitles || []).some(mt => sameStoryStrong(a, { title: mt, pubDate: a.pubDate })) && !sameStoryStrong(a, { title: g.lead, pubDate: a.pubDate }));
  if (m) return `merged-into:${String(m.lead || '').slice(0, 70)}`;
  if (laneOk && !laneOk(a)) return 'other-lane';
  return 'ranked-below-slot';
}
// R36: Home's reference (Google News — Top stories) is often paced or 429'd. Its last-good copy (≤90 min)
// is used next; if that is empty too, a SECONDARY Home set of feeds already in the source list (BBC News,
// NPR News, The New York Times — top 5 each, feed order). `refSource` says which: live | lastGood | secondary.
export const RIVAL_SECONDARY = { general: ['BBC News', 'NPR News', 'The New York Times'] };
export const LASTGOOD_MAX_MS = 90 * 60e3;
export const rivalDelta = o => drain(rivalDeltaGen(o));
export function* rivalDeltaGen({ cat, items = [], ours = [], top = 10, now = Date.now(), dropped = [], merged = [], laneOk = null } = {}) {
  let refs = RIVAL_REF[cat]; if (!refs) return null;
  const pick = names => (items || []).filter(a => a && names.includes(a._feedName) && Number.isFinite(a._feedPos));
  let refSource = 'live', why = '';
  let cand = pick(refs).filter(a => !a._lastGoodAt);
  if (!cand.length) {
    const lg = pick(refs).filter(a => a._lastGoodAt && now - a._lastGoodAt <= LASTGOOD_MAX_MS);
    if (lg.length) { cand = lg; refSource = 'lastGood'; why = 'reference returned 0 items this load (paced / rate-limited) — its last-good copy is ≤90 min old'; }
    else if (RIVAL_SECONDARY[cat]) {
      const sec = RIVAL_SECONDARY[cat]; cand = sec.flatMap(n => pick([n]).sort((x, y) => x._feedPos - y._feedPos).slice(0, 5));
      refs = sec; refSource = 'secondary'; why = 'reference empty and no last-good copy ≤90 min — secondary Home set (top 5 each)';
    }
  }
  yield; const ref = cand
    .sort((a, b) => a._feedPos - b._feedPos || String(a._feedName).localeCompare(String(b._feedName)));
  yield; const seen = new Set(); const topRef = [];
  for (const a of ref) { const k = String(a.title || '').toLowerCase().slice(0, 60); if (seen.has(k)) continue; seen.add(k); topRef.push(a); if (topRef.length >= top) break; }
  const ourMembers = (ours || []).map(o => ({ o, mem: membersOf(o) }));
  const rows = []; for (let i = 0; i < topRef.length; i++) { const a = topRef[i];
    // R53: same matcher as clustering (linkVia), against our story's lead and only those members that
    // themselves link to the lead — a stray member inside a polluted cluster can't claim the match
    // (live: "Buffalo supermarket shooter convicted…" matched our "Feds shut down New York adult daycare…").
    const asRow = x => ({ title: x.title, cat: x.cat, source: x.source, pubDate: x.pubDate, members: x.link ? [{ link: x.link, title: x.title, source: x.source }] : [] });
    let hit = null; const A = asRow(a);
    for (const x of ourMembers) { const { o, mem } = x, lead = asRow(o); yield;
      if (linkVia(A, lead) || mem.some(m => m && m.title && m.title !== o.title && linkVia(asRow(m), lead) && linkVia(A, asRow(m)))) { hit = x; break; } }
    rows.push({ pos: i + 1, feed: a._feedName, title: String(a.title || '').slice(0, 90), onPage: !!hit, ourTitle: hit ? String(hit.o.title || '').slice(0, 70) : null });
  }
  const missing = []; for (const r of rows) if (!r.onPage) { yield; missing.push({ pos: r.pos, title: r.title, why: yield* whyMissingGen(topRef[r.pos - 1], { now, pageItems: items, dropped, merged, laneOk }) }); }
  return { cat, ref: refs, refSource, why, refEmpty: topRef.length === 0, top: rows, missing, coverage: rows.length ? `${rows.filter(r => r.onPage).length}/${rows.length}` : '0/0' };
}
