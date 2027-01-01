// ─── CLUSTERING / DEDUP ENGINE ────────────────────────────────────────────────
// Pure functions. No UI, no framework, no app state. Groups articles that cover
// the same story (title bigram Jaccard within a time window), scores them by
// "heat" (coverage breadth + freshness), and extracts trending topic labels.
//
// Public interface:
//   clusterStories(articles)              -> articles[] annotated with _clusterSize + _clusterSources
//   heatScore(article)                    -> number (clusterSize*12 + recency 0..48)
//   rankClusters(items, {max?,limit?})    -> items sorted by heat, capped ≤max per publisher
//   capByPublisher(items, max?)           -> items with ≤max per publisher (order preserved)
//   hotClusterTopics(items, n?)           -> topic labels ranked by entity frequency×heat
//   decodeEntities(str)                   -> HTML-entity-decoded string
//   TREND_STOP                            -> Set<string> shared stopwords
//
// Input article shape (only these fields are read): { title, source, pubDate }.
// clusterStories preserves every other field via spread.

import { outletFamily, familySet } from '../ranking/family.js';
// AV.2 J1a: one raw source name per outlet family (first seen), aggregators dropped.
const byFamily = srcs => { const seen = new Set(), out = []; for (const x of srcs || []) { const f = outletFamily(x); if (!f || seen.has(f)) continue; seen.add(f); out.push(x); } return out; };
import { tierRankOf } from '../../../lib/provenance.js';
import { strongEntityMatch, phraseOf, samePhraseEvent, linkText, markPhrases, linkNames, topicTokens, isSourceMaterial, eventClass, sameEventWords, sharesFullName } from './entity.js';
import { contentClass } from '../opinion/index.js'; // R14 (b) // ADD-7.1: entity+event clustering (Buffett ×5 → ×1)
import { clusterBreadth } from '../importance/index.js'; // R15: one breadth function
import { isEvergreen } from '../evergreen/index.js'; // R41
import { memo1 } from './memo.js'; // R68
import { isRoundup, reacts, background, offStrike } from '../importance/roundup.js'; // R139
import { tariffKey, tariffApart } from '../top-stories/event.js'; // R164
import { drain, phase } from '../perf/sliced.js';

// X5.5b — event-noun lexicon + casualty extraction for the hard-news SECOND-PASS merge. Concrete
// disaster/violence nouns only (no "fire"/"strike" — too polysemous), and the pass is gated to
// hard-news cats. placeTokens folds trailing -s/-n so "Serbia"/"Serbian" match; casualtyNums reads
// counts in either order ("kills 11" / "1,600 injured").
const EVENT_NOUN = /\b(explosions?|blasts?|crash(?:es)?|shootings?|attacks?|earthquakes?|collapses?|wildfires?|derailments?)\b/i;
const SOFT_CLUSTER_CAT = new Set(['sports', 'popculture', 'comedy', 'entertainment', 'lifestyle', 'music']);
const CASUALTY_RE = /([\d][\d,]*)\s+(?:dead|killed|injured|wounded|missing)|(?:kill\w*|injur\w+|wound\w*)\s+(?:(?:more than|over|at least|about|nearly)\s+)?([\d][\d,]*)/gi;
const placeTokens = memo1((title) => { const o = new Set(); for (const t of linkNames(title)) o.add(t.length > 4 ? t.replace(/[sn]$/, '') : t); return o; });
function sharesToken(a, b) { for (const x of a) if (x.length > 2 && b.has(x)) return true; return false; }
function casualtyNums(title) { const o = new Set(); let m; CASUALTY_RE.lastIndex = 0; while ((m = CASUALTY_RE.exec(title || ''))) o.add((m[1] || m[2]).replace(/,/g, '')); return o; }

export const TREND_STOP = new Set([
  'the','and','for','that','with','this','from','have','will','are','was','were',
  'been','about','into','than','they','their','what','when','where','which','who',
  'said','says','after','before','would','could','should','there','these','those',
  'report','update','first','last','more','also','just','news','new','amid',
]);

// Heat = coverage breadth (how many sources) × 12 + recency points (0–48, one per
// hour under 48h old). Stories with no/invalid date are treated as stale.
export function heatScore(a) {
  const ageH = a.pubDate ? (Date.now() - new Date(a.pubDate)) / 3600000 : 999;
  return (a._clusterSize || 1) * 12 + Math.max(0, 48 - ageH);
}

// Tier trust ranking — higher wins. Used so a cluster's representative (which carries
// the "_clusterSize / N sources" credibility signal) is always the HIGHEST-tier member,
// never merely the first one seen. Prevents an inferred item from inheriting a
// multi-source credibility badge from higher-tier coverage it was clustered with.
// The rank table is the shared one in /lib/provenance.js (single source of truth); an
// untagged article keeps its historical default of 2 ('reported').
function tierRank(a) { return tierRankOf(a && (a._tier || a.tier), 2); }

// Groups articles covering the same story. Bigram Jaccard on titles (>=0.28)
// within a 6-hour window. Returns one representative per cluster — the highest-tier
// member (ties keep the first seen, which is also the most recent when input is sorted
// newest-first) — annotated with _clusterSize and up to 5 _clusterSources.
// Title → set of word bigrams (words >2 chars, punctuation stripped). Module-level so
// the same similarity primitive powers clusterStories AND the cross-list sameStory test.
const LOOSE = /zq_.*zq|^(?:before|after|ahead|for|the|over|during|and|this|with|from|near|amid)_.*zq|zq_(?:before|after|ahead|for|the|over|during|and|with|from|amid|says?)$/;
const bigrams = memo1((str) => {
  const words = markPhrases(str).toLowerCase().replace(/[^a-z0-9 ]/g, '').split(/\s+/).filter(w => w.length > 2);
  const bg = new Set();
  for (let i = 0; i < words.length - 1; i++) { const w = words[i] + '_' + words[i + 1]; bg.add(LOOSE.test(w) ? w + str : w.replace('zq', '')); } // "holiday hiring" says something, "Christmas Eve" and "before Christmas" do not: they count toward the length and match nothing
  return bg;
});
function jaccard(a, b) {
  if (!a.size || !b.size) return 0;
  if (a.size > b.size) { const t = a; a = b; b = t; }
  let inter = 0;
  for (const k of a) if (b.has(k)) inter++;
  return inter / (a.size + b.size - inter);
}

const oneDay = (a, b) => !(Math.abs(a - b) > 864e5), at = a => new Date(a.pubDate).getTime();
const common = (a, b) => { if (a.size > b.size) { const t = a; a = b; b = t; } let c = 0; for (const x of a) if (b.has(x)) c++; return c; };
const noteSplit = (t, into) => { const W = typeof window !== 'undefined' && window.__dbg; if (!W) return; const l = W.clusterSplits = W.clusterSplits || []; if (l.length < 20 && !l.some(x => x.bridge === t)) l.push({ bridge: t, into }); };
// R68: the work is a generator so a big pool can be clustered in slices (`yield` = a safe pause point).
export function clusterStories(articles) { return drain(clusterStoriesGen(articles)); }
export function* clusterStoriesGen(articles) {
  phase('title-analysis'); const sixHoursMs = 6 * 60 * 60 * 1000;
  const n = articles.length, result = [];
  const clustered = new Uint8Array(n);
  // AV.2 J1b / R76: everything a pair check reads is computed ONCE per article, and every loop below pauses on
  // the work it did (not on how many stories it passed), so no step is long on a slow iPad.
  const BG = new Array(n), ENT = new Array(n), EV = new Array(n), TS = new Array(n), LANE = new Array(n), CROSS = new Array(n), SIDE = new Array(n), PH = new Array(n), TK = new Array(n);
  // Candidate index: a pair can only match if it shares a title bigram (jaccard ≥0.28 needs ≥1), two named
  // entities, or its event class + a content word — so only those pairs are looked at. Same clusters as a full
  // scan. Posting lists count the shared bigrams / names per candidate, so a pair costs an addition, not a set walk.
  const PB = new Map(), PE = new Map(), PV = new Map();
  const post = (m, k, i) => { const l = m.get(k); if (l) l.push(i); else m.set(k, [i]); };
  for (let i = 0; i < n; i++) {
    if (i % 4 === 1) yield; // R113: each title costs more now, and the first one also readies every pattern: short steps
    const x = articles[i], t = x && x.title;
    BG[i] = bigrams(t); ENT[i] = linkNames(t); EV[i] = t ? eventClass(t) : '';
    TS[i] = new Date(x && x.pubDate).getTime(); LANE[i] = laneGroup(x && x.cat);
    CROSS[i] = isCrossLaneSource(x && x.source, t) ? 1 : 0; // R16
    // R14 (b): transcripts / Sunday-show pages / opinion are a separate kind — never in a news cluster.
    SIDE[i] = isRoundup(x) ? i + 2 : (x && (isSourceMaterial(t) || contentClass(x) === 'opinion')) ? 1 : 0; // R139: a roundup is a side of its own, so it matches nothing
    for (const g of BG[i]) post(PB, g, i);
    for (const e of ENT[i]) post(PE, e, i);
    if (EV[i]) post(PV, EV[i], i); PH[i] = phraseOf(t); if (PH[i]) post(PV, PH[i], i); TK[i] = tariffKey(t); if (TK[i]) post(PV, TK[i], i);
  }
  phase('pair-comparison'); const nB = new Uint16Array(n), nE = new Uint16Array(n), seen = new Uint8Array(n);
  let work = 0;
  // Do stories i and j match? `sb` / `se` = the title bigrams / names they share.
  const match = (i, j, sb, se) => {
    if (TK[i] && TK[i] === TK[j]) return oneDay(TS[i], TS[j]) && SIDE[i] === SIDE[j] && LANE[i] === LANE[j]; // R164
    if (Math.abs(TS[i] - TS[j]) > sixHoursMs) return false;
    if (SIDE[i] !== SIDE[j] || tariffApart(articles[i].title, articles[j].title)) return false; // R14 (b), R164
    // ADD-7.1: bigram similarity OR a strong entity+event match (collapses differently-worded
    // headlines of the same event that bigram clustering missed).
    // R1: across lane groups (sports / soft culture / hard news) only a strong TITLE match merges — the
    // entity/event rule let "Senate passes college sports bill" join a Senate defense-bill story.
    const sameLane = LANE[i] === LANE[j];
    // R16: across lanes there is NO join at all unless one side is a wire/hub source flagged cross-lane
    // (AP / Reuters / an aggregator) — five Home clusters still mixed lanes on a ≥0.28 bigram match.
    if (!sameLane && !CROSS[i] && !CROSS[j]) return false;
    if (sb > 0 && sb / (BG[i].size + BG[j].size - sb) >= 0.28) return true;
    if (!sameLane) return false;
    if (PH[i] && PH[i] === PH[j]) { work += 4; if (samePhraseEvent(articles[i].title, articles[j].title)) return true; } // R113
    // below = strongEntityMatch(a, b), on the counts above
    if (se >= 2 && se - offStrike(articles[i].title, articles[j].title) >= 2 && (!(ENT[i].size - se >= 2 && ENT[j].size - se >= 2) || sharesFullName(articles[i].title, articles[j].title))) return true;
    if (EV[i] && EV[i] === EV[j]) { work += 4; return sameEventWords(articles[i].title, articles[j].title); }
    return false;
  };
  const pair = (i, j) => { if (Math.abs(TS[i] - TS[j]) > sixHoursMs && !TK[i] || SIDE[i] !== SIDE[j]) { work++; return false; } work += 60; return match(i, j, common(BG[i], BG[j]), common(ENT[i], ENT[j])); };
  // R96: a headline that names TWO events must not pull both into one cluster. Story i is a bridge when the stories
  // that match it hold two groups — one has the name x and not y, the other y and not x — with no match between them,
  // and each group is an event of its own (≥2 stories). It stays with the
  // group it matches best; the other group's stories are let go and cluster on their own.
  const real = function* (g, x, y) {
    if (g.length > 1) return true;
    for (const k of PE.get(x)) { if (work > 500) { work = 0; yield; } if (k !== g[0] && !ENT[k].has(y) && pair(g[0], k)) return true; }
    return false;
  };
  const alike = (i, g) => g.reduce((n, j) => n + common(BG[i], BG[j]), 0) / g.length; // which group words it the same way
  const bridge = function* (i, hits) {
    if (hits.length < 3 || ENT[i].size < 2) return null;
    const N = [...ENT[i]];
    for (let p = 0; p < N.length; p++) for (let q = p + 1; q < N.length; q++) {
      const x = N[p], y = N[q], A = [], B = []; work += hits.length * 2;
      if (work > 500) { work = 0; yield; }
      for (const j of hits) { const a = ENT[j].has(x), b = ENT[j].has(y); if (a && !b) A.push(j); else if (b && !a) B.push(j); }
      if (!A.length || !B.length || A.length + B.length < 3) continue;
      let met = false; for (const a of A) { if (B.some(b => pair(a, b))) { met = true; break; } if (work > 500) { work = 0; yield; } }
      if (!met && (yield* real(A, x, y)) && (yield* real(B, y, x))) return alike(i, A) >= alike(i, B) ? [A, B] : [B, A];
    }
    return null;
  };
  const groups = [], splits = [];
  for (let i = 0; i < n; i++) {
    if (clustered[i]) continue;
    if (work > 1500) { work = 0; yield; }
    const cand = [];
    const visit = (l, cnt) => { work += l.length; for (let q = l.length - 1; q >= 0 && l[q] > i; q--) { const j = l[q]; if (clustered[j]) continue; if (!seen[j]) { seen[j] = 1; cand.push(j); } if (cnt) cnt[j]++; } };
    for (const g of BG[i]) visit(PB.get(g), nB);
    for (const e of ENT[i]) visit(PE.get(e), nE);
    if (EV[i]) visit(PV.get(EV[i]), null); if (PH[i]) visit(PV.get(PH[i]), null); if (TK[i]) visit(PV.get(TK[i]), null);
    cand.sort((x, y) => x - y); work += cand.length;
    let hits = [];
    for (const j of cand) {
      const sb = nB[j], se = nE[j]; nB[j] = nE[j] = seen[j] = 0;
      if (match(i, j, sb, se)) hits.push(j);
    }
    let two; while ((two = yield* bridge(i, hits))) { // a headline with three events is asked again
      const [keep, go] = two, stay = [];
      for (const j of hits) { if (keep.includes(j) || keep.some(k => pair(j, k)) || !go.some(k => k === j || pair(j, k))) stay.push(j); if (work > 500) { work = 0; yield; } }
      hits = stay;
      splits.push([i, keep[0], go[0]]);
    }
    clustered[i] = 1; for (const j of hits) clustered[j] = 1;
    work += 60 + hits.length * 30; groups.push([i, ...hits]);
  }
  // … and it never fronts a cluster: true when ≥2 outside stories match i on a name nobody else in g has, and share
  // nothing with the rest of g (a word pair, or a name other than the president's) — so they are another event.
  const apart = (k, i, g) => { work += g.length * 20; return !g.some(j => j !== i && (common(BG[k], BG[j]) || [...ENT[k]].some(e => e !== 'trump' && ENT[j].has(e)))); };
  const foreign = function* (i, g) {
    for (const y of ENT[i]) {
      if (g.some(j => j !== i && ENT[j].has(y))) continue;
      const l = PE.get(y); let c = 0; work += l.length + g.length; if (l.length < 3) continue;
      for (const k of l) { if (work > 500) { work = 0; yield; } if (k !== i && !g.includes(k) && pair(i, k) && apart(k, i, g) && ++c > 1) return true; }
    }
    return false;
  };
  for (const g of groups) {
    if (work > 500) { work = 0; yield; }
    work += 20 + g.length * 10; const cluster = g.map(j => articles[j]), clusterSources = new Set(cluster.map(m => m.source)), a = cluster[0];
    // Representative = highest-tier member (provenance guard). Tie → first seen (a),
    // preserving recency ordering. The credibility signal (_clusterSize) then attaches
    // to the most trustworthy headline in the cluster, not whichever arrived first.
    let rep = a, repRank = tierRank(a);
    for (const m of cluster) { const rk = tierRank(m); if (rk > repRank) { rep = m; repRank = rk; } }
    // AV.2 J1c: a transcript / full-interview page never fronts a cluster when a real headline exists.
    if (/\btranscript\b|\bfull interview\b/i.test(rep.title || '')) { const alt = cluster.find(m => !/\btranscript\b|\bfull interview\b/i.test(m.title || '')); if (alt) rep = alt; }
    // R41: a retrospective / archive / look-back piece never fronts a cluster that has a news member
    if (isEvergreen(rep.title)) { const alt = cluster.find(m => !isEvergreen(m.title)); if (alt) rep = alt; }
    if (reacts(rep.title) || background(rep.title)) rep = cluster.find(m => !reacts(m.title) && !background(m.title) && !isEvergreen(m.title)) || rep; // R139: what happened, before what people said about it
    if (g.length > 2 && (yield* foreign(g[cluster.indexOf(rep)], g))) for (let k = 0; k < g.length; k++) if (!(yield* foreign(g[k], g))) { rep = cluster[k]; break; } // R96
    result.push({
      ...rep,
      // AV.2 J1a: "N sources" = distinct OUTLET FAMILIES (ESPN NFL + ESPN NBA = 1; aggregators 0).
      _clusterSize: Math.max(1, clusterBreadth(cluster, { category: rep.cat, repTitle: rep.title }).n),
      _clusterSources: byFamily(clusterSources).slice(0, 5),
      _clusterMembers: cluster, // every article in the cluster — powers Full Coverage
    });
  }
  yield; for (const [i, ...two] of splits) noteSplit(articles[i].title, two.map(j => result[groups.findIndex(g => g.includes(j))].title));
  phase('clustering'); return yield* mergeEventClusters(result);
}

// X5.5b — SECOND PASS for hard news: the first pass (bigram / strongEntityMatch) under-clusters a
// fast-breaking disaster whose outlets word the headline very differently (the 4 Serbia-blast titles
// became 4 one-outlet clusters). Within 3h, merge two hard-news clusters when they share a place /
// proper-noun token AND both name an event noun (explosion, blast, crash, …) — OR they cite the same
// casualty number. Gated to hard-news categories so a "Wake Forest fires its coach" never merges.
// Union–find keeps it transitive (t1↔t3 via place+event, t1↔t2 via casualty → one cluster of 4).
function* mergeEventClusters(reps) {
  const H3 = 3 * 3600e3;
  const n = reps.length;
  if (n < 2) return reps;
  // R76: a pair needs an event noun on BOTH sides or a shared casualty count, so only those headlines are paired.
  const special = [], places = [], evt = [], cas = [], ts = [];
  for (let i = 0; i < n; i++) {
    if (i % 60 === 59) yield;
    const r = reps[i]; if (SOFT_CLUSTER_CAT.has(String(r.cat || '').toLowerCase()) || isRoundup(r)) continue;
    const e = EVENT_NOUN.test(r.title || ''), c = casualtyNums(r.title); if (!e && !c.size) continue;
    special.push(i); evt[i] = e; cas[i] = [...c]; places[i] = placeTokens(r.title); ts[i] = new Date(r.pubDate).getTime();
  }
  const parent = reps.map((_, i) => i);
  const find = x => { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; };
  const union = (a, b) => { const ra = find(a), rb = find(b); if (ra !== rb) parent[rb] = ra; };
  for (let x = 0; x < special.length; x++) {
    const i = special[x]; if (x % 4 === 3) yield;
    for (let y = x + 1; y < special.length; y++) {
      const j = special[y];
      if (Number.isFinite(ts[i]) && Number.isFinite(ts[j]) && Math.abs(ts[i] - ts[j]) > H3) continue;
      if ((evt[i] && evt[j] && sharesToken(places[i], places[j])) || cas[i].some(c => cas[j].includes(c))) union(i, j);
    }
  }
  // Rebuild: one representative per union group (highest tier), members/sources merged.
  const groups = new Map();
  for (let i = 0; i < n; i++) { const r = find(i); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(i); }
  const out = [];
  for (const idxs of groups.values()) {
    if (idxs.length === 1) { out.push(reps[idxs[0]]); continue; }
    yield; const members = []; const sources = new Set();
    let rep = reps[idxs[0]], repRank = tierRank(reps[idxs[0]]);
    for (const i of idxs) {
      const r = reps[i];
      for (const m of (r._clusterMembers || [r])) members.push(m);
      for (const s of (r._clusterSources || [r.source])) sources.add(s);
      const rk = tierRank(r); if (rk > repRank) { rep = r; repRank = rk; }
    }
    out.push({ ...rep, _clusterSize: Math.max(1, clusterBreadth(members, { category: rep.cat, repTitle: rep.title }).n), _clusterSources: byFamily(sources).slice(0, 5), _clusterMembers: members });
  }
  return out;
}

// Decode HTML entities (numeric + named) so titles/topics never render raw
// &#8217; / &quot; / &#8230; etc. Safe on already-decoded strings.
function decodeEntitiesOnce(str) {
  if (str.indexOf('&') < 0) return str; // R68: nothing to decode
  return str
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => { try { return String.fromCodePoint(parseInt(h, 16)); } catch { return _; } })
    .replace(/&#(\d+);/g, (_, d) => { try { return String.fromCodePoint(parseInt(d, 10)); } catch { return _; } })
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&lsquo;/g, '‘').replace(/&rsquo;/g, '’')
    .replace(/&ldquo;/g, '“').replace(/&rdquo;/g, '”')
    .replace(/&hellip;/g, '…').replace(/&mdash;/g, '—').replace(/&ndash;/g, '–')
    .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&'); // amp last within a pass
}
// Iterate so DOUBLE-encoded entities (`&amp;#8217;`) decode fully instead of
// stalling at `&#8217;`. Safe on already-decoded strings (loop exits when stable).
export function decodeEntities(str = '') {
  if (!str) return str;
  let out = String(str), prev;
  for (let i = 0; i < 3 && out !== prev; i++) { prev = out; out = decodeEntitiesOnce(out); }
  return out;
}

// Cap how many items any single publisher contributes to a ranked list (prevents a
// single-source flood, e.g. 7 of 8 from one outlet). Preserves input order.
export function capByPublisher(items, max = 2) {
  const counts = new Map(), out = [];
  for (const a of items || []) {
    const p = (a.source || '').toLowerCase();
    const c = counts.get(p) || 0;
    if (c >= max) continue;
    counts.set(p, c + 1);
    out.push(a);
  }
  return out;
}

// Cluster identity for a headline: decode entities, strip punctuation, keep the first
// 10 words. Two headlines that normalize to the same key are the same story even when
// title-bigram clustering missed them (e.g. one source encoded its entities, another
// didn't). This is the de-facto cluster id used to dedupe any ranked list — within one
// list (rankClusters) AND across lists (e.g. State of Play's Breaking rows vs its
// numbered rows, so a breaking story never repeats below — I0.7).
export const clusterKey = memo1((title) =>
  decodeEntities(title || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(' ').slice(0, 10).join(' '));

// Are two articles the same story (same cluster)? True when they are the same link, a
// member of each other's cluster (_clusterMembers), share a clusterKey, or their titles
// pass the same bigram-Jaccard threshold clusterStories uses (>=0.28). This is the
// cross-list cluster-identity test — e.g. to stop a Breaking story repeating in State of
// Play's numbered rows even when the two headlines are only near-identical (I0.7).
export function sameStory(a, b) {
  if (!a || !b) return false;
  if (a.link && b.link && a.link === b.link) return true;
  const inMembers = (x, y) => Array.isArray(x._clusterMembers) && x._clusterMembers.some(m => m && m.link && m.link === y.link);
  if (inMembers(a, b) || inMembers(b, a)) return true;
  const ka = clusterKey(a.title), kb = clusterKey(b.title);
  if (ka && ka === kb) return true;
  if (isRoundup(a) || isRoundup(b) || tariffApart(a.title, b.title)) return false; // R139: it stays in Latest, and hides nothing there
  { const k = tariffKey(a.title); if (k && k === tariffKey(b.title)) return oneDay(at(a), at(b)); } // R164
  if (jaccard(bigrams(a.title), bigrams(b.title)) >= 0.28) return true;
  return samePhraseEvent(a.title, b.title) || strongEntityMatch(a, b); // ADD-7.1: entity+event match for differently-worded same-event titles
}

// X2a: collapse near-duplicate stories in a rendered category feed — an item is dropped when it is sameStory with a
// story already KEPT (feed order; the first occurrence stays). R76 (moved from App.jsx): kept stories are indexed by
// link, bigram, name and event class, so a row is compared with the few that can match, not with every kept one.
export function onePerCluster(items) { return drain(onePerClusterGen(items)); }
export function* onePerClusterGen(items) {
  let _n = 0;
  const kept = [], keys = new Set(), links = new Set(), memberLinks = new Set(), PB = new Map(), PE = new Map(), PV = new Map();
  const nB = [], nE = [], TS = [];
  const post = (m, k, v) => { const l = m.get(k); if (l) l.push(v); else m.set(k, [v]); };
  for (const a of items || []) {
    if (++_n % 15 === 0) yield;
    if (!a || !a.title) continue;
    const ck = clusterKey(a.title); if (ck && keys.has(ck)) continue;
    const mem = Array.isArray(a._clusterMembers) ? a._clusterMembers : [];
    if (a.link && (links.has(a.link) || memberLinks.has(a.link))) continue;
    if (mem.some(m => m && m.link && links.has(m.link))) continue;
    if (isRoundup(a)) { nB[kept.length] = nE[kept.length] = 0; kept.push(a); if (ck) keys.add(ck); if (a.link) links.add(a.link); continue; } // R139
    const bg = bigrams(a.title), en = linkNames(a.title), ev = eventClass(a.title), t = new Date(a.pubDate).getTime();
    const near = v => !(Number.isFinite(t) && Number.isFinite(TS[v]) && Math.abs(t - TS[v]) > 12 * 3600e3); // strongEntityMatch's window
    const seen = []; let dup = false;
    for (const g of bg) for (const v of PB.get(g) || []) { if (!nB[v] && !nE[v]) seen.push(v); nB[v]++; }
    for (const e of en) for (const v of PE.get(e) || []) { if (!nB[v] && !nE[v]) seen.push(v); nE[v]++; }
    for (const v of seen) {
      const sb = nB[v], se = nE[v]; nB[v] = nE[v] = 0; const k = kept[v]; if (dup || tariffApart(k.title, a.title)) continue;
      if (sb && sb / (bg.size + bigrams(k.title).size - sb) >= 0.28) dup = true;
      else if (se >= 2 && near(v) && se - offStrike(k.title, a.title) >= 2) dup = !(en.size - se >= 2 && linkNames(k.title).size - se >= 2) || sharesFullName(k.title, a.title);
    }
    const ph = phraseOf(a.title); if (!dup && ph) dup = (PV.get(ph) || []).some(v => samePhraseEvent(kept[v].title, a.title));
    if (!dup && ev) dup = (PV.get(ev) || []).some(v => near(v) && sameEventWords(kept[v].title, a.title));
    const tk = tariffKey(a.title); if (!dup && tk) dup = (PV.get(tk) || []).some(v => oneDay(TS[v], t));
    if (dup) continue;
    const v = kept.push(a) - 1; nB[v] = nE[v] = 0; TS[v] = t;
    if (ck) keys.add(ck); if (a.link) links.add(a.link); for (const m of mem) if (m && m.link) memberLinks.add(m.link);
    for (const g of bg) post(PB, g, v); for (const e of en) post(PE, e, v); if (ev) post(PV, ev, v); if (ph) post(PV, ph, v); if (tk) post(PV, tk, v);
  }
  return kept;
}

// T1: stronger near-duplicate test for the HOME cross-module claim (one story per screen
// across Breaking / Top Stories / Top now / Also moving / Latest / Developing). sameStory
// already collapses same-event headlines, but it is only applied to State of Play today;
// the other Home modules dedupe by title-key (storyKey = first 60 chars), so a near-
// identical headline with different wording ("Luigi Mangione: case can proceed" vs
// "Luigi Mangione trial will proceed") has two keys and shows twice. This adds the explicit
// rule the Home claim uses: same story when ≥2 shared proper nouns OR ≥3 shared distinctive
// tokens, within a 6h window. sameStory() is kept as the first path (its 12h entity+event
// match still wins), so this only ADDS coverage — it never un-merges an existing match.
// R76: every route to `sameStoryStrong` needs a shared link, a shared word pair, or shared names / words. No false "no".
export function mayBeSame(a, b) {
  if ((a.link && a.link === b.link) || (b.link && memberLinks(a).has(b.link)) || (a.link && memberLinks(b).has(a.link))) return true;
  return sharesAny(allTokens(a.title), allTokens(b.title)) || sharesAny(bigrams(a.title), bigrams(b.title)) || clusterKey(a.title) === clusterKey(b.title);
}
const _ml = new WeakMap(), NO_LINKS = new Set();
function memberLinks(x) { const m = x._clusterMembers; if (!Array.isArray(m)) return NO_LINKS; let s = _ml.get(m); if (!s) _ml.set(m, s = new Set(m.map(y => y && y.link).filter(Boolean))); return s; }
function sharesAny(a, b) { if (a.size > b.size) { const t = a; a = b; b = t; } for (const x of a) if (b.has(x)) return true; return false; }
const allTokens = memo1(t => new Set([...linkNames(t), ...topicTokens(linkText(t))])); // R76
export function sameStoryStrong(a, b, { hours = 6 } = {}) {
  if (sameStory(a, b)) return true;
  if (!a || !b || !a.title || !b.title || isRoundup(a) || isRoundup(b) || tariffApart(a.title, b.title)) return false;
  const ta = new Date(a.pubDate).getTime(), tb = new Date(b.pubDate).getTime();
  if (Number.isFinite(ta) && Number.isFinite(tb) && Math.abs(ta - tb) > hours * 3600e3) return false;
  const shared = (x, y) => { let n = 0; for (const t of x) if (y.has(t)) n++; return n; };
  const ea = linkNames(a.title), eb = linkNames(b.title);
  if (shared(ea, eb) >= 2) return true;                               // same proper nouns
  // ≥3 distinctive tokens, AND they are a strong majority (≥60%) of the shorter headline's
  // distinctive tokens — so only a genuinely near-identical reword merges, not two stories that
  // merely share a few common words (which would wrongly suppress unrelated/alt items).
  const sa = allTokens(a.title), sb = allTokens(b.title);
  const sh = shared(sa, sb);
  if (sh >= 3 && sh >= 0.6 * Math.min(sa.size, sb.size)) return true; // ≥3 distinctive tokens + high overlap
  return false;
}

// Rank clusters by heat, then apply the per-publisher cap. This is the correct
// primitive for any "ranked list" (Trending, State of Play, Top Stories).
export function rankClusters(items, { max = 2, limit } = {}) {
  const ranked = [...(items || [])].sort((a, b) => heatScore(b) - heatScore(a));
  // Drop near-identical headlines that title-bigram clustering missed (the
  // duplicate-in-State-of-Play bug), keyed by the shared clusterKey normalization.
  const seen = new Set(), deduped = [];
  for (const a of ranked) {
    const key = clusterKey(a.title);
    if (key && seen.has(key)) continue;
    if (key) seen.add(key);
    deduped.push(a);
  }
  const capped = capByPublisher(deduped, max);
  return limit ? capped.slice(0, limit) : capped;
}

// Pull candidate entities from a headline: multi-word Capitalized proper-noun
// phrases (e.g. "Graham Platner", "Jim Cramer") plus long salient words. Used only
// for trending — never derived from word POSITION.
function extractEntities(title) {
  const clean = decodeEntities(title || '');
  const out = [];
  const phraseRe = /([A-Z][a-zA-Z0-9.&]+(?:\s+(?:of|the|and|for|&)\s+|\s+)?(?:[A-Z][a-zA-Z0-9.&]+)?(?:\s+[A-Z][a-zA-Z0-9.&]+)*)/g;
  let m;
  while ((m = phraseRe.exec(clean))) {
    const phrase = m[1].trim().replace(/\s+/g, ' ');
    const words = phrase.split(' ').filter(Boolean);
    if (words.length >= 2) out.push(phrase);
    else if (phrase.length > 3 && !TREND_STOP.has(phrase.toLowerCase())) out.push(phrase);
  }
  for (const w of clean.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/)) {
    if (w.length > 6 && !TREND_STOP.has(w)) out.push(w);
  }
  return [...new Set(out)];
}

// Trending topics ranked by REAL cluster heat: entity/topic frequency across the
// clusters, weighted by each cluster's source-count + recency. Case-normalized and
// overlap-merged ("houston"+"houston texans" -> one; "platner"+"graham platner" -> one).
export function hotClusterTopics(items, n = 5) {
  const stats = new Map(); // lowercaseKey -> { label, weight, count }
  for (const a of items || []) {
    const w = heatScore(a); // source breadth + recency already baked in
    for (const ent of extractEntities(a.title)) {
      const key = ent.toLowerCase();
      const cur = stats.get(key) || { label: ent, weight: 0, count: 0 };
      if (ent.length > cur.label.length) cur.label = ent; // keep most specific surface form
      cur.weight += w; cur.count += 1;
      stats.set(key, cur);
    }
  }
  // Merge overlapping entities: fold a shorter key into a longer one that contains
  // it as a whole word (case-insensitive).
  const keys = [...stats.keys()].sort((a, b) => b.length - a.length);
  for (const k of keys) {
    if (!stats.has(k)) continue;
    for (const k2 of keys) {
      if (k2 === k || !stats.has(k2) || k2.length >= k.length) continue;
      const re = new RegExp(`\\b${k2.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`);
      if (re.test(k)) {
        const a = stats.get(k), b = stats.get(k2);
        a.weight += b.weight; a.count += b.count;
        stats.delete(k2);
      }
    }
  }
  return [...stats.values()]
    .filter(s => s.count >= 2 || s.weight >= 24) // must recur or be genuinely hot
    .sort((a, b) => b.weight - a.weight)
    .slice(0, n)
    .map(s => s.label);
}

// R1: lane group of a category — sports and soft culture never share a story with hard news on a
// weak title match. 'general'/'world' etc. are hard news.
const SOFT_LANE_CAT = /^(popculture|comedy|entertainment|lifestyle|music|culture)$/;
export function laneGroup(cat) { const c = String(cat || '').toLowerCase(); return c === 'sports' ? 'sports' : SOFT_LANE_CAT.test(c) ? 'soft' : 'hard'; }
// R1 report: clusters whose members span more than one lane group (must be 0).
// R16: a wire/hub source FLAGGED cross-lane — it carries every lane, so it may sit in a cluster of
// another lane. AP / Reuters (by outlet family) and aggregators only; nothing inferred from names.
const CROSS_LANE_FAMILIES = new Set(['AP', 'Reuters']);
export function isCrossLaneSource(source, title) {
  const s = String(source || '').trim(); if (!s) return false;
  if (/^(google news|news\.google)\b/i.test(s)) return true;
  return CROSS_LANE_FAMILIES.has(outletFamily(s, title));
}
export { laneMixDetail, laneMixCount } from './lane-mix.js'; // R143: only the debug report reads it
