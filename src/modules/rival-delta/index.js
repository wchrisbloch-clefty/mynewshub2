// C1 — RIVAL DELTA (QA). "What do rivals lead with that we don't?" Uses feeds the app ALREADY ingests
// as the reference — Google News Top stories (general), CNBC Top News (business/finance), ESPN / Yahoo
// Sports (sports) — no new fetches. For the active page: the reference feed's top 10 BY FEED ORDER
// (`_feedPos`, stamped at ingest), which of them are on our page (Top Stories / Top Headlines, matched
// by CLUSTER — same link, a shared cluster member, or a strong same-story title match), and which are
// missing ("not on your radar"). Pure + node-tested; the report field is `rivalDelta`.
import { sameStoryStrong } from '../clustering/index.js';

// Reference feeds per page (exact feed NAMES from DEFAULT_FEEDS — nothing guessed).
export const RIVAL_REF = {
  general: ['Google News — Top stories'],
  business: ['CNBC Top News'], finance: ['CNBC Top News'],
  sports: ['ESPN', 'ESPN NFL', 'ESPN NBA', 'ESPN MLB', 'ESPN CFB', 'ESPN CBB', 'Yahoo Sports'],
};
const membersOf = a => [a, ...((a && a._members) || []), ...((a && a._clusterMembers) || []), ...((a && a._dups) || [])].filter(Boolean);

// items: every item of the page's category (carrying `_feedName` + `_feedPos`); ours: the rendered Top
// Stories + Top Headlines items (each with its members). → null when the page has no reference feed.
export function rivalDelta({ cat, items = [], ours = [], top = 10 } = {}) {
  const refs = RIVAL_REF[cat]; if (!refs) return null;
  const ref = (items || []).filter(a => a && refs.includes(a._feedName) && Number.isFinite(a._feedPos))
    .sort((a, b) => a._feedPos - b._feedPos || String(a._feedName).localeCompare(String(b._feedName)));
  const seen = new Set(); const topRef = [];
  for (const a of ref) { const k = String(a.title || '').toLowerCase().slice(0, 60); if (seen.has(k)) continue; seen.add(k); topRef.push(a); if (topRef.length >= top) break; }
  const ourMembers = (ours || []).map(o => ({ o, mem: membersOf(o) }));
  const rows = topRef.map((a, i) => {
    const hit = ourMembers.find(({ mem }) => mem.some(m => sameStoryStrong(a, m)));
    return { pos: i + 1, feed: a._feedName, title: String(a.title || '').slice(0, 90), onPage: !!hit, ourTitle: hit ? String(hit.o.title || '').slice(0, 70) : null };
  });
  return { cat, ref: refs, top: rows, missing: rows.filter(r => !r.onPage).map(r => ({ pos: r.pos, title: r.title })), coverage: rows.length ? `${rows.filter(r => r.onPage).length}/${rows.length}` : '0/0' };
}
