// src/modules/breaking — the Breaking qualification rule (D2), extracted pure so it
// is unit-testable in node and shared by the app. An item is "Breaking" only when it
// clears BOTH gates:
//
//   (a) Relevance — it belongs to the page's category (feed category OR a DEFAULT_KW
//       match). On General it must be general/world-US top-news OR match ANY category's
//       keywords. Relevance is applied PER PAGE by the caller (relevanceFor), because it
//       depends on which page is being viewed.
//
//   (b) Significance — at least one of:
//        • >=3 DISTINCT outlets covering the same cluster within 2h (clusterStories), or
//        • a strong single-event term matched in the TITLE ONLY (not the description), or
//        • (optional, when the caller passes trending keys) present in a trending signal.
//
// Promos (sportsbook / sponsored / "bet now") are excluded from Breaking AND from State
// of Play ranking. Cap, 6h window and newest-first ordering are applied by qualifyBreaking.

import { outletFamily } from '../ranking/family.js';
import { drain, phase } from '../perf/sliced.js';
import { clusterStoriesGen, clusterKey } from '../clustering/index.js';
import { memo1, memoStory } from '../clustering/memo.js';
import { rankOf } from '../ranking/rank.js';
import { clusterBreadth } from '../importance/index.js'; // R15: one breadth function
import { leadOf, softForm } from '../top-stories/entries.js'; // R95
import { isEvergreen } from '../evergreen/index.js'; // R41
import { breakingKey, entityTokens } from '../clustering/entity.js';

// ADD-7.3: Breaking must be a hard-news item — never a question headline (advice columns), a
// first-person column, or a title with no named subject for the event verb. Fixes the
// "My husband … when their father dies?" column being tagged BREAKING because "dies" matched.
const FIRST_PERSON_RE = /^\s*(my |i |i'|we |our |dear |as a |how i |why i |should i )/i;
// AP6 — opinion / analysis / how-to / feature framings are NOT hard news and never qualify as
// Breaking, however many outlets carry them. Conservative patterns: an explicit opinion kicker, the
// "can't X its way out" / "here's why" / "the case for" argument shapes, "what X means for Y",
// and service "how to …" pieces. A real wire flash ("Explosion rocks …") matches none of these.
const OPINION_KICKER_RE = /^\s*(opinion|analysis|commentary|editorial|column|op-?ed|perspective|viewpoint|review|explainer)\s*[:\-–—|]/i;
const ANALYSIS_PHRASE_RE = /\b(can'?t|cannot)\s+\w+(\s+\w+)?\s+(its|their|his|her|your|our|the)\s+way\s+(out|through|around|in)\b|\bhere'?s\s+(why|how|what)\b|\bthe\s+case\s+(for|against)\b|\bwhy\s+.+\s+(matters|won'?t|can'?t|isn'?t|aren'?t|should|needs?|is\s+wrong)\b|\bwhat\s+.+\s+means\s+(for|to)\b|\bis\s+not\s+the\s+answer\b|\bhow\s+to\s+\w+/i;
export const isOpinionOrAnalysis = memo1(isOpinionRaw);
function isOpinionRaw(title) {
  const t = String(title || '');
  if (!t) return false;
  return OPINION_KICKER_RE.test(t) || ANALYSIS_PHRASE_RE.test(t);
}
export const isHardNewsTitle = memoStory(isHardRaw);
function isHardRaw(a) {
  const title = (a && a.title) || '';
  if (/\?\s*$/.test(title)) return false;
  if (FIRST_PERSON_RE.test(title)) return false;
  if (isOpinionOrAnalysis(title)) return false; // AP6: opinion/analysis/how-to never "Breaking"
  return entityTokens(title).size > 0;
}

// ADD-7.5: junk titles dropped from time-sensitive bands — a cleaned title of <= 3 words, one that
// equals its publisher, or a generic placeholder (month-year like "December 2026", Home/Live/
// Subscribe/Newsletter/Watch Live).
const MONTHS = 'january|february|march|april|may|june|july|august|september|october|november|december';
const JUNK_RE = new RegExp(`^\\s*(home|live|watch live|subscribe|newsletter|sign in|log in|menu|more|(${MONTHS})\\s+\\d{4})\\s*$`, 'i');
// AN3: magazine-issue / edition / table-of-contents / index titles are NOT news. Two signals:
//  (1) a "<Month> <Year>" that is its own dash/pipe-delimited segment — the issue-naming pattern
//      ("SportzBuzz - December 2026 - The Buzz Magazines", "The Memorial Buzz | November 2026");
//  (2) a whole-word edition/index phrase anywhere in the title.
const ISSUE_SEGMENT_RE = new RegExp(`(?:^|[-–—|:·]\\s*)(?:${MONTHS})\\s+\\d{4}(?:\\s*[-–—|:·]|\\s*$)`, 'i');
const ISSUE_PHRASE_RE = new RegExp(`\\b(digital edition|print edition|this week'?s edition|newsletter signup|sign up for (?:our|the) newsletter|podcast episodes|calendar of events|obituaries?(?:\\s+index)?|table of contents|in this issue|subscribe (?:today|now|to)|current issue|latest issue|\\d{4}\\s+issue|the\\s+(?:${MONTHS})\\s+issue)\\b`, 'i');
export function isIssueOrIndexTitle(title) {
  const t = String(title || '');
  return ISSUE_SEGMENT_RE.test(t) || ISSUE_PHRASE_RE.test(t);
}
// AN3: hyperlocal community-magazine sources are LOCAL-ONLY — they belong in the Houston Local
// strip, never in State of Play / Breaking / Top Stories, and they never raise a trust tier.
// Matched by clean publisher name (Google-News suffixes already stripped upstream by sourceLabel).
const LOCAL_ONLY_SOURCES = new Set(['the buzz magazines', 'community impact']);
export function isLocalOnlySource(name) {
  return LOCAL_ONLY_SOURCES.has(String(name || '').trim().toLowerCase());
}

export const isJunkTitle = memoStory(isJunkRaw);
function isJunkRaw(a) {
  const title = String((a && a.title) || '').trim();
  if (!title) return true;
  if (JUNK_RE.test(title)) return true;
  if (isIssueOrIndexTitle(title)) return true; // AN3: issue/edition/TOC index pages
  const words = title.replace(/[^\w\s]/g, ' ').split(/\s+/).filter(Boolean);
  if (words.length <= 3) return true;
  const src = String((a && a.source) || '').trim().toLowerCase();
  if (src && title.toLowerCase() === src) return true;
  return false;
}

// AI1.9 / ADD-7.1: the entity + verb-class key that collapses the SAME event from different outlets
// (two "Michael Caine dies / Sir Michael Caine dead" titles → one Breaking row) now lives in the
// shared clustering/entity.js module (one stoplist, reused by clustering too).
export const breakingClusterKey = breakingKey;

export const BREAKING_STRONG_TERMS = [
  'death', 'killed', 'dies', 'died', 'resigns', 'resign', 'fired', 'arrested', 'indicted',
  'traded', 'outage', 'evacuation', 'evacuate', 'explosion', 'earthquake', 'hurricane',
  'tornado', 'wildfire', 'recall', 'halt', 'halts', 'emergency',
];
// 'trade' alone is noisy (trade war / trade deal), so it is a strong term ONLY for
// sports-category items; 'traded' is strong everywhere (already in the list above).
export const BREAKING_STRONG_SPORTS = ['trade', 'traded'];

// K3: ONE editable constant covering every promo/sponsored signal. Rules only, no AI.
//   title  — regexes tested against title + desc (promo PHRASES, never a bare brand name,
//            so "FanDuel parent stock falls" is NOT promo).
//   host   — bare sportsbook/affiliate DOMAINS, matched against the link's HOSTNAME only
//            (so a CNBC url that merely contains "fanduel" in its path is not promo).
//   url    — regexes tested against the whole link (sponsored/affiliate URL shapes).
//   source — regexes tested against the source NAME.
export const PROMO_PATTERNS = {
  title: [
    /\bsponsored\b/, /\bpromo code\b/, /\bbonus (bet|code)\b/, /\bbet\s*\$?\d[\d,]*\s*,?\s*get\s*\$?\d/,
    /\bsportsbook (promo|bonus)\b/, /\bsign-?up bonus\b/, /\buse code\b/, /\bpartner content\b/,
    /\bfree bets?\b/, /\bbest bets\b/, /\bhow to bet\b/, /\bpicks and odds\b/, /\bodds and picks\b/,
    /\bparlay\b/, /\bpromoted post\b/, /\bbetting promo\b/, /\bbet now\b/, /\bno-?sweat bet\b/,
    /\bfirst bet\b.*\b(safe|insurance|offer)\b/, /\bodds boost\b/,
    // AI1.6: trade-publication advertising supplements / paid sections (not news). Conservative,
    // unambiguous phrases only — a real "Special Report: …" from a wire stays news.
    /\bcritical power supplement\b/, /\b(advertising|sponsored|paid) supplement\b/,
    /\bspecial advertising\b/, /\bpaid (post|program|programme|content|feature)\b/, /\badvertorial\b/,
  ],
  host: [
    'draftkings', 'fanduel', 'betmgm', 'caesars', 'bet365', 'pointsbet', 'fanatics',
    'actionnetwork', 'oddschecker', 'covers.com', 'sportsbook', 'betrivers', 'espnbet',
  ],
  url: [/\bsponsored\b/, /\/promo(s|-code)?\b/, /\/betting\/promo/, /\/sportsbook-promo/, /partner-content/],
  source: [/\bsponsored\b/, /\bpartner\b/, /sportsbook/, /\bbetmgm|draftkings|fanduel|caesars|fanatics\b/],
};

function hostOf(link) {
  try { return new URL(link).hostname.toLowerCase(); } catch { return (link || '').toLowerCase(); }
}

export const isPromoItem = memoStory(isPromoRaw); // R76: ~45 patterns, asked for every story by ten surfaces
function isPromoRaw(a) {
  if (!a) return false;
  const txt = ((a.title || '') + ' ' + (a.desc || '')).toLowerCase();
  if (PROMO_PATTERNS.title.some(re => re.test(txt))) return true;
  const link = (a.link || a.url || '').toLowerCase();
  if (link) {
    const host = hostOf(link);
    if (PROMO_PATTERNS.host.some(d => host.includes(d))) return true;
    if (PROMO_PATTERNS.url.some(re => re.test(link))) return true;
  }
  const src = (a.source || '').toLowerCase();
  if (src && PROMO_PATTERNS.source.some(re => re.test(src))) return true;
  return false;
}

const keyOf = a => ((a && a.title) || '').slice(0, 60).toLowerCase().replace(/\s+/g, '');
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const STRONG_RX = BREAKING_STRONG_TERMS.map(t => new RegExp(`\\b${esc(t)}\\b`, 'i'));
const SPORTS_RX = BREAKING_STRONG_SPORTS.map(t => new RegExp(`\\b${esc(t)}\\b`, 'i'));

// Does a single item's TITLE carry a strong event term? (sports terms only for sports cat)
export const hasStrongTerm = memoStory(hasStrongRaw);
function hasStrongRaw(item) {
  const title = (item && item.title) || '';
  if (STRONG_RX.some(rx => rx.test(title))) return true;
  if (item && item.cat === 'sports' && SPORTS_RX.some(rx => rx.test(title))) return true;
  return false;
}

// S4: aggregator / wire-portal names are NOT a publisher — they never count toward the distinct-outlet
// gate (resolve the real publisher from the item's source instead). "Google News — Sports" and
// "Billboard" must not read as two outlets of one story.
const AGGREGATOR_RX = /^(google news|news\.google|techmeme|reddit|hacker ?news|y ?combinator|flipboard|smartnews|apple news|microsoft start|msn|yahoo news|bing news|feedly|ground news|memeorandum)\b/i;
const aggregatorOf = memo1(n => AGGREGATOR_RX.test(n), 1000);
export function isAggregatorSource(name) { return aggregatorOf(String(name || '').trim()); }
// AV.2 J1a: distinct OUTLET FAMILIES (ESPN NFL + ESPN NBA = ESPN; an aggregator never counts).
// S4: obituaries, game recaps/trivia and entertainment/lifestyle are NOT breaking unless genuinely
// multi-outlet (≥2 real publishers).
const EXCLUDE_RX = /\b(dies at|died at|dead at|obituary|obituaries|passes away|passed away|recap|final score|box score|trivia|highlights|takeaways|power rankings?|mock draft|red carpet|premiere|box office|trailer|first look|episode \d+|recipe|horoscope|what to watch|where to watch)\b/i;
// W4d: a genuine breaking-EVENT flash — the kind that legitimately breaks on a single wire first.
const FLASH_RX = /\b(explosion|explodes?|blast|evacuat|earthquake|shooting|shooter|gunman|airstrike|air strike|missile|hostage|wildfire|hurricane|tornado|derail|collapse[sd]?|crash(?:es|ed)?|plane crash|terror|attack|outbreak|manhunt|assassinat|coup)\b/i;
// S4: two clusters only merge if their categories are compatible (same, or the business/finance pair)
// — never sports with music/entertainment, etc.
const catMergeable = (x, y) => !x || !y || x === y || ((x === 'business' || x === 'finance') && (y === 'business' || y === 'finance'));

// X5.5d — News/general Breaking is hard news only. These categories have their OWN surfaces (the
// Sports page has selectSportsBreaking; pop-culture never breaks the News strip), so they never
// qualify here however many outlets carry them.
const SOFT_BREAKING_CAT = new Set(['sports', 'popculture', 'comedy', 'entertainment', 'lifestyle', 'music']);
// X5.5d — feature / wagering / serial framings that are NOT a news flash (a Broadway feature, an
// NFL-odds listicle, a podcast episode) and case-FOLLOW-UPS (an arrest/charge/trial update, as
// opposed to the break itself). Either kind qualifies as Breaking ONLY with heavy (≥5 core) coverage.
const SOFT_BREAKING_REJECT = /\b(podcasts?|episode|odds|spreads?|betting lines?|lines|picks?|predictions?|broadway|theat(?:re|er)|musicals?|review|box office|red carpet|premieres?)\b/i;
// A case FOLLOW-UP is a later development in a known case — a plea, a trial, a sentence, a verdict.
// The INITIAL charge/indictment ("CEO charged as … prosecutors say") is itself the break, so bare
// "charged / accused / indicted" are NOT here (indicted is also a strong-term); only follow-up words.
const CASE_FOLLOWUP_RX = /\b(sentenced|trial|arraigned|plea\w*|lawsuit|verdict|convicted|acquitted|mistrial)\b/i;

// Global significance pass. Returns the qualified pool (NOT yet filtered by page
// relevance), newest-first, each item stamped with _breakingWhy and _breakingSig.
// `now` is injectable for deterministic tests.
export function qualifyBreaking(articles, opts) { return drain(qualifyBreakingGen(articles, opts)); }
export function* qualifyBreakingGen(articles, { // R68: sliced
  now = Date.now(), trendingKeys = null, limit = 5, rejected = null } = {}) {
  const sixHoursAgo = now - 6 * 60 * 60 * 1000;
  const twoHoursAgo = now - 2 * 60 * 60 * 1000;
  const pool = []; let _k = 0;
  for (const a of articles || []) { // cheapest test first; the title tests are the cost
    if (++_k % 25 === 0) yield;
    if (a && a.title && new Date(a.pubDate).getTime() > sixHoursAgo && !isPromoItem(a) && !isJunkTitle(a) && !isLocalOnlySource(a.source)) pool.push(a);
  }

  // Step 1: bigram-cluster near-identical titles → representatives carrying _clusterSources/_clusterMembers.
  const clusters = yield* clusterStoriesGen(pool);

  // Step 2 (AI1.9): merge clusters that share an entity+verb-class breaking key but that bigram
  // clustering missed (differently-worded same-event titles → ONE row with a combined outlet count).
  const byBK = new Map();
  const merged = []; let _m = 0;
  for (const c of clusters) {
    if (++_m % 15 === 0) yield;
    const members = c._clusterMembers || [c];
    const sources = new Set([...(c._clusterSources || []), ...members.map(m => m && m.source)].filter(Boolean));
    const bk = breakingClusterKey(c) || members.map(breakingClusterKey).find(Boolean) || '';
    if (bk && byBK.has(bk) && catMergeable(byBK.get(bk).cat, c.cat)) {
      // S4: only merge same-event clusters whose categories are compatible — the Billboard/Sports
      // mis-merge was two unrelated stories sharing a breaking key across categories.
      const t = byBK.get(bk);
      t._mem.push(...members); t._many = true;
      for (const s of sources) t._src.add(s);
      if (new Date(c.pubDate).getTime() > new Date(t.pubDate).getTime()) t.pubDate = c.pubDate;
    } else {
      const copy = { ...c, _mem: [...members], _src: new Set(sources) };
      if (bk) byBK.set(bk, copy);
      merged.push(copy);
    }
  }

  // Step 3: significance per merged cluster. AI1.9 gate — a strong-term item that is NOT
  // multi-outlet qualifies ONLY if it has >= 2 distinct outlets OR a CORE outlet (so a lone
  // "Dispatch audio…" row from one non-core source is NOT Breaking).
  const out = [], leadFrom = new Map();
  let _n = 0;
  phase('importance'); for (const c of merged) {
    if (++_n % 3 === 0) yield;
    const members = c._mem || [c];
    // R15: the ONE breadth function (importance/clusterBreadth) over ALL members — plus any source the
    // cluster lists without a member row — so breaking[].detail.outlets can't disagree with importance[].
    const listed = new Set(members.map(m => m && m.source));
    const extra = [...(c._src || [])].filter(s => s && !listed.has(s)).map(s => ({ source: s, cat: c.cat }));
    const outletCount = clusterBreadth([...members, ...extra], { category: c.cat, repTitle: c.title }).n || 1;
    const hasCore = members.some(m => rankOf(m && m.source) === 'core');
    // W4d: distinct CORE publishers — the strong-term cue now needs ≥2 of these (a lone core outlet
    // with an urgent word is not Breaking). And a podcast/serial title (or a 2+-pipe byline/show
    // title) can NEVER be Breaking and never leads a rail.
    const coreCount = new Set(members.filter(m => rankOf(m && m.source) === 'core').map(m => String((m && m.source) || '').toLowerCase()).filter(Boolean)).size;
    const titleOf = x => (x && x.title) || '';
    const isPodcastish = (x) => { const t = titleOf(x); return /\b(podcast|48 hours|case by case|episode)\b/i.test(t) || (t.match(/\|/g) || []).length >= 2; };
    // R41: a cluster made only of archive / look-back / evergreen pieces is never Breaking
    if ([c, ...members].every(x => isEvergreen(x && x.title))) { if (rejected) rejected.push({ title: c.title, outlets: outletCount, reason: 'retrospective-only' }); continue; }
    if (isPodcastish(c) || members.some(isPodcastish)) { if (rejected) rejected.push({ title: c.title, outlets: outletCount, reason: 'podcast/serial-never-breaking' }); continue; }
    const newestT = Math.max(...members.map(m => new Date(m.pubDate).getTime()).filter(Number.isFinite), new Date(c.pubDate).getTime());
    const within2h = newestT > twoHoursAgo;
    const multiOutlet = outletCount >= 3 && within2h;        // the original ≥3-in-2h significance
    const strong = members.some(hasStrongTerm) || hasStrongTerm(c);
    const trending = !!(trendingKeys && trendingKeys.has && trendingKeys.has(clusterKey(c.title)));
    // AP6: hard-news cues are required for EVERY breaking path. A cluster is hard-news if ANY member is.
    const hardNews = isHardNewsTitle(c) || members.some(isHardNewsTitle);
    // S4: obituary / recap / entertainment headlines are breaking ONLY when multi-outlet (≥2 real).
    const excluded = EXCLUDE_RX.test(c.title || '') || members.some(m => EXCLUDE_RX.test((m && m.title) || ''));
    // X5.5d — News/general Breaking only from hard-news categories; feature/wagering/serial framings
    // and case follow-ups qualify only on heavy (≥5 core) coverage.
    const catL = String(c.cat || '').toLowerCase();
    const titleAll = [c, ...members].map(x => (x && x.title) || '').join('  ·  ');
    const softFraming = SOFT_BREAKING_REJECT.test(titleAll);
    const caseFollowup = CASE_FOLLOWUP_RX.test(titleAll);
    let sig = null, reason = '';
    if (SOFT_BREAKING_CAT.has(catL)) reason = 'soft-cat';
    else if (!hardNews) reason = 'not-hard-news';
    else if (softFraming && coreCount < 5) reason = 'feature<5core';
    else if (caseFollowup && coreCount < 5) reason = 'case<5core';
    else if (excluded && outletCount < 2) reason = 'excluded-category-single-outlet';
    else if (multiOutlet) sig = 'multi';
    // W4d: the strong-term cue needs ≥2 CORE outlets, which stops a lone soft "strong" item leading
    // Breaking — EXCEPT a genuine hard-news FLASH (explosion/evacuation/earthquake/shooting/…) from a
    // single core wire still qualifies, since a real flash often breaks on one wire first. (The podcast
    // class that motivated the ≥2-core ask is already blocked above by the podcast/pipe title filter.)
    else if (strong && coreCount >= 2) sig = 'strong';
    else if (strong && hasCore && FLASH_RX.test(c.title || '')) sig = 'strong';
    else if (trending && outletCount >= 2) sig = 'trending';
    else reason = outletCount < 2 ? 'single-outlet-not-tier1' : (strong ? 'strong-term-under-2-core' : 'below-threshold');
    if (sig && [c, ...members].every(x => softForm(String(x.title || '')))) { sig = null; reason = 'soft-only'; } // R101: Breaking needs one news headline
    if (!sig) { if (rejected) rejected.push({ title: c.title, outlets: outletCount, reason: reason || 'below-threshold' }); continue; }
    const ageMin = Math.max(0, Math.round((now - newestT) / 60000));
    const why = (sig === 'multi' || outletCount >= 2) ? `${outletCount} outlets · ${ageMin}m`
      : sig === 'strong' ? `Breaking · ${ageMin}m`
      : `Trending · ${ageMin}m`;
    // AP6 debug: the full evidence behind the label — sig path, outlet count, tier, and the cue.
    const cue = strong ? 'strong-term' : trending ? 'trending' : 'multi-outlet';
    const whyDetail = { sig, outlets: outletCount, tier: hasCore ? 'core' : 'specialist', within2h, cue, ageMin };
    const { _mem, _src, _many, ...clean } = c;
    if (_many || (members.length > 1 && softForm(String(c.title)))) leadFrom.set(out.length, members);
    out.push({ ...clean, _i: out.length, _clusterSources: [..._src].slice(0, 8), _breakingWhy: why, _breakingWhyDetail: whyDetail, _breakingSig: sig, _breakingOutlets: outletCount });
  }
  // W4d: strip order = outlets desc, then recency — so a 3-outlet 3-minute story leads a 1-outlet one.
  out.sort((a, b) => ((b._breakingOutlets || 0) - (a._breakingOutlets || 0)) || (new Date(b.pubDate) - new Date(a.pubDate)));
  // R95: several stories in one row → the best NEWS headline leads it (never a listicle over the obituary). Who
  // qualifies, the order, the outlet count and the row's time are settled above and do not change.
  const shown = [];
  for (const { _i, ...b } of out.slice(0, limit)) {
    const ms = leadFrom.get(_i); let l = null; if (ms) { yield; l = leadOf(ms); }
    shown.push(l && !softForm(l.title) && l.title !== b.title ? { ...b, title: l.title, link: l.link, source: l.source, desc: l.desc, img: l.img || b.img } : b);
  }
  return shown;
}
