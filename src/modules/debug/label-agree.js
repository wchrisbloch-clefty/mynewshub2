// R15: one breadth number, audited. Every place a story's outlet count surfaces in the report —
// importance[].components.outlets, breaking[].detail.outlets, and the numbers painted on the card
// (labelCounts rows) — is matched by title and compared. `disagreements` must be 0. Pure.
const norm = t => String(t || '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40);
export function labelAgreement({ importance = [], breaking = [], rendered = [], mergedEvents = [] } = {}) {
  const by = new Map();
  const add = (title, where, n) => {
    if (!Number.isFinite(n)) return; const k = norm(title); if (!k) return;
    const e = by.get(k) || { title: String(title).slice(0, 60), counts: {} }; e.counts[where] = n; by.set(k, e);
  };
  for (const r of importance || []) add(r && r.title, 'importance', r && r.components && r.components.outlets);
  for (const b of breaking || []) add(b && b.title, 'breaking', b && b.detail && b.detail.outlets);
  for (const m of mergedEvents || []) add(m && m.lead, 'mergedEvent', m && m.families); // R22: importance[] vs the merged cluster's families
  // a card label with "N sources/outlets": every number on it is the card's claim (R7 keeps them equal)
  for (const c of rendered || []) for (const n of (c && c.numbers) || []) add(c.title, 'label', n);
  const detail = [...by.values()].filter(e => Object.keys(e.counts).length > 1 && new Set(Object.values(e.counts)).size > 1);
  return { disagreements: detail.length, detail };
}

// R21 (a): slowFeeds[] = feeds MEASURED at ≥1500 ms + categories whose enrichment queue took ≥1500 ms.
export const SLOW_MS = 1500;
export function slowFeedsReport(feeds = [], queueMsByCategory = null) {
  const out = (feeds || []).filter(f => f && Number(f.fetchMs) >= SLOW_MS).map(f => ({ ...f, kind: 'feed' }));
  for (const [cat, q] of Object.entries(queueMsByCategory || {})) if (q && Number(q.ms) >= SLOW_MS) out.push({ name: `${cat} enrichment queue`, cat, kind: 'queue', fetchMs: Number(q.ms), drained: q.drained ?? null });
  return out;
}

// R31: page-dependent report arrays are stamped with the page that wrote them (`__pageOf[key]`); a
// report keeps only the CURRENT page's arrays (a hidden Energy page re-writing importance[] must not
// show up in the Sports report). Pure.
export const PAGE_KEYS = ['importance', 'importanceOmitted', 'mergedEvents', 'alsoMovingRejected', 'headlineRejects', 'breakingRendered', 'topHeadlines', 'rivalDelta', 'trendingRendered', 'heroInfo'] // imagesRendered is rebuilt from the painted DOM of the current page — never stale;
export function scopeToPage(dbg = {}, page = null) {
  const out = { ...dbg }; const of = dbg.__pageOf || {};
  for (const k of PAGE_KEYS) if (!page || of[k] !== page) { if (k in out || of[k]) out[k] = null; }
  return out;
}
