// AJ1: Search v2 — My-feed relevance ranking (PURE) + News scope merge/dedupe. Title weight > desc,
// phrase + whole-word boosts, recency decay, source-tier boost, typo tolerance, clustered (one story,
// "also covered by N"). Operators from parse.js constrain the set.
import { parseQuery, tokenMatches } from './parse.js';
import { fold } from './fold.js'; // R154
import { rankOf } from '../ranking/rank.js';
import { clusterKey } from '../clustering/index.js';
import { firstTime } from './fold.js';

const TIER_BOOST = { core: 1.5, specialist: 0.8, local: 0.5, fan: 0, alt: 0 };
const words = (s) => fold(s).match(/[a-z0-9]+/g) || [];

/** Relevance score for one item against a parsed query. 0 = excluded/no match. */
export function scoreItem(item, parsed, { now = Date.now() } = {}) {
  const title = item.title || '', desc = item.desc || '';
  const hay = fold(title + ' ' + desc);
  // hard filters first
  for (const ex of parsed.excludes) if (hay.includes(fold(ex))) return 0;
  for (const ph of parsed.phrases) if (!hay.includes(fold(ph))) return 0;
  if (parsed.sites.length) { const host = (() => { try { return new URL(item.link || '').host.replace(/^www\./, ''); } catch { return ''; } })(); if (!parsed.sites.some((s) => host.includes(s))) return 0; }
  if (parsed.sources.length) { const src = (item.source || '').toLowerCase(); if (!parsed.sources.some((s) => src.includes(s))) return 0; }
  if (parsed.in) { const cat = (item.cat || '').toLowerCase(); if (cat && parsed.in && cat !== parsed.in && !hay.includes(parsed.in)) return 0; }
  if (parsed.when) { const t = new Date(item.pubDate || 0).getTime(); if (Number.isFinite(t) && now - t > parsed.when.ms) return 0; }

  const titleWords = words(title), descWords = words(desc);
  let score = 0;
  const terms = parsed.terms.flatMap((t) => fold(t).split(' ')).filter((t) => t.length >= 2);
  const needed = terms.length + parsed.phrases.length;
  let hit = 0;
  for (const term of terms) {
    if (titleWords.some((w) => tokenMatches(term, w))) { score += 3; hit++; }        // title weight
    else if (descWords.some((w) => tokenMatches(term, w))) { score += 1; hit++; }      // desc weight
  }
  // phrases already required above; reward them
  for (const ph of parsed.phrases) { if (fold(title).includes(fold(ph))) score += 4; else score += 2; }
  if (needed > 0 && hit === 0 && parsed.phrases.length === 0) return 0; // no term matched
  // whole-term-in-title bonus (all terms in title)
  if (terms.length && terms.every((t) => titleWords.some((w) => tokenMatches(t, w)))) score += 2;
  // recency decay (half-life ~48h) + source-tier boost
  const ageH = Math.max(0, (now - new Date(item.pubDate || now).getTime()) / 3600e3);
  score += 2 * Math.pow(0.5, ageH / 48);
  score += TIER_BOOST[rankOf(item.source)] ?? 0.8;
  return score;
}

/** Rank + cluster a feed for a query. Returns [{ item, score, alsoCount }] one row per story. */
export function rankMyFeed(items, query, { now = Date.now(), limit = 40 } = {}) {
  const parsed = parseQuery(query);
  const scored = [];
  for (const it of items || []) { const s = scoreItem(it, parsed, { now }); if (s > 0) scored.push({ item: it, score: s }); }
  scored.sort((a, b) => b.score - a.score || new Date(b.item.pubDate || 0) - new Date(a.item.pubDate || 0));
  // cluster: one row per story, count the rest as "also covered by N"
  const byKey = new Map();
  const fresh = firstTime();
  for (const row of scored) {
    if (!fresh(row.item.link)) continue; // the same article, not another outlet
    const k = clusterKey ? clusterKey(row.item.title) : (row.item.title || '').slice(0, 48).toLowerCase();
    const cur = byKey.get(k);
    if (!cur) byKey.set(k, { ...row, alsoCount: 0, _key: k });
    else cur.alsoCount += 1;
  }
  return [...byKey.values()].sort((a, b) => b.score - a.score).slice(0, limit);
}

/** Merge News results from multiple providers (Google News + Bing), dedupe by cluster key. */
export function mergeNews(lists = [], { limit = 25 } = {}) {
  const byKey = new Map(), fresh = firstTime();
  for (const list of lists) {
    for (const it of list || []) {
      if (!fresh(it.link)) continue;
      const k = clusterKey ? clusterKey(it.title) : (it.title || '').slice(0, 48).toLowerCase();
      const cur = byKey.get(k);
      if (!cur) byKey.set(k, { ...it, _key: k, outlets: new Set([it.source].filter(Boolean)) });
      else if (it.source) cur.outlets.add(it.source);
    }
  }
  return [...byKey.values()]
    .map((it) => ({ ...it, alsoCount: Math.max(0, it.outlets.size - 1), outlets: undefined }))
    .sort((a, b) => new Date(b.pubDate || 0) - new Date(a.pubDate || 0))
    .slice(0, limit);
}
