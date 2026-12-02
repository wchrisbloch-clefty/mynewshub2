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

import { clusterStories, clusterKey } from '../clustering/index.js';
import { rankOf } from '../ranking/rank.js';

// AI1.9: entity + verb-class key so the SAME event from different outlets with differently-worded
// headlines collapses to ONE Breaking row (two "Michael Caine dies / Sir Michael Caine dead at 91"
// titles → one cluster). Returns '' unless BOTH a named entity and a known event verb are present,
// so it never over-merges unrelated stories.
const HONORIFICS = new Set(['sir', 'mr', 'mrs', 'ms', 'dr', 'sen', 'rep', 'gov', 'pres', 'president', 'the', 'a', 'an']);
const STOP_CAPS = new Set(['breaking', 'report', 'reports', 'watch', 'opinion', 'analysis', 'live', 'update', 'updates', 'exclusive', 'new', 'video', 'photos', 'just', 'now']);
const VERB_CLASSES = [
  { tag: 'death', re: /\b(dies|died|dead|death|passes away|passed away|obituary|killed)\b/i },
  { tag: 'resign', re: /\b(resigns?|resigned|steps? down|stepped down|ousted)\b/i },
  { tag: 'arrest', re: /\b(arrested|indicted|charged|detained)\b/i },
  { tag: 'disaster', re: /\b(earthquake|explosion|evacuat\w+|wildfire|tornado|hurricane|flood\w*)\b/i },
];
function entityOf(title) {
  const caps = (String(title || '').match(/\b[A-Z][a-zA-Z.'’-]+/g) || [])
    .map(w => w.replace(/[.'’-]+$/, '').toLowerCase())
    .filter(w => w.length > 1 && !HONORIFICS.has(w) && !STOP_CAPS.has(w));
  return caps.slice(0, 2).join(' '); // the leading named entity (person/org)
}
export function breakingClusterKey(item) {
  const title = (item && item.title) || '';
  let vc = '';
  for (const v of VERB_CLASSES) { if (v.re.test(title)) { vc = v.tag; break; } }
  const ent = entityOf(title);
  return (ent && vc) ? `${ent}|${vc}` : '';
}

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

export function isPromoItem(a) {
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
export function hasStrongTerm(item) {
  const title = (item && item.title) || '';
  if (STRONG_RX.some(rx => rx.test(title))) return true;
  if (item && item.cat === 'sports' && SPORTS_RX.some(rx => rx.test(title))) return true;
  return false;
}

// Global significance pass. Returns the qualified pool (NOT yet filtered by page
// relevance), newest-first, each item stamped with _breakingWhy and _breakingSig.
// `now` is injectable for deterministic tests.
export function qualifyBreaking(articles, { now = Date.now(), trendingKeys = null, limit = 40 } = {}) {
  const sixHoursAgo = now - 6 * 60 * 60 * 1000;
  const twoHoursAgo = now - 2 * 60 * 60 * 1000;
  const pool = (articles || []).filter(a => a && a.title && !isPromoItem(a) && new Date(a.pubDate).getTime() > sixHoursAgo);

  // Step 1: bigram-cluster near-identical titles → representatives carrying _clusterSources/_clusterMembers.
  const clusters = clusterStories(pool);

  // Step 2 (AI1.9): merge clusters that share an entity+verb-class breaking key but that bigram
  // clustering missed (differently-worded same-event titles → ONE row with a combined outlet count).
  const byBK = new Map();
  const merged = [];
  for (const c of clusters) {
    const members = c._clusterMembers || [c];
    const sources = new Set([...(c._clusterSources || []), ...members.map(m => m && m.source)].filter(Boolean));
    const bk = breakingClusterKey(c) || members.map(breakingClusterKey).find(Boolean) || '';
    if (bk && byBK.has(bk)) {
      const t = byBK.get(bk);
      t._mem.push(...members);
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
  const out = [];
  for (const c of merged) {
    const members = c._mem || [c];
    const outletCount = c._src ? c._src.size : 1;
    const hasCore = members.some(m => rankOf(m && m.source) === 'core');
    const newestT = Math.max(...members.map(m => new Date(m.pubDate).getTime()).filter(Number.isFinite), new Date(c.pubDate).getTime());
    const within2h = newestT > twoHoursAgo;
    const multiOutlet = outletCount >= 3 && within2h;        // the original ≥3-in-2h significance
    const strong = members.some(hasStrongTerm) || hasStrongTerm(c);
    const trending = !!(trendingKeys && trendingKeys.has && trendingKeys.has(clusterKey(c.title)));
    let sig = null;
    if (multiOutlet) sig = 'multi';
    else if (strong && (outletCount >= 2 || hasCore)) sig = 'strong';
    else if (trending && (outletCount >= 2 || hasCore)) sig = 'trending';
    if (!sig) continue;
    const ageMin = Math.max(0, Math.round((now - newestT) / 60000));
    const why = (sig === 'multi' || outletCount >= 2) ? `${outletCount} outlets · ${ageMin}m`
      : sig === 'strong' ? `Breaking · ${ageMin}m`
      : `Trending · ${ageMin}m`;
    const { _mem, _src, ...clean } = c;
    out.push({ ...clean, _clusterSources: [..._src].slice(0, 8), _breakingWhy: why, _breakingSig: sig, _breakingOutlets: outletCount });
  }
  out.sort((a, b) => new Date(b.pubDate) - new Date(a.pubDate));
  return out.slice(0, limit);
}
