// AV.2 A3 — "For Me" (renamed from "For You"). Pure selector, so FeedPage / SportsPage can register the
// rows' keys with the composer BEFORE Latest is built (one story, one place). <=5 rows from followed
// topics / teams / places / keywords, fresh within 72 h, each with the interest that matched it
// ("because you follow X"). Muted interests never surface. Empty → [] (the module hides).
import { interestBoost } from './model.js';
let known = new Map(), knownFor = ''; // which topic each story matched, so a second look costs nothing
let matcher = null; export const setMatcher = m => { matcher = m; }; // R129: the word list (words.js) arrives with the feed reader, before the first fresh story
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
  const seen = new Set(), wide = i => matcher && (i.type === 'topic' || i.type === 'keyword'), topics = followed.filter(wide).map(i => [i.label, matcher(i.label)]), rest = followed.filter(i => !wide(i));
  const sig = topics.map(t => t[0]).join('|'); if (sig !== knownFor || known.size > 5000) { known = new Map(); knownFor = sig; }
  const out = [], extra = [], aside = [], per = {}; // R129: at most two rows a topic while another topic still has one
  for (const a of articles || []) {
    if (!a || !a.title) continue;
    d.scanned++;
    let because = null, inTitle = true;
    if (topics.length) { let hit = known.get(a.title); if (hit === undefined) { const f = x => topics.filter(([, m]) => m(x)).map(t => t[0]), t = f(a.title), d = t.length ? t : f(a.desc || ''); known.set(a.title, hit = d.length ? [d, !!t.length] : null); } if (hit) { inTitle = hit[1]; because = hit[0].reduce((b, l) => ((per[l] || 0) < (per[b] || 0) ? l : b)); } } // R163: a story on two topics goes to the one with fewer rows
    if (!because && rest.length) because = interestBoost(a, rest).matched[0] || null;
    if (!because && extraMatch) because = extraMatch(a) || null;
    if (!because || BETTING_RE.test(a.title)) continue; // AV.2 A6: betting never rides a follow into the rail
    d.matched++;
    const k = key(a);
    if (ex.has(k)) { d.placedHigher++; continue; }
    if (seen.has(k)) continue;
    const t = a.pubDate ? new Date(a.pubDate).getTime() : NaN;
    if (!Number.isFinite(t) || now - t > maxAgeH * 3_600_000) { d.stale++; continue; }
    seen.add(k);
    if (!inTitle) { if (aside.length < max) aside.push({ item: a, because }); continue; } // only its summary names the topic: used when the headlines run out
    if ((per[because] = (per[because] || 0) + 1) > 2) { if (extra.length < max) extra.push({ item: a, because }); continue; }
    out.push({ item: a, because });
    if (out.length >= max) break;
  }
  for (const x of aside) if (out.length < max && (per[x.because] = (per[x.because] || 0) + 1) <= 2) out.push(x);
  while (out.length < max && extra.length) out.push(extra.shift());
  d.rows = out.length;
  if (!out.length) d.hiddenReason = !d.matched ? `no-match-in-${maxAgeH}h` : (d.placedHigher && !d.stale ? 'all-placed-higher' : (d.stale && !d.placedHigher ? `matches-older-than-${maxAgeH}h` : 'placed-higher-or-stale'));
  return out;
}
