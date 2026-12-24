// AV.2 A3 — "For Me" (renamed from "For You"). Pure selector, so FeedPage / SportsPage can register the
// rows' keys with the composer BEFORE Latest is built (one story, one place). <=5 rows from followed
// topics / teams / places / keywords, fresh within 72 h, each with the interest that matched it
// ("because you follow X"). Muted interests never surface. Empty → [] (the module hides).
import { interestBoost } from './model.js';
import { BETTING_RE } from '../lanes/index.js';

// articles: candidate items (cluster reps). opts.excludeKeys: keys a higher-precedence surface placed.
// opts.extraMatch(a) → label|null: an additional follow source (e.g. Sports followed teams).
export function selectForMe(articles, { interests = [], excludeKeys, storyKey, now = Date.now(), max = 5, maxAgeH = 72, extraMatch, diag } = {}) {
  const followed = (interests || []).filter(i => i && !i.muted && i.type !== 'entity'); // R102: a followed voice is a person, not a topic: names rarely appear in headlines
  // R6: For Me HIDES when empty by design (AV.2 A3). `diag` (optional) records WHY, for the report.
  const d = diag || {};
  Object.assign(d, { followed: followed.length, teamFollows: !!extraMatch, scanned: 0, matched: 0, placedHigher: 0, stale: 0, rows: 0, hiddenReason: null });
  if (!followed.length && !extraMatch) { d.hiddenReason = 'no-follows'; return []; }
  const key = storyKey || (a => (a.title || '').slice(0, 48).toLowerCase());
  const ex = excludeKeys || new Set();
  const seen = new Set();
  const out = [];
  for (const a of articles || []) {
    if (!a || !a.title) continue;
    if (BETTING_RE.test(a.title)) continue; // AV.2 A6: betting never rides a follow into the rail
    d.scanned++;
    let because = null;
    if (followed.length) {
      const r = interestBoost(a, followed);
      if (r.muted) continue;
      if (r.matched.length) because = r.matched[0];
    }
    if (!because && extraMatch) because = extraMatch(a) || null;
    if (!because) continue;
    d.matched++;
    const k = key(a);
    if (ex.has(k)) { d.placedHigher++; continue; }
    if (seen.has(k)) continue;
    const t = a.pubDate ? new Date(a.pubDate).getTime() : NaN;
    if (!Number.isFinite(t) || now - t > maxAgeH * 3_600_000) { d.stale++; continue; }
    seen.add(k);
    out.push({ item: a, because });
    if (out.length >= max) break;
  }
  d.rows = out.length;
  if (!out.length) d.hiddenReason = !d.matched ? `no-match-in-${maxAgeH}h` : (d.placedHigher && !d.stale ? 'all-placed-higher' : (d.stale && !d.placedHigher ? `matches-older-than-${maxAgeH}h` : 'placed-higher-or-stale'));
  return out;
}
