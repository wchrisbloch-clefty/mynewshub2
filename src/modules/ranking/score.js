// src/modules/ranking/score.js — AE2: IMPORTANCE ranking. Pure, unit-tested, built on the
// existing clustering (_clusterMembers). Replaces "sort by pubDate only", which let a fan blog
// posted 3 minutes ago outrank a wire story from an hour ago.
//
//   score = 3·min(distinctCoreOutlets,3) + 1·min(distinctSpecialistOutlets,2)
//         + recencyDecay(ageHours, halfLife) + followBoost − fanPenalty
//
// fan/alt/local sources NEVER count toward coverage; a cluster with only fan/local/alt sources
// scores 0 for coverage (recency only, minus a fan penalty). followBoost (+1, capped) comes from a
// followed team or a voice flag (AE5). A kill switch (?rank=legacy / stored flag) restores pure
// recency so CB can compare.

import { outletFamily } from './family.js';
import { rankOf } from './rank.js';
import { freshWindow } from './freshness.js';
import { newest } from '../freshness-gate.js';

// Half-life (hours) per category — how fast importance decays with age.
export const HALF_LIFE = { general: 6, business: 6, bloom: 6, finance: 6, sports: 3, tech: 12, health: 24, popculture: 24, comedy: 24 };

export function recencyDecay(ageHours, halfLife = 6) {
  const h = Math.max(0, Number(ageHours) || 0);
  return 4 * Math.pow(0.5, h / Math.max(1, halfLife)); // 4 at age 0, 2 at one half-life, 1 at two
}

/** Members of a cluster (the clustered articles), or the single article. */
export function clusterMembers(c) {
  return Array.isArray(c && c._clusterMembers) && c._clusterMembers.length ? c._clusterMembers : [c];
}

function hoursSince(pubDate, now) {
  const t = new Date(pubDate).getTime();
  if (!Number.isFinite(t)) return 999; // R118: was 0, so a story without a date counted as brand new (above "Last hour", first in Top now)
  return Math.max(0, ((now || Date.now()) - t) / 3_600_000);
}

/** Distinct outlets by rank across a cluster's members. fan/alt/local never count toward coverage. */
export function coverageOf(cluster) {
  const core = new Set(), spec = new Set();
  let hasFan = false, hasAlt = false, hasLocal = false, hasReal = false;
  for (const m of clusterMembers(cluster)) {
    const r = rankOf(m && m.source);
    const fam = outletFamily(m && m.source, m && m.title); // AV.2 J1a: one outlet family = one outlet
    if (r === 'core' && fam) { core.add(fam); hasReal = true; }
    else if (r === 'specialist' && fam) { spec.add(fam); hasReal = true; }
    else if (r === 'fan') hasFan = true;
    else if (r === 'alt') hasAlt = true;
    else if (r === 'local') hasLocal = true;
  }
  return { core: core.size, specialist: spec.size, hasFan, hasAlt, hasLocal, hasReal };
}

/**
 * Importance score for a clustered story. Pure.
 * ctx: { cat, now, halfLife?, followBoost?(number), trending?(bool) }
 */
export function scoreStory(cluster, ctx = {}) {
  if (!cluster) return 0;
  const cov = coverageOf(cluster);
  const coverage = 3 * Math.min(cov.core, 3) + 1 * Math.min(cov.specialist, 2);
  const halfLife = ctx.halfLife || HALF_LIFE[ctx.cat] || 6;
  const ageHours = cluster.ageHours != null ? cluster.ageHours : hoursSince(cluster.pubDate, ctx.now);
  const recency = recencyDecay(ageHours, halfLife);
  const followBoost = Math.min(1, Number(ctx.followBoost) || 0);
  const trending = ctx.trending ? 1 : 0; // AE4 cap +1, counted once
  // AI1.10: a major local event (severe-weather alert etc.) surfaces immediately — a boost big
  // enough to beat a same-coverage ordinary local story, so the Houston weather alert outranks the
  // routine deputy-crash item. Applied by the caller only for a qualifying local/core outlet.
  const majorEvent = ctx.majorEvent ? 5 : 0;
  // AI1.5: opinion/lifestyle are pushed out of Top now (large sink, still rank in Latest); analysis is
  // only mildly downranked. The caller passes the penalty via ctx.downrank.
  const downrank = Number(ctx.downrank) || 0;
  const fanPenalty = (cov.hasFan && coverage === 0) ? 2 : 0;
  // AI1.2: a stale item (past the category's Top-now freshness window) can NEVER outrank a fresh
  // one in any band that scores by importance — it sinks below every in-window story, no matter
  // how broad its coverage, so a 6-day-old item never sits above a 3-hour-old one. It still appears
  // (in Latest). `STALE_SINK` is larger than the max achievable fresh score (coverage 11 + recency 4
  // + boosts), so the ordering is strict.
  const stalePenalty = ageHours > freshWindow(ctx.cat, 'topnow') ? STALE_SINK : 0;
  return Math.max(0, coverage + recency + followBoost + trending + majorEvent - fanPenalty - stalePenalty - downrank);
}
const STALE_SINK = 100;
// AI1.5 penalties the caller passes as ctx.downrank: opinion/lifestyle sink out of Top now (but stay
// in Latest); analysis is only nudged down.
export const DOWNRANK = { opinion: 50, lifestyle: 50, analysis: 2 };

// ADD-7.9: non-US culture downrank. A US reader's Pop Culture feed should not be led by a UK-only
// media/celebrity story (e.g. the Huw Edwards / BBC documentary saga) carried by BBC/Guardian. This
// is a SOFT downrank (score only — never changes a tier, never removes the item; it still shows in
// Latest), and it fires ONLY on a positive non-US signal so a US culture story on Guardian US is safe.
const UK_OUTLET_RE = /\b(bbc|guardian|sky news|itv|telegraph|daily mail|the independent|the times|the mirror|channel 4|metro)\b/i;
const NONUS_CUE_RE = /\b(bbc|itv|itv1|ofcom|britain|british|u\.?k\.?|london|glasgow|scotland|scottish|wales|welsh|northern ireland|westminster|downing street|whitehall|nhs|ofsted|premier league|eastenders|coronation street|strictly|king charles|queen camilla|royal family|duchess|duke of|\bmp\b|\bmps\b|£)\b/i;
const US_CUE_RE = /\b(u\.?s\.?|america|american|hollywood|nfl|nba|mlb|super bowl|grammys|oscars|billboard|new york|los angeles|california|texas|washington|\$)\b/i;
const CULTURE_CATS = /^(popculture|comedy|entertainment|culture)$/;
export function nonUsCultureDownrank(item, { penalty = 30 } = {}) {
  if (!item) return 0;
  if (!CULTURE_CATS.test(item.cat || '')) return 0;
  if (!UK_OUTLET_RE.test(item.source || '')) return 0;
  const text = ((item.title || '') + ' ' + (item.desc || ''));
  if (US_CUE_RE.test(text)) return 0;        // explicitly US-centric → don't penalize
  return NONUS_CUE_RE.test(text) ? penalty : 0; // require a positive non-US signal
}

// ADD-8: HERO rule. The page lead should be the highest-scoring cluster that is genuinely a big
// story RIGHT NOW — carried by >= 2 CORE outlets within the last `withinH` hours — and, for a neutral
// front page, led by a wire headline (AP/Reuters) when one is in that cluster. `scoreOf` and
// `coverageOf` are injected (pure). Returns the chosen item, or null when nothing qualifies (the
// caller then keeps its existing lead — this never regresses to no lead).
const WIRE_RE = /\b(ap news|associated press|reuters|\bap\b)\b/i;
export function isNeutralWire(source) { return WIRE_RE.test(String(source || '')); }
export function selectHero(items, { now = Date.now(), coverageOf, scoreOf, withinH = 6 } = {}) {
  if (!coverageOf || !scoreOf) return null;
  const fresh = a => { const t = new Date(a && a.pubDate).getTime(); return Number.isFinite(t) && (now - t) <= withinH * 3600e3 && t <= now + 3600e3; };
  const q = (items || []).filter(a => fresh(a) && (coverageOf(a).core || 0) >= 2);
  if (!q.length) return null;
  // Highest score; tie-break toward a neutral wire headline, then recency.
  q.sort((a, b) => (scoreOf(b) - scoreOf(a))
    || ((isNeutralWire(b.source) ? 1 : 0) - (isNeutralWire(a.source) ? 1 : 0))
    || (new Date(b.pubDate) - new Date(a.pubDate)));
  return q[0];
}

/**
 * AI1.5 geo-mix (soft rule): if NO geopolitics item is in the top `topN`, but >= 2 CORE outlets carry
 * a geo item within `withinHours`, promote the highest-ranked geo item into the top N (swap into the
 * last top-N slot). Pure: `isGeo(item)` and `isCore(item)` are injected; `onApply` is an optional log
 * hook. Returns a new array (unchanged when the rule doesn't fire).
 */
export function ensureGeoMix(ranked, { isGeo, isCore, topN = 5, onApply } = {}) {
  const list = [...(ranked || [])];
  if (!isGeo || list.length <= 1) return list;
  const top = list.slice(0, topN);
  if (top.some(isGeo)) return list; // a geo story already leads — nothing to do
  const geoIdx = list.findIndex(isGeo);
  if (geoIdx < topN) return list;
  // Count distinct CORE outlets across all geo items (the "it's genuinely big" gate).
  const coreOutlets = new Set();
  for (const a of list) { if (isGeo(a) && isCore && isCore(a)) coreOutlets.add(a.source); }
  if (coreOutlets.size < 2) return list;
  const [picked] = list.splice(geoIdx, 1);
  list.splice(Math.max(0, topN - 1), 0, picked); // place in the last top-N slot
  if (onApply) onApply(picked);
  return list;
}

/** Default Top-now eligibility: real coverage, OR a follow boost. Excludes pure fan/alt/local. */
export function defaultEligible(cluster, score, ctx = {}) {
  const cov = coverageOf(cluster);
  if (cov.hasReal && (cov.core + cov.specialist) >= 1) return true;
  return (Math.min(1, Number(ctx.followBoost) || 0) > 0) && cov.hasReal;
}

/**
 * AI1.1: STRICT eligibility for Sports Top now / State of Play — a fan hot-take cannot lead.
 * Requires >= 1 CORE outlet AND >= 2 distinct outlets, UNLESS the item is about a followed team
 * (followBoost > 0), which may lead on a single core/specialist outlet. fan/alt/local still never
 * count toward coverage (coverageOf drops them), so a pure fan cluster can never qualify.
 */
export function strictEligible(cluster, score, ctx = {}) {
  const cov = coverageOf(cluster);
  const followed = Math.min(1, Number(ctx.followBoost) || 0) > 0;
  if (followed) return cov.hasReal && (cov.core + cov.specialist) >= 1;
  return cov.core >= 1 && (cov.core + cov.specialist) >= 2;
}

/**
 * AI1.3: interleave so no more than `maxConsecutive` items from one publisher run back-to-back.
 * Order-preserving where possible: when the next item would exceed the run, the earliest
 * different-publisher item is pulled forward instead of dropping anything.
 */
export function interleaveByPublisher(items, maxConsecutive = 3) {
  const queue = [...(items || [])];
  const out = [];
  let lastPub = null, run = 0;
  while (queue.length) {
    let idx = 0;
    if (run >= maxConsecutive) {
      const alt = queue.findIndex(a => (a && a.source) !== lastPub);
      if (alt > 0) idx = alt; // pull a different publisher forward; if none, accept the run
    }
    const picked = queue.splice(idx, 1)[0];
    const pub = (picked && picked.source) || '?';
    if (pub === lastPub) run++; else { lastPub = pub; run = 1; }
    out.push(picked);
  }
  return out;
}

/**
 * Split clusters into "Top now" (top N by score within `withinHours`, max `perPublisher` per
 * outlet) and "Latest" (the rest, chronological). Pure; no dedup beyond what the caller passed.
 * ctx may carry: cat, now, boostOf(cluster)->number, trendingOf(cluster)->bool,
 * eligible(cluster,score,ctx)->bool (AE3 passes a stricter one), topN, perPublisher, withinHours.
 */
export function splitTopNowLatest(clusters, ctx = {}) {
  const now = ctx.now || Date.now();
  const topN = ctx.topN || 6;
  const perPublisher = ctx.perPublisher || 2;
  // AI1.2: Top-now freshness window comes from the per-category constant (default 48h), not a
  // fixed 24h — but an explicit ctx.withinHours still wins. Older items drop to Latest only.
  const withinHours = ctx.withinHours || freshWindow(ctx.cat, 'topnow');
  const eligible = ctx.eligible || defaultEligible;
  const boostOf = ctx.boostOf || (() => 0);
  const trendingOf = ctx.trendingOf || (() => false);

  const scored = (clusters || []).map(c => {
    const sctx = { cat: ctx.cat, now, halfLife: ctx.halfLife, followBoost: boostOf(c), trending: trendingOf(c) };
    const ageHours = c.ageHours != null ? c.ageHours : hoursSince(c.pubDate, now);
    return { c, score: scoreStory(c, sctx), ageHours, sctx };
  });

  // Top now: eligible, within the window, highest score, capped per publisher.
  const perPub = new Map();
  const topNow = [];
  for (const s of scored.filter(s => s.ageHours <= withinHours && eligible(s.c, s.score, s.sctx))
                        .sort((a, b) => b.score - a.score || a.ageHours - b.ageHours)) {
    const pub = s.c.source || '?';
    const n = perPub.get(pub) || 0;
    if (n >= perPublisher) continue;
    perPub.set(pub, n + 1);
    topNow.push(s.c);
    if (topNow.length >= topN) break;
  }

  // Latest: everything NOT in Top now, newest first, then AI1.3 interleave so no publisher runs
  // more than 3 in a row (Motley Fool x4 → broken up, nothing dropped).
  const inTop = new Set(topNow.map(c => c.link || c));
  const latestChrono = scored.filter(s => !inTop.has(s.c.link || s.c))
                       .map(s => s.c);
  // R118: a story without a date never moves up through the interleave: dated ones first, then those after today's
  newest(latestChrono); const hasDate = c => Number.isFinite(new Date(c.pubDate).getTime()), at = latestChrono.findIndex(c => !hasDate(c)), n = ctx.maxConsecutive || 3;
  const latest = at < 0 ? interleaveByPublisher(latestChrono, n) : [...interleaveByPublisher(latestChrono.slice(0, at), n), ...interleaveByPublisher(latestChrono.slice(at), n)];
  return { topNow, latest };
}

/** Legacy ordering: pure recency (the pre-AE2 behaviour), for the ?rank=legacy kill switch. */
export function legacyOrder(clusters) {
  return [...(clusters || [])].sort((a, b) => new Date(b.pubDate) - new Date(a.pubDate));
}
