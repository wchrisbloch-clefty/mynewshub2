import { topicKeyOf } from './event.js';
// Z1: selectTopStories (below) composes these with the shared clustering + filter helpers.
import { capByPublisher, rankClusters, sameStory } from '../clustering/index.js';
import { isSatire } from '../satire/index.js';
import { isPromoItem, isJunkTitle, isLocalOnlySource, isHardNewsTitle } from '../breaking/index.js';
import { rankOf } from '../ranking/rank.js';
import { outletFamily } from '../ranking/family.js';
import { entityTokens } from '../clustering/entity.js';

// AF3.1: ONE ranking. Top Stories now scores like scoreStory (AE2) — distinct-outlet coverage
// (clusterSize) PLUS source rank (core > specialist > fan), so a widely-covered wire story leads
// and a fan blog cannot, instead of pure clusterSize. Keeps the recency tiebreak.
const rankScore = a => { const r = rankOf(a && a.source); return r === 'core' ? 3 : r === 'fan' ? -2 : (r === 'alt' || r === 'local') ? 0 : 1; };
const topScore = a => (a && a.clusterSize || 1) * 2 + rankScore(a);

// S7: Home "Top Stories" selection. The old selection was a category round-robin (the first
// image item of sports, then business, then …), so a niche trade interview or a weekly-award
// blurb took a slot a national headline should have. This ranks the WHOLE cross-category pool by
// how widely the cluster is covered (distinct outlets), then recency — and allows at most ONE
// non-general-category story, and only when it is well-covered (>=2 outlets) or breaking. Pure +
// unit-tested; it does NOT touch K4's per-category balance for the sections below.
//
// items: [{ key, cat, clusterSize, pubDate, breaking }]  (already image-eligible where required)
// nonGeneralUsed: how many non-general slots the lead/hero already consumed (0 or 1).
// R9: FRESHNESS FLOOR — a Top Story is ≤24 h old (live: Energy #2 was 6 days old, API ageMin 8787,
// while Top Now already dropped 12 stale items). Fewer rows beat an old one. A bad/missing date fails.
// `dropped` (optional array) receives {title, ageH, reason} for the report's topStoriesDropped[].
export const TOP_FRESH_H = 24;
export function freshTopStories(items, { now = Date.now(), maxH = TOP_FRESH_H, dropped = null } = {}) {
  const out = [];
  for (const a of items || []) {
    if (!a) continue;
    const t = new Date(a.pubDate || 0).getTime();
    const ok = Number.isFinite(t) && t > 0 && now - t <= maxH * 3600e3 && t - now <= 10 * 60e3;
    if (ok) out.push(a);
    else if (dropped) dropped.push({ title: String(a.title || '').slice(0, 90), ageH: Number.isFinite(t) && t > 0 ? Math.round((now - t) / 360e3) / 10 : null, reason: Number.isFinite(t) && t > 0 ? (t > now ? 'future-date' : `older-than-${maxH}h`) : 'no-date' });
  }
  return out;
}
// one outlet, and no story others carry shares two real words with it (then it is a piece of that event, not a lone story)
const wordsIn = t => new Set((String(t || '').toLowerCase().match(/[a-z]{4,}/g) || []).filter(w => !/^(?:trump|with|from|that|this|after|over|says|have|will|into|more|than|their|amid|about|first|year)$/.test(w)));
const outletsOf = p => (p._impParts || {}).outlets || p.clusterSize || 1;
export const isLone = (a, all) => { if (outletsOf(a) > 1) return false; const w = wordsIn(a.title); return !all.some(b => outletsOf(b) > 1 && [...wordsIn(b.title)].filter(x => w.has(x)).length > 1); };
// R124: hard news under twelve hours old that three or more outlets carry
export const isWideHard = (a, now = Date.now()) => !!a && (a.clusterSize || 1) >= 3 && now - new Date(a.pubDate || 0) < 432e5 && isHardNewsTitle(a);
export function rankHomeTop(items, { max = 5, nonGeneralUsed = 0, seedSources = [], seedTitles = [], rankV2 = true, now = Date.now(), omitted = null, all = items } = {}) {
  const seen = new Set();
  const dedup = [];
  for (const a of items || []) { if (!a || seen.has(a.key)) continue; seen.add(a.key); dedup.push(a); }
  // U1: when the caller provides an importance score (0–100), rank by IMPORTANCE (breadth × tier,
  // category, hub, velocity, recency, minus commerce/single-outlet penalties) — a widely-covered
  // macro/national story leads over a fresher niche one. Falls back to the AF3.1 coverage+rank score
  // (or pure clusterSize under ?rank=legacy) when importance isn't supplied.
  const hasImp = (items || []).some(a => a && typeof a.importance === 'number');
  const score = hasImp ? (a => (a && typeof a.importance === 'number' ? a.importance : -1))
    : rankV2 ? topScore : (a => (a && a.clusterSize) || 1);
  dedup.sort((a, b) => {
    const c = score(b) - score(a);
    if (c) return c;
    return new Date(b.pubDate || 0) - new Date(a.pubDate || 0);
  });
  const out = [];
  let ng = nonGeneralUsed;
  const overflow = []; // kept to fill the tail so Top Stories is never short
  // AA4.5: ≤2 rows per publisher, and the LEAD is counted (seedSources) — fixes "three NY Post in
  // the first five" where the hero's publisher slipped the cap. Keyed like capByPublisher.
  const PUB_MAX = 2;
  // AV.2 J1b: the cap keys on the OUTLET FAMILY (CNBC Top News + CNBC Energy = CNBC).
  const pub = a => ((a && (outletFamily(a.source, a.title) || a.source)) || '').toLowerCase();
  // AV.2 J1b (B2 topic spread): ≤2 rows per dominant named entity (Trump counts once per event
  // cluster — the pool is already one row per cluster — and ≤2 in total). Seeded with the hero.
  const ENT_MAX = 2;
  const entCount = new Map();
  // "Dominant" = a name (≥4 chars) in ≥3 of the top-12 candidates — Title-Case headline words that
  // happen to be capitalised are not entities worth capping.
  const freq = new Map();
  for (const a of dedup.slice(0, 12)) for (const e of entityTokens((a && a.title) || '')) if (e.length >= 4) freq.set(e, (freq.get(e) || 0) + 1);
  const entsOf = a => [...entityTokens((a && a.title) || '')].filter(e => (freq.get(e) || 0) >= 3);
  const entOver = a => entsOf(a).some(e => (entCount.get(e) || 0) >= ENT_MAX);
  const entAdd = a => { for (const e of entsOf(a)) entCount.set(e, (entCount.get(e) || 0) + 1); };
  for (const t of seedTitles) entAdd({ title: t });
  // R2 (b) topic spread: ≤2 rows per topic key (live: all six were Capitol Hill). Seeded with the hero.
  const TOPIC_MAX = 2;
  const topicCount = new Map();
  const topicOver = a => { const k = topicKeyOf(a && a.title); return !!k && (topicCount.get(k) || 0) >= TOPIC_MAX; };
  const topicAdd = a => { const k = topicKeyOf(a && a.title); if (k) topicCount.set(k, (topicCount.get(k) || 0) + 1); };
  for (const t of seedTitles) topicAdd({ title: t });
  const pubCount = new Map();
  for (const s of seedSources) { const k = (s || '').toLowerCase(); if (k) pubCount.set(k, (pubCount.get(k) || 0) + 1); }
  for (const a of dedup) {
    if (out.length >= max) break;
    const p = pub(a);
    if (p && (pubCount.get(p) || 0) >= PUB_MAX) { overflow.push(a.key); continue; }
    if (entOver(a) || topicOver(a)) { overflow.push(a.key); continue; }
    const isGeneral = (a.cat || 'general') === 'general';
    if (!isGeneral) {
      if (ng >= 1 || !((a.clusterSize || 1) >= 2 || a.breaking)) { overflow.push(a.key); continue; }
      ng++;
    }
    out.push(a.key); entAdd(a); topicAdd(a);
    if (p) pubCount.set(p, (pubCount.get(p) || 0) + 1);
  }
  // never leave Top Stories short: top up from the rejected pool (keeps 6 filled on thin data) — but
  // still honour BOTH the ≤2/publisher cap AND the non-general gate, so capping general stories can't
  // pull a niche single-outlet non-general item (e.g. a tornado story from a sports source) up into
  // Top Stories. Better a short list than a wrong one.
  for (const k of overflow) {
    if (out.length >= max) break;
    const a = dedup.find(x => x.key === k); const p = pub(a);
    if (p && (pubCount.get(p) || 0) >= PUB_MAX) continue;
    if (topicOver(a)) continue;
    const isGeneral = (a && (a.cat || 'general') === 'general');
    if (!isGeneral) { if (ng >= 1 || !((a.clusterSize || 1) >= 2 || a.breaking)) continue; ng++; }
    out.push(k); topicAdd(a); if (p) pubCount.set(p, (pubCount.get(p) || 0) + 1);
  }
  // R2 (a) agreement: a story ≥4 outlet families inside 2 h is in Top Stories — it bypasses the
  // publisher / entity caps and displaces the weakest non-agreement row — unless the topic cap is held
  // by other agreement stories; then it is REPORTED (importanceOmitted) with the reason, never dropped
  // silently. Order stays importance order.
  // R9 (R2a carry-over): ≥4 families is eligible inside the whole freshness floor — no 2-hour window,
  // so a story Top Headlines carries with ≥4 families can't be missing from Top Stories for its age.
  const agree = a => a && (a.clusterSize || 1) >= 4 && (now - new Date(a.pubDate || 0).getTime()) <= TOP_FRESH_H * 3600e3;
  const byKey = new Map(dedup.map(a => [a.key, a]));
  const tkOf = k => topicKeyOf(byKey.get(k).title);
  for (const a of dedup) {
    if (!agree(a) || out.includes(a.key)) continue;
    const tk = topicKeyOf(a.title);
    const capped = tk && out.filter(k => tkOf(k) === tk).length >= TOPIC_MAX;
    if (!capped && out.length < max) { out.push(a.key); continue; }
    const drop = [...out].reverse().find(k => !agree(byKey.get(k)) && (!capped || tkOf(k) === tk));
    if (drop) out.splice(out.indexOf(drop), 1, a.key);
    else if (omitted) omitted.push({ key: a.key, title: a.title, families: a.clusterSize, reason: capped ? 'topic-cap:' + tk : 'slots-held-by-agreement-stories' });
  }
  // R124: a story one outlet carries (and that is no piece of a wider one) gives its place to hard news three or more carry (a topic still gets two places at most)
  for (const a of dedup) {
    if (out.includes(a.key) || /^(sports|popculture|comedy)$/.test(a.cat || '') || !isWideHard(a, now)) continue;
    const drop = [...out].reverse().find(k => isLone(byKey.get(k), all)); if (!drop) break;
    const tk = topicKeyOf(a.title); if (tk && out.filter(k => k !== drop && tkOf(k) === tk).length + (seedTitles.some(t => topicKeyOf(t) === tk) ? 1 : 0) >= TOPIC_MAX) continue;
    out.splice(out.indexOf(drop), 1, a.key);
  }
  const pos = new Map(dedup.map((a, i) => [a.key, i]));
  out.sort((x, y) => pos.get(x) - pos.get(y));
  return out;
}

// Z1: ONE "Top stories" list, built only from existing parts — rankHomeTop (cluster size then
// recency, <=1 non-general and only when well-covered or breaking), capByPublisher (<=2 per
// publisher), isPromoItem/isSatire filtering, and breaking dedupe via sameStory. Returns up to
// `max` ARTICLE objects (phone shows 5 + Show-all, desktop main 1-6 + rail continuation 7-11).
// This is the SINGLE cross-category ranked list that replaces the old phone round-robin AND the
// phone State-of-Play card (the double dip): both drew from the same pool under two names.
//   general : general-category stories (already loaded)
//   allCats : the whole cross-category pool (for the <=1 well-covered non-general slot)
//   breaking: the breaking items to dedupe against (a breaking story never repeats in the list)
//   minOutlets: the non-general eligibility threshold (Z2 raises it to 3)
export function selectTopStories({ general = [], allCats = [], breaking = [], max = 6, minOutlets = 2 } = {}) {
  const clean = arr => (arr || []).filter(a => a && a.title && a.link && !isPromoItem(a) && !isSatire(a) && !isJunkTitle(a) && !isLocalOnlySource(a.source)); // AN3: no issue/TOC titles, no local-only mags
  // A TITLE key (matching the app's storyKey) collapses multi-outlet variants of ONE story to a
  // single row and guarantees the breaking↔Top-stories dedup holds even when the breaking item and
  // the pool item are clustered differently (sameStory can miss across _clusterMembers).
  const titleKey = a => ((a.title || '').slice(0, 60).toLowerCase().replace(/\s+/g, ''));
  const brk = clean(breaking); // the FULL exclude set (lead + breaking rows) — never sliced
  const brkKeys = new Set(brk.map(titleKey));
  const isBreaking = a => brkKeys.has(titleKey(a)) || brk.some(b => sameStory(a, b));
  // Pool = unique cross-category stories, MINUS anything that is already a breaking row (so the
  // breaking strip and the list never show the same story), keeping the first occurrence. GENERAL is
  // concatenated FIRST so that a story carried by both the general feed and a category feed is kept
  // under its general category — otherwise a cross-posted headline could be filed as e.g. "tech" and
  // dropped from the general-first list.
  const byKey = new Map();
  for (const a of clean(general).concat(clean(allCats))) {
    const k = titleKey(a);
    if (k && !byKey.has(k) && !isBreaking(a)) byKey.set(k, a);
  }
  const arts = [...byKey.values()];
  // POOL RULE (Z2): GENERAL FIRST, then at most ONE non-general story — and only when it is
  // well-covered (>= minOutlets outlets) or breaking. rankClusters ranks each pool by heat (cluster
  // size then recency) and caps <=2 per publisher, so general headlines are never buried under a
  // recent niche non-general item (the old bug: a global rank mixed them and the <=1 cap then
  // starved the list).
  const eligibleNonGeneral = a => ((a._clusterSize || 1) >= minOutlets) || isBreaking(a);
  const generalRanked = rankClusters(arts.filter(a => (a.cat || 'general') === 'general'), { max: 2 });
  const nonGeneralRanked = rankClusters(arts.filter(a => (a.cat || 'general') !== 'general' && eligibleNonGeneral(a)), { max: 2 });
  const out = generalRanked.slice(0, max);
  // Include the single best eligible non-general story: append it if there is room, otherwise it
  // takes the last slot — so the list is general-dominated with exactly <=1 cross-category row.
  if (nonGeneralRanked[0]) { if (out.length < max) out.push(nonGeneralRanked[0]); else out[max - 1] = nonGeneralRanked[0]; }
  return out.slice(0, max);
}
