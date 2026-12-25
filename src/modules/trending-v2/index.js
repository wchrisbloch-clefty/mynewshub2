import { drain } from '../perf/sliced.js'; // R76
import { isGenericTerm } from '../threads/topics.js'; // R66
import { laneVerdict, isSportsContent } from '../lanes/index.js';
import { isAiModelTitle } from '../lanes/ai-model.js'; // R42
import { keepLite, keepTrend } from '../../../lib/trend-denylist.js';
// AJ2: Trending v2 orchestrator. buildTrends() is PURE (combines signal term-lists + feed clusters →
// ranked, lane-split trends with a why-line each). The hook just fetches signals after first paint and
// calls it. Thin re-exports; the heavy bits are the lazy engine/signals.
import { trendMatchesCluster, scoreTrend, whyLine, assignLane, velocityFor, inFocus, matchesInterests, focusTermOf } from './engine.js';
export * from './engine.js';
export { GEOS } from './signals.js';

/**
 * Assemble trends from signal term-lists + current feed clusters. PURE.
 * input: {
 *   signals: { gtrends:[{term,geo?}], wikipedia:[{term,spike?}], hn:[{term}], gdelt:[{term}] },
 *   region: 'US'|'World', clusters:[{key,title,outlets}], interests:[], ring:[], now, caps:{beyond}
 * }
 * returns { in:[trend], beyond:[trend] } where trend = { term, tier, label, why, lane, matchedKey,
 *   matchedTitle, velocity, signals }.
 */
export const buildTrends = o => drain(buildTrendsGen(o));
export function* buildTrendsGen({ signals = {}, clusters = [], interests = [], ring = [], now = Date.now(), caps = {} } = {}) {
  // term → { signals:Set, detail:{} }
  const terms = new Map();
  const add = (term, sig, detailPatch) => {
    if (!term) return;
    // AV.2 J2 (B4): a term never carries a publisher suffix ("… redo - WTOP News"), and near-identical
    // terms are ONE trend ("The Game Awards 2026" = "The Game Awards").
    const k0 = stripSourceSuffix(String(term).trim());
    if (!k0) return;
    const nk = termKey(k0);
    const cur = terms.get(nk) || { term: k0, signals: new Set(), detail: {} };
    cur.signals.add(sig);
    Object.assign(cur.detail, detailPatch || {});
    terms.set(nk, cur);
  };
  for (const g of signals.gtrends || []) add(g.term, 'gtrends', { gtrends: g.geo || 'US' });
  // AN2: carry Wikipedia views + spike so a wiki-ONLY term can be corroboration-gated and ranked
  // (not just dumped alphabetically). Drop list/disambiguation/non-article titles.
  for (const w of signals.wikipedia || []) {
    if (isWikiNoise(w.term)) continue;
    add(w.term, 'wikipedia', { wikipedia: (w.spike && w.spike > 1) ? `+${Math.round((w.spike - 1) * 100)}%` : 'top', wikiViews: w.views || 0, wikiSpike: w.spike || 0 });
  }
  for (const h of signals.hn || []) add(h.term, 'hn', { hn: true });
  for (const d of signals.gdelt || []) add(d.term, 'gdelt', { gdelt: true });

  const EXT = new Set(['gtrends', 'wikipedia', 'hn', 'gdelt']);
  const out = [];
  for (const t of terms.values()) { yield;
    if (isFilingNoise(t.term)) continue; // X5.5g: SEC/EDGAR filing notices are never trends
    // match to a feed cluster (best = most entity overlap, here first match is fine for ranking)
    let matched = null;
    // AV.2 J2 (B4): a Wikipedia entertainment page ("American Pie (song)") is Pop Culture — it may only
    // match a Pop Culture (or uncategorised) cluster, and it never wears another lane's label.
    const ent = ENT_KIND_RE.test(t.term);
    const bare = t.term.replace(/\s*\([^)]*\)\s*$/, '');
    const place = bare.replace(/,\s*[A-Z][\w. ]+$/, ''); // R121: "Carmel-by-the-Sea, California" is about the town, not the state
    for (const c of clusters) { if ((!ent || !c.cat || c.cat === 'popculture') && trendMatchesCluster(place, c.title)) { matched = c; break; } }
    const nowCount = matched ? (typeof matched.outlets === 'number' ? matched.outlets : (matched.outlets ? matched.outlets.size : 0)) : 0;
    const vel = matched ? velocityFor(ring, matched.key, nowCount, now) : 0;
    const sig = new Set(t.signals);
    if (vel >= 3) { sig.add('velocity'); t.detail.velocity = nowCount; }
    const extCount = [...sig].filter((s) => EXT.has(s)).length;
    // AN2: a WIKIPEDIA-ONLY term (no Google-Trends / HN / GDELT agreement and no ≥2-outlet news
    // cluster) is noise UNLESS it is genuinely spiking — require ratio ≥ 2 (it is already top-25 by
    // views). Everything with real corroboration passes as before.
    const wikiOnly = extCount === 1 && sig.has('wikipedia') && !(matched && nowCount >= 2);
    if (wikiOnly && !((t.detail.wikiSpike || 0) >= 2)) continue;
    const sc = scoreTrend([...sig]);
    if (sc.rank === 0) continue; // nothing credible
    const views = t.detail.wikiViews || 0, spike = t.detail.wikiSpike || 0;
    const trend = {
      term: t.term, tier: sc.tier, label: sc.label, rank: sc.rank,
      why: whyLine(t.detail), signals: [...sig],
      matchedKey: matched ? matched.key : null, matchedTitle: matched ? matched.title : '',
      cat: ent ? 'popculture' : (matched ? (matched.cat || null) : null), // V2.4 lane; J2: entertainment → Pop Culture
      matchedAt: matched ? matched.newestAt || 0 : 0, // R121
      outlets: nowCount, // J2: outlet FAMILIES of the matched cluster (HN / breadth rules)
      velocity: vel, extCount, wikiOnly,
      // AN2 Beyond ranking score: independent-signal count dominates; then log(views)×ratio; then velocity.
      score: extCount * 1000 + (views > 0 ? Math.log10(1 + views) * Math.max(1, spike) : 0) + Math.min(vel, 20),
    };
    trend.lane = assignLane(trend, { interests });
    out.push(trend);
  }
  // In-your-world keeps the credibility sort. Beyond ranks by the AN2 score (NOT alphabetically).
  const inLane = out.filter((t) => t.lane === 'in').sort((a, b) => b.rank - a.rank || b.velocity - a.velocity || b.score - a.score);
  let beyond = out.filter((t) => t.lane === 'beyond').sort((a, b) => b.score - a.score || b.rank - a.rank);
  // AN2: wiki-only discovery items are capped at 2 so Beyond is not a Wikipedia dump.
  let wikiSeen = 0;
  beyond = beyond.filter((t) => !t.wikiOnly || ++wikiSeen <= 2).slice(0, caps.beyond || 6);

  // AP10: SEED "In your world" from CB's OWN feed when external trends under-fill it, so a day with
  // thin global trends still surfaces his lanes (was laneIn:1). Candidates are feed clusters that
  // match his focus/interests with ≥2 corroborating outlets, ranked by outlets, each labeled from the
  // feed itself (never fabricated). These come ONLY from in-focus feed clusters — Beyond items are
  // never pulled in. Target ≥3 when candidates exist.
  // AQ6: WIDEN "In your world". These are CB's OWN lanes (Houston/Louisville/energy/markets + his
  // Follow/Love interests), so a SINGLE outlet is enough — his focus does not need 2-outlet external
  // corroboration (that gate is for "Beyond"/discovery). Each seed carries WHY it qualified.
  const olOf = (c) => (typeof c.outlets === 'number' ? c.outlets : (c.outlets ? c.outlets.size : 0));
  const inFocusClusters = [], interestClusters = [];
  for (const c of clusters || []) { yield; if (!c || !c.title || isFilingNoise(c.title)) continue; if (inFocus(c.title)) inFocusClusters.push(c); else if (matchesInterests(c.title, interests)) interestClusters.push(c); }
  const target = (caps && caps.in) || 3;
  if (inLane.length < target) {
    const have = new Set(inLane.map((t) => String(t.term).toLowerCase()));
    const seeds = [...inFocusClusters, ...interestClusters]
      .filter((c) => olOf(c) >= 1 && !(c.newestAt && now - c.newestAt > 864e5) && !have.has(String(c.title).toLowerCase()))
      .sort((a, b) => olOf(b) - olOf(a))
      .slice(0, target - inLane.length)
      .map((c) => {
        const via = inFocus(c.title) ? 'your lanes' : 'your interests';
        return { term: c.title, tier: 'heating', label: 'In your lanes', rank: 1,
          why: `${olOf(c)} outlet${olOf(c) === 1 ? '' : 's'} · ${via}`, signals: ['velocity'],
          matchedKey: c.key, matchedTitle: c.title, cat: c.cat || null, velocity: 0, extCount: 0, wikiOnly: false,
          score: olOf(c), lane: 'in', seeded: true, qualifiedVia: via };
      });
    inLane.push(...seeds);
  }
  // X5.5g: Home Trending must carry at least one REAL ≥2-outlet news cluster when one exists — a lane
  // of only external/Wikipedia spikes is not trustworthy. If nothing in the lane is backed by a
  // ≥2-outlet cluster, seed the heaviest ≥2-outlet cluster (deduped by term).
  const backedByNews = (t) => t && t.matchedKey && (t.velocity > 0 || (t.detail && t.detail.velocity >= 2) || /\d+\s*outlet/.test(t.why || ''));
  if (!inLane.some(backedByNews)) {
    const have = new Set(inLane.map((t) => String(t.term).toLowerCase()));
    const top2 = (clusters || [])
      .filter((c) => c && c.title && !isFilingNoise(c.title) && olOf(c) >= 2 && !(c.newestAt && now - c.newestAt > 864e5) && !have.has(String(c.title).toLowerCase()))
      .sort((a, b) => olOf(b) - olOf(a))[0];
    if (top2) inLane.unshift({ term: top2.title, tier: 'heating', label: 'Trending', rank: 1,
      why: `${olOf(top2)} outlets`, signals: ['velocity'], matchedKey: top2.key, matchedTitle: top2.title,
      cat: top2.cat || null, velocity: 0, extCount: 0, wikiOnly: false, score: olOf(top2), lane: 'in', seeded: true, newsCluster: true });
  }
  // AQ6: candidate-set sizes so the ?debug report can say WHICH sets were empty when the lane is thin.
  const _candidates = { clusters: (clusters || []).length, inFocus: inFocusClusters.length, interestMatch: interestClusters.length, inLane: inLane.length, beyond: beyond.length };
  return { in: inLane, beyond, _candidates };
}

// X5.5g: SEC/EDGAR filing-notice detector lives in ./filing.js (dependency-free) so the eager
// also-moving selector can reuse it without pulling in the trending engine. Re-exported here.
export { isFilingNoise } from './filing.js';
import { isFilingNoise } from './filing.js';

// AV.2 J2 (B4) helpers.
const ENT_KIND_RE = /\((?:\d{4} )?(?:song|single|album|film|movie|tv series|television series|miniseries|season \d+|band|musician|singer|rapper|actor|actress|novel|video game|play|musical|soundtrack)\)\s*$/i;
export function stripSourceSuffix(term) { return String(term || '').replace(/\s+[-–—|]\s+[A-Z][\w.&' ]{1,40}$/, '').trim(); }
// A Hacker News-only trend shows only on AI & Tech, or when ≥3 outlet families carry its story.
export function hnAllowed(t, laneCat) { return !(t && (t.signals || []).includes('hn') && (t.extCount || 0) <= 1 && laneCat !== 'tech' && (t.outlets || 0) < 3); }
export function termKey(term) { return String(term || '').toLowerCase().replace(/^the\s+/, '').replace(/\s+(?:19|20)\d{2}$/, '').replace(/[^a-z0-9]+/g, ' ').trim(); }

// AN2: Wikipedia list / disambiguation / non-article namespace titles are never real trends.
export function isWikiNoise(term) {
  const t = String(term || '').trim();
  if (!t) return true;
  if (/^(List of|Lists of|Index of|Outline of)\b/i.test(t)) return true;
  if (/\(disambiguation\)\s*$/i.test(t)) return true;
  if (/^(Portal|Category|Template|Help|Draft|File|Wikipedia|Special|Module|Talk):/i.test(t)) return true;
  return false;
}
// R4 (booth live report Dec 20): one verdict for every Trending row. (1) A raw search query ("jaguars vs
// texans match player stats") is not a trend; (2) on General/Home the shared lane rules apply to the
// term + its matched headline, so sports passes only via the sports exceptions (≥8 families / ★ team);
// (3) a Hacker News item needs a real news tie — a matched cluster carried by ≥2 outlet families.
const SEARCH_RE = /\b(vs\.?|versus|match player stats|player stats|live score|live stream|odds|predictions?|lineups?|box score|how to watch|where to watch|what channel|tickets|schedule)\b/i;
export function trendVerdict(t, laneCat) {
  if (!t) return { ok: false, reason: 'empty' };
  if (SEARCH_RE.test(String(t.term || ''))) return { ok: false, reason: 'search-query' };
  if ((t.signals || []).includes('hn') && (t.extCount || 0) <= 1 && !(t.matchedKey && (t.outlets || 0) >= 2)) return { ok: false, reason: 'hn-no-news-tie' };
  if (!laneCat || laneCat === 'general') {
    const v = laneVerdict({ title: `${t.term} ${t.matchedTitle || ''}`, cat: t.cat }, 'general', { families: t.outlets || 0 });
    if (!v.ok) return { ok: false, reason: v.reason };
  }
  return { ok: true };
}

// R10: ONE drop reason for every Trending candidate (null = keep). The section logs each reason to
// trendingRejected[] so a candidate that never renders always says why (hygiene / already-on-page /
// no-trend-context / no-context-line / off-lane:<cat> / wiki-no-news-tie / R4 verdicts).
// R32: lane vocabulary for Trending on a non-Home page (title + matched headline). Sports uses the shared
// sports lexicon (lanes/isSportsContent); others a compact lane-term list. Unknown lanes pass.
const LANE_CONTENT = {
  bloom: /\b(oil|crude|gas|lng|gasoline|diesel|refiner\w*|pipelines?|grid|ercot|utilit\w+|power|nuclear|reactors?|data cent\w+|electric\w*|megawatts?|gigawatts?|petroleum|opec|shale|drilling|wind|solar|hydrogen|microgrids?|energy|emissions|carbon|batter\w+|coal|fuel)\b/i,
  business: /\b(stocks?|markets?|shares|earnings|fed|rates?|banks?|deals?|ipo|mergers?|acquisitions?|economy|inflation|tariffs?|compan\w+|ceo|revenue|profits?|investors?|bonds?|dollar|crypto|bitcoin|wall street|s&p|nasdaq|dow|trade|jobs|layoffs?|retail|sales|billion|million)\b/i,
  tech: /\b(ai|a\.i\.|openai|anthropic|nvidia|chips?|semiconductors?|software|apple|google|microsoft|meta|amazon|startups?|cyber\w*|robot\w*|data|cloud|tech\w*|app|iphone|android|model|gpt|gemini|claude)\b/i,
  health: /\b(health|medical|drugs?|fda|vaccines?|hospitals?|disease|cancer|study|patients?|doctors?|covid|flu|virus|cdc|medicare|medicaid)\b/i,
  popculture: /\b(film|movie|tv|music|album|song|show|series|star|actor|actress|singer|celebrit\w+|netflix|disney|box office|avengers|marvel|oscar|grammy|emmy|tour|trailer)\b/i,
};
LANE_CONTENT.finance = LANE_CONTENT.business;
const sameLane = (a, b) => a === b || (/^(business|finance)$/.test(a) && /^(business|finance)$/.test(b));
export function laneContent(laneCat, text) {
  if (!laneCat || laneCat === 'general') return true;
  if (laneCat === 'sports') return isSportsContent({ title: String(text || '') });
  if (laneCat === 'bloom' && isAiModelTitle(text)) return false; // R42
  const re = LANE_CONTENT[laneCat]; return re ? re.test(String(text || '')) : true;
}
// R51 (d): a Wikipedia-only term with no news tie never renders — in ANY lane (the in-your-world lane
// skipped the context check, so "Going postal" (+364%) rendered while Beyond rejected it).
export function isWikiOnlyNoTie(t) {
  const sig = (t && t.signals) || [];
  return !!t && sig.length > 0 && sig.every(x => x === 'wikipedia') && !t.matchedKey && !t.matchedTitle && !((t.outlets || 0) > 1);
}
// R51 (a): ONE page-level reject list shared by every strip instance and every render on a page. R38
// filtered against a Set rebuilt per render inside one component, while trendingRejected accumulates
// across renders/instances — so a term rejected in one pass rendered from another.
const _pageRejects = new Map();
// R56: a no-news-tie rejection follows the TERM across pages (an HN- or Wikipedia-only term with no news
// cluster renders nowhere — live: rejected on Home, rendered on Business tagged "Markets").
const TERM_WIDE = /^(hn-no-news-tie|wiki-no-news-tie)$/;
export function notePageReject(page, key, reason) { if (!key) return; for (const pg of TERM_WIDE.test(String(reason)) ? [page, '*'] : [page]) { const m = _pageRejects.get(pg) || new Map(); if (!m.has(key)) m.set(key, reason); _pageRejects.set(pg, m); } }
export function pageRejectedKeys(page) { return new Set([...(_pageRejects.get(page) || new Map()).keys(), ...(_pageRejects.get('*') || new Map()).keys()]); }
export function __resetPageRejects() { _pageRejects.clear(); }
export function trendDropReason(t, { exclude = null, keyOf = null, laneCat = null, strong = false } = {}) {
  if (!keepLite(t)) return 'hygiene';
  if (isWikiOnlyNoTie(t)) return 'wiki-no-news-tie';
  if (!keepLite(t, { exclude, keyOf })) return 'already-on-page';
  if (strong && !keepTrend(t)) return 'no-trend-context';
  if (!(t && t.why)) return 'no-context-line';
  if (laneCat) {
    if (!t.seeded && (t.signals || []).length && t.signals.every(s => s === 'wikipedia') && !(Date.now() - (t.matchedAt || 0) < 48 * 36e5)) return 'wiki-no-recent-news'; // R121
    if (!t.seeded && (t.cat == null || !sameLane(t.cat, laneCat))) return `off-lane:${t.cat || 'none'}`;
    if (t.seeded && t.cat && !sameLane(t.cat, laneCat)) return `off-lane:${t.cat}`;
    // R32: on a non-Home page the row's CONTENT must be in the page's lane. A seeded row's cat can be
    // the PAGE's (wide-discovery items are stamped with it), so Sports showed "Congress rushes to
    // tighten AI export controls…", "openai wedding", "Going postal"; Business showed "Avengers:
    // Secret Wars" — none of them lane content.
    if (!laneContent(laneCat, `${t.term} ${t.matchedTitle || ''}`)) return `off-lane-content:${laneCat}`;
  }
  if (isWikiOnlyNoTie(t)) return 'wiki-no-news-tie';
  const v = trendVerdict(t, laneCat);
  return v.ok ? null : v.reason;
}

// R19 (b): on a CATEGORY page every in-lane cluster is usually already on the page (Latest included), so
// the strip said "Nothing trending in your lanes" while two bloom-lane rows qualified (live Energy:
// South Bow/Grand Rapids pipeline, US natural gas storage). A3 forbids repeating those STORIES in the
// rail — so the strip shows their TOPICS instead: one row per lane focus term, with how many of the
// page's stories carry it. Pure. rows = the in-lane rows dropped as 'already-on-page' (lane-checked).
const TOPIC_LABEL = { gas: 'Natural gas', oil: 'Oil', lng: 'LNG', ercot: 'ERCOT', grid: 'Power grid', 'a.i.': 'AI', ai: 'AI' };
export function laneTopicRows(rows, { laneCat = null, cap = 5 } = {}) {
  const by = new Map();
  for (const t of rows || []) {
    if (!t || (laneCat && t.cat && t.cat !== laneCat)) continue;
    const k = focusTermOf(`${t.term} ${t.matchedTitle || ''}`); if (!k) continue;
    const e = by.get(k) || { k, n: 0, outlets: 0, cat: t.cat || laneCat };
    e.n += 1; e.outlets += Number(t.outlets || 0) || 0; by.set(k, e);
  }
  return [...by.values()].sort((a, b) => b.n - a.n || b.outlets - a.outlets).slice(0, cap).map(e => ({
    term: TOPIC_LABEL[e.k] || (e.k.charAt(0).toUpperCase() + e.k.slice(1)), cat: e.cat, seeded: true, topic: true, lane: 'in',
    why: `${e.n} ${e.n === 1 ? 'story' : 'stories'} on this page · your lanes`, signals: ['velocity'], outlets: e.outlets,
  }));
}

// R38: the strip's FINAL pass (pure). (a) a term the engine rejected on this page never renders unless a
// rule re-admitted it (`readmittedBy`); (b) a seeded GENERIC one-word term (energy, oil, gas, markets …)
// never renders; (c) one franchise / one subject = one row (prefix before ':' or the leading proper
// name — "Avengers: Secret Wars" + "Avengers: Doomsday"), the first (strongest) kept. Minimum rows = 0.
export const GENERIC_ONE_WORD = new Set(['energy', 'oil', 'gas', 'markets', 'market', 'business', 'sports', 'tech', 'technology', 'news', 'health', 'power', 'pipeline', 'grid', 'stocks', 'economy', 'ai', 'politics', 'weather', 'world']);
export function franchiseKey(term) {
  const t = String(term || '').trim();
  const pre = t.includes(':') ? t.split(':')[0] : t;
  const words = (pre.match(/[A-Za-z][\w'’-]*/g) || []);
  const caps = []; for (const w of words) { if (/^[A-Z]/.test(w)) caps.push(w.toLowerCase()); else break; }
  return (t.includes(':') ? pre.toLowerCase().trim() : (caps.length ? caps.slice(0, 2).join(' ') : pre.toLowerCase())).replace(/[^a-z0-9 ]/g, '');
}
// R45: ONE cap for every Trending strip (Home + category). A CAP, never a floor — fewer rows render
// when fewer pass the gates, and 0 hides the strip. Phone shows the first TRENDING_PHONE_FIRST, then
// "+N more" expands in place up to the cap.
export const TRENDING_MAX = 8; // R90: was 10
export const TRENDING_PHONE_FIRST = 5;
export function capStripRows(rows, opts = {}) { return finalStripRows(rows, opts).slice(0, TRENDING_MAX); }
export function finalStripRows(rows, { rejectedKeys = new Set(), keyOf = termKey } = {}) {
  const out = []; const seenFr = new Set();
  for (const t of rows || []) {
    if (!t || !t.term) continue;
    if (rejectedKeys.has(keyOf(t.term)) && !t.readmittedBy) continue;
    const one = String(t.term).trim().toLowerCase();
    if (!/\s/.test(one) && (GENERIC_ONE_WORD.has(one) || (isGenericTerm(one) && !t.readmittedBy))) continue; // R66: one generic list for topics AND outside signals
    const fk = franchiseKey(t.term); if (fk && seenFr.has(fk)) continue; if (fk) seenFr.add(fk);
    out.push(t);
  }
  return out;
}


// R66: rank = topics + matched signals by outlets × recency. A Google Trends term in CB's own lanes ("kentucky
// basketball") has no outlet count, so it is placed right after the top five topics — never over the cap.
export function rankStrip(rows, { laneCat = null, scoreOf = t => t._score || t.outlets || 0 } = {}) {
  const own = t => !t._topic && t.lane === 'in' && (t.signals || []).includes('gtrends');
  const list = laneCat ? rows : rows.slice().sort((a, b) => scoreOf(b) - scoreOf(a));
  const ls = list.filter(own); if (!ls.length) return list;
  const rest = list.filter(t => !own(t)); return [...rest.slice(0, 5), ...ls, ...rest.slice(5)];
}

// R100: one of the strip's rows is always a voice's, inside the rows a phone shows first. `post` stands in when no
// topic was earned by a voice. Never more than `cap` rows.
export function keepVoice(rows, post, { cap = TRENDING_MAX, first = TRENDING_PHONE_FIRST } = {}) {
  const at = rows.findIndex(t => t.via === 'voices'), v = at < 0 ? post : rows[at]; if (!v) return rows.slice(0, cap);
  const out = rows.filter(t => t !== v).slice(0, cap - 1); out.splice(Math.min(at < 0 ? first - 1 : at, first - 1), 0, v); return out;
}
// R100: the Trending page = the topics Home shows + the other topics of every category + outside signals that passed
// the gates, split by what CB follows. One row per topic; a voice's row is always "In your world".
export function pageLanes({ home = [], topics = [], voiced = new Map(), voiceRows = [], inside = [], outside = [], post = null, laneOf, cap = TRENDING_MAX, capIn = cap }) {
  const list = [], names = new Set(), titles = new Set();
  const add = t => { const k = termKey(t.term); if (names.has(k) || (t.titles && [...t.titles].some(x => titles.has(x)))) return; names.add(k); for (const x of t.titles || []) titles.add(x); list.push(t); };
  const v = t => { const x = voiced.get(termKey(t.term)); return x ? { ...t, via: 'voices', voices: x.voices, alt: x.alt, why: `${x.voices[0]} · ${t.why}` } : t; };
  for (const t of home) add(v(t)); for (const t of topics) if (t.cat !== 'sports' || laneVerdict({ title: t.lead, cat: t.cat }, 'general', { families: t.outlets }).ok || laneOf(t) === 'in') add(v(t));
  for (const t of voiceRows) add(t); const near = t => !(t._topic && t.newestAgeH > 24) && (t.via === 'voices' || laneOf(t) === 'in'); // R121: "your world" is today's
  const a = list.filter(near), b = list.filter(t => !near(t)); for (const t of inside) { const n = list.length; add(t); if (list.length > n) a.push(t); } for (const t of outside) { const n = list.length; add(t); if (list.length > n) b.push(t); }
  return { in: keepVoice(a, post, { cap: capIn }), beyond: b.slice(0, cap) };
}
