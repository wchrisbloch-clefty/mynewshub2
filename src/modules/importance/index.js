// U1 (Batch AT) — ONE importance score (0–100) per story cluster. Pure + unit-tested. Used by Top
// Stories, Developing, Top now, Breaking and the category Top Stories so the lists lead with the most
// IMPORTANT story of the moment, not just the newest. (A pure module like ranking/breaking/clustering;
// the batch's "lib/" means a pure tested library — it reuses the client ranking primitives, which live
// under src/modules, so it is placed here rather than in server-side lib/.)
//
//   score = breadth(35) + category(15) + hub(20) + market(15) + velocity(10) + recency(≤15) − penalties
//
// Each part is returned under `parts` for the ?debug=1 `importance` block.
import { formatOf, sharesName, isLabel } from './formats.js';
import { outletFamily, familySet } from '../ranking/family.js';
import { strikeOf, background, filler } from './roundup.js'; // R141
import { deadlyStorm, isStorm } from '../weather/words.js'; // R144
import { isSportsContent, isPreview } from '../lanes/index.js';
import { teamMatchEvidence } from '../sports/team-match.js'; // R37
import { rankOf } from '../ranking/rank.js';
import { isAggregatorSource } from '../breaking/index.js';
import { excludeFromBreadth } from '../opinion/index.js';
import { drain } from '../perf/sliced.js';
import { memo1 } from '../clustering/memo.js'; // R68
import { joinEntriesGen, needsSettle, settle, softOf, named, weatherMates, newsAt, WIDE_FIRST } from '../top-stories/entries.js'; // R83
import { tariffKey } from '../top-stories/event.js'; // R164
import { nudge, anyLabels } from '../editor/labels.js'; // R123

// V2.3: significant title tokens (lowercased words ≥4 chars, minus a few fillers) for the breadth
// cluster-purity check. A member counts toward breadth only if it shares ≥2 of these with the cluster
// rep — so a loosely-related item that happens to share one name ("McLean") is not miscounted as
// coverage. Kept tiny + local (no clustering-module coupling); case/punct-insensitive.
const TOKEN_STOP = new Set(['this', 'that', 'with', 'from', 'have', 'will', 'your', 'about', 'after', 'over', 'into', 'what', 'when', 'they', 'them', 'than', 'then', 'says', 'said', 'amid', 'more', 'most', 'also', 'could', 'would', 'been', 'were', 'their']);
const sigTokens = memo1((title) => {
  const out = new Set();
  // R15: a 5-char stem, so Serbia/Serbian and explosion/explosives agree (the same event, reworded).
  for (const w of String(title || '').toLowerCase().match(/[a-z0-9]{4,}/g) || []) if (!TOKEN_STOP.has(w)) out.add(w.slice(0, 5));
  return out;
});
const laneOf = c => { c = String(c || 'general').toLowerCase(); return c === 'sports' ? 'sports' : CULTURE.test(c) ? 'soft' : 'hard'; };
const bg = memo1((s) => { const w = String(s || '').toLowerCase().replace(/[^a-z0-9 ]/g, '').split(/\s+/).filter(t => t.length > 2); const o = new Set(); for (let i = 0; i < w.length - 1; i++) o.add(w[i] + '_' + w[i + 1]); return o; });
function bigramSim(x, y) {
  const a = bg(x), b = bg(y); if (!a.size || !b.size) return 0; let n = 0; for (const k of a) if (b.has(k)) n++; return n / (a.size + b.size - n);
}
function sharedCount(a, b) { let n = 0; for (const t of a) if (b.has(t)) n++; return n; }

// ── Source → breadth tier weight. A distinct REAL publisher counts; aggregators never do.
// core wire/major = 1.0, specialist = 0.6, niche/fan/alt/local = 0.3.
function tierWeight(source) {
  const r = rankOf(source);
  if (r === 'core') return 1.0;
  if (r === 'specialist') return 0.6;
  return 0.3; // fan / alt / local / unknown but real
}
function members(c) { return Array.isArray(c && c._clusterMembers) && c._clusterMembers.length ? c._clusterMembers : [c]; }

// Distinct real (non-aggregator) publishers in a cluster, with their best tier weight. U1.4 cluster
// purity: a source outside the story's category does not count (the caller passes the cluster's
// category; a 'CNBC Finance' on a sports story is dropped here).
export function realOutlets(cluster, { category, repTitle } = {}) {
  const seen = new Map();
  // V2.3: only apply the shared-token purity gate when the rep has ≥2 significant tokens of its own
  // (a very short headline can't demand 2 shared). Members without a title are never gated by it.
  const repTok = sigTokens(repTitle != null ? repTitle : (cluster && cluster.title));
  const tokenGate = repTok.size >= 2;
  const mems = members(cluster);
  // R15: the purity gate compares a member against the rep AND every other member — the same event
  // carried under different headlines ("ER doctor…" / "Physician…") shared <2 tokens with the rep
  // alone, so a 7-outlet story read `outlets: 2` in importance[] while breaking[] said 4.
  const memTok = mems.map(m => (m && m.title) ? sigTokens(m.title) : null); let mate; // R148
  const tk = tariffKey(String((repTitle != null ? repTitle : cluster && cluster.title) || ''));
  for (let i = 0; i < mems.length; i++) {
    const m = mems[i];
    const s = String((m && m.source) || '').trim();
    // R15: an aggregator ("Google News — Top stories") counts as the publisher in its title suffix,
    // never as itself and never not at all when the suffix names a real outlet (outletFamily maps it).
    if (!s || (isAggregatorSource(s) && !outletFamily(s, m && m.title))) continue;
    // cluster purity: if the member carries a category and it conflicts with the story's, skip it.
    const mc = (m && (m.cat || m._cat)) || '';
    const same = tk && m.title && tariffKey(String(m.title)) === tk; // R164: the same tariff counts from any section, in any words
    if (!same && category && mc && !sameCatFamily(mc, category)) continue;
    // R1: a member from another LANE (sports vs hard news vs culture) counts only on a strong title match
    // — 'general' is a purity wildcard above, which let five college-sports outlets count as breadth on a
    // Senate defense-bill story.
    if (!same && mc && laneOf(mc) !== laneOf(category) && !(m.title && bigramSim(repTitle != null ? repTitle : cluster && cluster.title, m.title) >= 0.28)) continue;
    // V2.3: opinion never counts as breadth (positively-identified only; a member with no URL/title
    // is left alone). A member with a title that shares <2 significant tokens with the rep is a loose
    // cluster join and is dropped from the coverage count (it still renders in the coverage list).
    if (m && (m._opinion === true || excludeFromBreadth(m))) continue;
    if (!same && tokenGate && memTok[i] && sharedCount(repTok, memTok[i]) < 2
      && !memTok.some((t, j) => j !== i && t && sharedCount(t, memTok[i]) >= 2)
      && !(isStorm(String(m.title)) && (mate = mate === undefined ? weatherMates(mems) : mate) && mate(m))) continue; // R148: the weather join put it here
    // AV.2 J1a: key by OUTLET FAMILY — ESPN NFL/NBA/CFB are one outlet, CNBC Top News + CNBC Energy one,
    // an aggregator only via the publisher in its title suffix.
    const fam = outletFamily(s, m && m.title);
    if (!fam) continue;
    const w = tierWeight(s);
    if (!seen.has(fam) || seen.get(fam) < w) seen.set(fam, w);
  }
  return seen; // Map source -> weight
}

const CULTURE = /^(popculture|comedy|entertainment|culture)$/;
// Two categories are compatible unless they are clearly different verticals. 'general'/'world' never
// conflict (national news carries any outlet); business↔finance are one family. Otherwise a mismatch
// (a finance source on a sports story) is dropped from the cluster's outlet count.
function sameCatFamily(a, b) {
  a = String(a).toLowerCase(); b = String(b).toLowerCase();
  const fam = c => /^(business|finance)$/.test(c) ? 'business' : CULTURE.test(c) ? 'culture' : c;
  const fa = fam(a), fb = fam(b);
  return fa === 'general' || fb === 'general' || fa === 'world' || fb === 'world' || fa === fb;
}

// ── Content classifiers (title + desc).
// R33: 'deals' alone is NOT commerce — a reported business deal ('float multi-million dollar deals') is
// news. Only retail deal ROUNDUPS / coupons / product promos match.
const COMMERCE_RE = /\b(editor-approved|best .{0,24}\bto buy\b|(?:best|top|early|holiday|today'?s|daily|amazon|walmart|target|costco|apple|gift|tech|lightning|doorbuster)\s+(?:[\w-]+\s+){0,2}?deals?|deals?\s+(?:on|for)\s+(?:[\w-]+\s+){0,2}?(?:tvs?|laptops?|headphones|airpods|iphones?|mattress(?:es)?|gifts?|toys?|shoes|vacuums?|gear|tablets?|phones?)|discount|coupon|% off|shop(ping)?|on sale|prime day|black friday|cyber monday|gift guide|these .{0,30}products|horoscope|zodiac|quiz|listicle|top \d+ (gadgets|products|gifts))\b/i;
const TRANSCRIPT_RE = /\b(transcript|full interview|full video|full remarks|read the full|watch the full)\b/i;
const OBIT_RE = /\b(dies? at \d+|passed? away|obituary|dead at \d+)\b/i;
const RECAP_RE = /\b(recap|highlights|what to know|trivia|how to watch)\b/i;
// R13 (moved from top-headlines/select.js R9 so the hero can use them): listicle / buy-list / advice
// shapes, plus the income PITCH ("…Paying Up to 11% in Dividends", "a 9% yield") — an investing
// pitch is advice, not market news. adviceKind(title) → 'listicle' | 'advice' | null.
const NUMWORD = '(?:\\d+|two|three|four|five|six|seven|eight|nine|ten|twelve|fifteen|twenty)';
export const LISTICLE_RE = new RegExp(`^${NUMWORD}\\s+(?:[\\w'’-]+\\s+){0,3}?(?:stocks?|etfs?|ways|things|reasons|tips|picks|moves|lessons|signs|mistakes|charts|takeaways|questions|players|games|stories|books|shows|deals)\\b`, 'i');
export const BUY_RE = /\b(?:stocks?|etfs?|shares|dividend stocks?|reits?)\s+(?:to|you should|worth)\s+(?:buy|own|hold|watch|sell)\b|\bbuy before\b|\b(?:millionaire|retire) (?:maker|early)\b/i;
export const ADVICE_RE = /\b(?:should you (?:buy|sell|invest)|here(?:'|’)s how to|how to (?:invest|retire|save|buy|watch)|tips (?:for|to)|ways to (?:save|invest|retire))\b/i;
const PITCH_RE = /\b(?:paying|pays?)\s+(?:up to\s+|over\s+|nearly\s+)?\d+(?:\.\d+)?%|\b\d+(?:\.\d+)?%[- ]dividend\b|\b\d+(?:\.\d+)?%[- ]yield(?:ing)?\s+(?:stocks?|reits?|etfs?|funds?|dividend)|\bin dividends\b|\bpassive income\b/i;
export function adviceKind(title) {
  const t = String(title || '');
  if (LISTICLE_RE.test(t) || BUY_RE.test(t)) return 'listicle';
  if (ADVICE_RE.test(t) || PITCH_RE.test(t)) return 'advice';
  return null;
}
const CELEB_RE = /\b(actress|actor|celebrity|kardashian|dating|wedding|engaged|red carpet|met gala|rodgers ex|magical weekend)\b/i;
// W4b: the macro/market allowlist — real instruments & macro terms only. Bare singular "stock" is
// gone (it fired on the idiom "stock up"); "stocks"/"stock market" stay. Added Fed/FOMC, Brent/WTI,
// Treasury/bond yields, earnings, GDP, S&P 500.
const MACRO_RE = /\b(fed|fomc|federal reserve|rate hike|interest rate|rate cut|inflation|cpi|ppi|stocks|stock market|s&p|s&p 500|nasdaq|dow|russell 2000|tariff|oil price|crude|brent|wti|gas price|henry hub|jobs report|unemployment|recession|yields?|treasury yield|bond market|earnings|gdp|jerome powell)\b/i;
// W4b: idioms that must NEVER count as market impact, even if a macro token grazes them.
const MARKET_IDIOM = /\b(stock(?:ing)?\s+up|in stock|out of stock|stock the shelves|stocking stuffer|laughing stock|livestock|rolling stock|stock photo|take stock)\b/i;
function isMarketImpact(t) { return isMacro(t) && !isMarketIdiom(t); }
// W4f: betting / DFS / affiliate-promo content (never a Top Story / hero / My Teams item).
export const BETTING_RE = /\b(sportsbook|sports betting|betting (?:promo|bonus|odds|site|app|guide)|promo code|bonus bet|free bet|best .{0,20}\bapps?\b|dfs|draftkings|fanduel|betmgm|caesars|parlay|same.game parlay|cheat sheet|picks? and parlays?|odds boost|wagering?)\b/i;
// Hard-news cue for the 'general' bucket (politics / world / economy / security / legal / disaster /
// health) — one combined test; a match lifts category weight to 1.0.
const HARD_NEWS = /\b(trump|biden|harris|congress|senate|white house|election|supreme court|doj|fbi|impeach|veto|ukraine|russia|israel|gaza|china|iran|nato|united nations|brexit|war|ceasefire|airstrike|fed|rate hike|inflation|recession|tariff|terror|attack|shooting|cyberattack|national security|pentagon|nuclear|missile|charged|indicted|arrested|convicted|sentenced|lawsuit|verdict|murder|homicide|fraud|probe|earthquake|hurricane|tornado|wildfire|flood|evacuat|explosion|collapse|derail|outbreak|pandemic|vaccine|cdc|fda|recall)\b/i;
// V2.6: Energy hub relevance. CB is in Houston — oil & gas, power/utilities and data-center energy
// stories are in-lane for the Energy vertical and earn hub weight even without an explicit keyword
// follow. ENERGY_HUB is the broad macro/commodity/power lane; ENERGY_PROJECT is a single named
// plant/project/deal (a story that needs real breadth, ≥3 outlets, before it may lead).
const ENERGY_HUB = /\b(oil|crude|natural gas|lng|gasoline|diesel|refinery|refining|pipeline|power grid|electric grid|ercot|grid operator|utility|utilities|power plant|nuclear|reactor|data center|data centre|hyperscaler|electricity|megawatt|gigawatt|petroleum|opec|shale|drilling|offshore wind|fuel cell|hydrogen|microgrid)\b/i;
const ENERGY_PROJECT = /\b(project|plant|facility|terminal|reactor|farm|field|mine|well|contract|deal|signs?|announce[sd]?|to build|breaks? ground|unveils?|inaugurat)/i;
// R76: each text pattern once per story text (a rebuild re-scores every story; the text never changed)
const once = re => memo1(t => re.test(t), 4000);
export const isHardText = once(HARD_NEWS);
const isCommerce = once(COMMERCE_RE), isObit = once(OBIT_RE), isRecap = once(RECAP_RE), isCelebText = once(CELEB_RE), isEnergyText = once(ENERGY_HUB), isMacro = once(MACRO_RE), isMarketIdiom = once(MARKET_IDIOM), isTexas = once(/\b(houston|texas|harris county|galveston)\b/i);
export const commerceText = t => isCommerce(String(t || '').toLowerCase());
function text(c) { return (((c && c.title) || '') + ' ' + ((c && c.desc) || '')).toLowerCase(); }

// Category weight (0–1). Uses the feed category first, then content cues for 'general'.
export function categoryWeight(cluster, ctx = {}) {
  const t = text(cluster);
  const cat = String((cluster && (cluster.cat || cluster._cat)) || ctx.cat || 'general').toLowerCase();
  if (isCommerce(t)) return 0;
  if (cat === 'sports') {
    const outlets = ctx._outletCount != null ? ctx._outletCount : realOutlets(cluster, { category: 'sports', repTitle: cluster && cluster.title }).size;
    if (ctx.followedHit || (ctx.isFinalOrChamp && outlets >= 6)) return 1.0;
    return 0.5;
  }
  if (/^(popculture|comedy|entertainment|culture)$/.test(cat) || isCelebText(t)) return 0.2;
  if (/^(business|finance|bloom|tech)$/.test(cat)) return 0.9;
  // general: hard-news cue → 1.0, else ordinary general news.
  return isHardText(t) || isMilitary(cluster && cluster.title) || deadly(cluster) ? 1.0 : 0.6;
}
// R141. WIDE_GROWS: the coverage part grows past 8 outlets. MILITARY_NEWS: force between or inside countries is hard news.
// CLEAR_LEAD: on Home the story clearly more outlets carry goes first.
export const WIDE_GROWS = true, MILITARY_NEWS = true, CLEAR_LEAD = true;
const FORCE = /\b(?:military|air|missile|drone|naval) ?strikes?\b|\b(?:launch|conduct|carr(?:y|ies) out|carried out|order)(?:s|es|ed)? (?:[\w-]+ ){0,3}strikes? (?:on|in|against)\b|\binva(?:des|ded|ding)\b|\btroops (?:enter|cross|storm|seize|advance|land|pour)/i;
const FORCE_AT = /\b[Ss]trikes on (?:the )?(?!(?:Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day|New Year|Christmas)[A-Z]|\b(?:U\.?S\.?|American|[A-Z]\w+(?:ian|ese|ish|eli)) [Ss]trikes [Ii]n [A-Z]|\b[Ii]nvasion [Oo]f [A-Z]|\b[Bb]omb(?:s|ed) [A-Z]/;
const NOT_FORCE = /\b(?:workers?|unions?|labou?r|nurses?|teachers?|doctors?|pilots?|drivers?|rail|transit|port|dock\w*|writers|actors|walkout|picket\w*|pay|wages?|hunger|general strike|lightning|baseball|pitch\w*|innings?|mlb|bowling|box office|movie|film|privacy|space|home|deal)\b/i;
export const isMilitary = memo1(t => { t = String(t || ''); return MILITARY_NEWS && (!!strikeOf(t) || (FORCE.test(t) || FORCE_AT.test(t)) && !NOT_FORCE.test(t)); });
// R144: a storm that killed people or put 100,000 in the dark, in the headline or in what the other outlets say of it
const deadly = x => !!x && [x, ...(x._clusterMembers || x._members || [])].some(m => m && deadlyStorm(String(m.title || '')));
const hardNews = x => !/^sports$/.test(x.cat || '') && categoryWeight({ title: x.title, cat: x.cat }, {}) >= 0.9 && (isMilitary(x.title) || deadly(x) || isHardText(String(x.title).toLowerCase()));

// V2.1b: pick the HERO by IMPORTANCE, not by whether it has an image. Groups items into clusters by
// storyKey, scores each cluster, and returns the highest-importance cluster whose lead is ≤ withinH
// (24h) old — relaxing the age window only when fewer than `minCandidates` fresh clusters exist. An
// image NEVER changes the rank; the winning cluster adopts a usable image from ANY of its members
// (so a text-only lead still shows a sibling's photo), and `hasImage` tells the caller to render a
// TEXT hero when none is usable. Pure, unit-tested (hero-importance-v2.test.mjs). ctx is importanceScore's.
// AV.2 J1b: a representative's real members (nested clusters + same-title copies), itself included.
export function expandMembers(a) {
  const out = []; const seen = new Set();
  const walk = (x, d) => { if (!x || d > 3 || seen.has(x)) return; seen.add(x);
    const kids = (x._clusterMembers && x._clusterMembers.length) ? x._clusterMembers : null;
    if (kids) { for (const m of kids) if (m !== x) walk(m, d + 1); } else out.push(x); // a rep is a copy of one of its members
    for (const dd of x._dups || []) walk(dd, d + 1); };
  walk(a, 0);
  return out.length ? out : [a];
}
// R7: ONE breadth per story. The hero card printed "5 sources" (all member families, no lane purity),
// "4 outlets covering" (importance parts) and "2 outlets · Full coverage" (distinct source strings in
// the original cluster) on one card. Every label now renders from this value: the SAME-LANE outlet
// families (realOutlets — the count importance scores on), from the story's merged members when known.
// Returns { n, families: [names] }. Memoised on the object (`_breadth`) so it is computed once.
// R15: clusterBreadth is THE breadth function — importance[].components.outlets (via importanceScore →
// realOutlets), breaking[].detail.outlets, labelCounts, every card label and the score all read it.
// `members` = ALL of the story's members (nested clusters + same-title copies expanded).
export function clusterBreadth(members, { category, repTitle } = {}) {
  const all = []; const seen = new Set();
  for (const m of members || []) for (const x of expandMembers(m)) if (x && !seen.has(x)) { seen.add(x); all.push(x); }
  const fams = realOutlets({ title: repTitle, _clusterMembers: all }, { category, repTitle });
  return { n: fams.size, families: [...fams.keys()] };
}
export function storyBreadth(a) {
  if (!a) return { n: 0, families: [] };
  if (a._breadth && typeof a._breadth.n === 'number') return a._breadth;
  const mem = (a._members && a._members.length) ? a._members : expandMembers(a);
  const fams = realOutlets({ title: a.title, _clusterMembers: mem }, { category: a.cat, repTitle: a.title });
  const own = outletFamily(a.source, a.title);
  if (!fams.size && own) fams.set(own, 0.3); // a lone story is still one outlet
  const b = { n: fams.size, families: [...fams.keys()] };
  try { Object.defineProperty(a, '_breadth', { value: b, enumerable: false, configurable: true, writable: true }); } catch { /* frozen */ }
  return b;
}
// Distinct CORE outlet families among a cluster's members.
export function coreFamilies(members) {
  const s = new Set();
  for (const m of members || []) if (rankOf(m && m.source) === 'core') { const f = outletFamily(m.source, m.title); if (f) s.add(f); }
  return s.size;
}

export function pickHero(items, ctx, opts) { return drain(pickHeroGen(items, ctx, opts)); }
export function* pickHeroGen(items, ctx = {}, { storyKey, usableImage, now = Date.now(), withinH = 24, minCandidates = 5 } = {}) {
  if (typeof storyKey !== 'function' || !Array.isArray(items) || !items.length) return null;
  const usable = typeof usableImage === 'function' ? usableImage : (u => !!u);
  const by = new Map();
  let _n = 0;
  for (const a of items) {
    if (++_n % 8 === 0) yield;
    const k = storyKey(a);
    let c = by.get(k);
    if (!c) { c = { key: k, rep: a, members: [], img: null }; by.set(k, c); }
    // AV.2 J1b (D2): the items are cluster REPRESENTATIVES — expand their real members (nested
    // _clusterMembers + same-title _dups). Before, each candidate carried only itself, so every story
    // scored breadth for ONE outlet and a 1-outlet story could out-rank a 7-outlet one.
    for (const m of expandMembers(a)) {
      c.members.push({ source: m.source, pubDate: m.pubDate, cat: m.cat || a.cat, title: m.title, link: m.link, _opinion: m._opinion, o: m });
      if (!c.img && usable(m.img)) c.img = m.img; // adopt a usable image from any member (image ≠ rank)
    }
  }
  const clusters = [];
  for (const c of by.values()) {
    if (++_n % 3 === 0) yield;
    const imp = importanceScore({ title: c.rep.title, desc: c.rep.desc, cat: c.rep.cat, pubDate: c.rep.pubDate, _clusterMembers: c.members }, ctx);
    const lead = c.members.reduce((best, m) => { const t = new Date(m.pubDate).getTime(); return Number.isFinite(t) && t > best ? t : best; }, 0) || now;
    clusters.push({ c, score: imp.score, ageH: Math.max(0, (now - lead) / 3_600_000) });
  }
  const fresh = clusters.filter(x => x.ageH <= withinH);
  const pool = fresh.length >= minCandidates ? fresh : clusters; // only reach past 24h if too few fresh
  pool.sort((a, b) => b.score - a.score || a.ageH - b.ageH);
  // R83: entries about ONE event are joined before anything is chosen; the group's best news headline leads it.
  const skipped = [], all = pool.map(x => ({ title: String(x.c.rep.title || ''), cat: x.c.rep.cat, members: x.c.members }));
  for (const g of yield* joinEntriesGen(all, { top: 30 })) {
    if (g.idx[0] >= 30) break; yield; if (!needsSettle(g.idx.map(i => all[i]))) continue; // nothing to join, nothing to re-lead
    const xs = g.idx.map(i => pool[i]), x = xs[0], was = x.c.rep, many = xs.length > 1, st = settle(g.idx.map(i => all[i]));
    if (!many && !st.lead) continue;
    yield; const { members } = st, lead = st.lead ? st.lead.o : was, gal = xs.map(y => y.c.rep).find(r => r !== lead && formatOf(r.title));
    const rep = { ...was, ...lead, cat: lead.cat || was.cat, _clusterMembers: members.map(m => m.o), _dups: undefined, _merged: many, ...(gal ? { _gallery: gal } : null) };
    const imp = importanceScore({ title: lead.title, desc: lead.desc, cat: rep.cat, pubDate: lead.pubDate, _clusterMembers: members, _hard: st.hard }, ctx);
    x.score = Math.max(imp.score, ...xs.map(y => y.score)); x.ageH = Math.min(...xs.map(y => y.ageH)); x.passed = st.passed;
    x.c = { ...x.c, img: usable(lead.img) ? lead.img : (xs.find(y => y.c.img) || x).c.img, members, rep };
    for (const y of xs.slice(1)) y.gone = true;
  }
  { const live = pool.filter(x => !x.gone); pool.splice(0, pool.length, ...live); }
  pool.sort((a, b) => b.score - a.score || a.ageH - b.ageH);
  let win = pool[0];
  if (!win) return null;
  // AV.2 J1b (D2 breadth floor): a cluster with ≥5 CORE outlet families and ≤2h old beats any story
  // carried by a single family, whatever their scores — the hero is never a lone outlet's piece while
  // a story the whole press corps is on sits elsewhere.
  if (realOutlets({ _clusterMembers: win.c.members }, { category: win.c.rep && win.c.rep.cat }).size <= 1) {
    const floor = []; for (const x of pool) { if (++_n % 8 === 0) yield; if (x.ageH <= 2 && coreFamilies(x.c.members) >= 5) floor.push(x); }
    if (floor.length) { floor.sort((a, b) => b.score - a.score || a.ageH - b.ageH); win = floor[0]; }
  }
  // W4e: slot-1 freshness. If the top-scoring cluster is >12h old and a ≥3-real-outlet SERIOUS cluster
  // ≤3h old exists, the fresh one takes slot 1 (a day-old story must not hold the hero over a fresh,
  // widely-covered serious story). "Serious" = categoryWeight ≥ 0.6 (excludes soft/opinion verticals).
  if (win.ageH > 12) {
    const freshStrong = pool.filter(x => x.ageH <= 3
      && realOutlets({ _clusterMembers: x.c.members }, { category: x.c.rep && x.c.rep.cat }).size >= 3
      && categoryWeight({ title: x.c.rep.title, desc: x.c.rep.desc, cat: x.c.rep.cat }, ctx) >= 0.6);
    if (freshStrong.length) { freshStrong.sort((a, b) => b.score - a.score || a.ageH - b.ageH); win = freshStrong[0]; }
  }
  // R109: a gallery, retrospective, show, stock tip or any other soft form leads only a page that has no news story at all.
  const famN = x => familySet(x.c.members).size, soft = x => softOf(x.c.rep, famN(x)) || (filler(x.c.rep.title) && 'filler'), kind = soft(win); // R83: retrospectives, reactions and service pieces too
  if (kind) {
    const outletsOf = x => realOutlets({ _clusterMembers: x.c.members }, { category: x.c.rep && x.c.rep.cat }).size;
    const news = pool.filter(x => !soft(x));
    const next = news.find(x => sharesName(x.c.rep.title, win.c.rep.title)) || news[0];
    if (next) {
      const g = win.c.rep, same = sharesName(next.c.rep.title, g.title);
      skipped.push({ title: String(g.title).slice(0, 90), reason: `format:${kind}: ${outletsOf(win)} outlets, the news story has ${outletsOf(next)}${same ? ' (same subject, linked as related)' : ''}` });
      win = { ...next, c: { ...next.c, rep: same ? { ...next.c.rep, _gallery: g } : next.c.rep } };
    }
  }
  { const rep = win.c.rep, l = named(rep, win.c.members.map(m => m.o || m), m => !softOf(m) && m.link); if (l !== rep) win = { ...win, c: { ...win.c, rep: { ...rep, title: l.title, link: l.link, source: l.source, desc: l.desc, pubDate: l.pubDate || rep.pubDate } } }; } // R124
  skipped.push(...win.passed || []);
  const n = storyBreadth(win.c.rep).n, why = `${n} outlet${n === 1 ? '' : 's'} covering · ${skipped.length ? 'best news story' : kind ? `${kind}, no news story on this page` : 'top importance'}, score ${Math.round(win.score)}`;
  return { hero: { ...win.c.rep, img: win.c.img || win.c.rep.img }, key: win.c.key, score: win.score, hasImage: usable(win.c.img), why, skipped };
}

// R101: slot 1 is the highest SHOWN score, judged after same-event entries are joined (the hero used to be picked
// before, so an entry under it could grow past it). The rules that already guard slot 1 still hold; a higher score
// they pass over is named in _heroSkipped with its score.
// R109: a category's Top Stories. Soft forms are out (unless the page has nothing else); a story two outlets carry goes
// above a one-outlet story that is not more than six hours newer.
const wideOf = x => (x._impParts || {}).outlets || 1, agedMs = (x, now) => Math.min(...(x._members || [x]).map(m => now - new Date(m.pubDate) || 0)), SIMILAR = 216e5;
const outranks = (m, s, now) => wideOf(m) > 1 && wideOf(s) < 2 && agedMs(m, now) - agedMs(s, now) <= SIMILAR;
// R123: the editor's lead / minor, on rows that carry { importance, _impParts }
export const nudgeRows = rows => { if (!anyLabels()) return rows; const out = rows.map(r => ({ ...r })); return nudge(out, r => ({ score: r.importance, outlets: wideOf(r) }), (r, to) => { r.importance = to; }); };
// a title that names a thing and says nothing happened, from one outlet, does not lead while the page has a story that does
const labelOnly = x => wideOf(x) < 2 && isLabel(x.title);
export function newsFirst(rows, now = Date.now()) {
  rows = nudgeRows(rows); // R123
  const own = rows.filter(x => !softOf(x)), wait = own.filter(x => filler(x.title)), news = wait.length < own.length ? own.filter(x => !wait.includes(x)) : own, out = []; // R171
  for (const x of (news.length ? news : rows).sort((a, b) => b.importance - a.importance)) { let i = out.length; while (i && outranks(x, out[i - 1], now)) i--; out.splice(i, 0, x); }
  const i = out.findIndex(x => !labelOnly(x)); if (i > 0) out.unshift(...out.splice(i, 1));
  if (news !== own && out.length < 6) out.push(...wait.slice(0, 6 - out.length)); // no page gets shorter
  return out;
}
// x moves to slot 1; the lead it passes, and every higher score, is named in the report with the reason
export function takesLead(rows, x, why, was = rows[0]) {
  const rest = rows.filter(r => r !== x), over = rest.filter(r => r === was || Math.round(r.importance) > Math.round(x.importance));
  return [{ ...x, _heroSkipped: [...(was._heroSkipped || []), ...over.map(r => ({ title: r.title.slice(0, 90), reason: `score ${Math.round(r.importance)}, ${why(r)}` }))] }, ...rest];
}
// R141: a hard news story ten or more outlets carry, three more than the lead, and still moving, goes first whatever the
// keyword points say. Sports, culture, soft forms and labels never do.
function clearLead(rows, now) {
  const h = rows[0]; if (!CLEAR_LEAD || !h) return rows;
  const x = rows.slice(1).filter(r => wideOf(r) >= 10 && wideOf(r) >= wideOf(h) + 3 && agedMs(r, now) < 432e5 && !softOf(r) && !labelOnly(r) && hardNews(r) && !isSportsContent(r)).sort((a, b) => wideOf(b) - wideOf(a) || b.importance - a.importance)[0];
  return x ? takesLead(rows, x, r => `${wideOf(r)} outlets, the lead has ${wideOf(x)}`) : rows;
}
// R149: on Home, the Morning five and Full day, hard news four or more outlets carry, with a report under twelve hours old, stands above
// what one or two outlets carry, whatever the keyword points say. Slot 1 (`from` = 1) keeps its own rule. `of`: a row as a story.
const SHOW_BIZ = /\b(?:box office|movies?|films?|albums?|concerts?|premieres?|trailers?|sequels?|netflix)\b/i;
const notSoft = r => !filler(r.title) && !SHOW_BIZ.test(r.title) && !softOf(r) && !background(r.title) && !labelOnly(r) && !isSportsContent(r) && !isCelebText(r.title.toLowerCase());
export const hardWide = (r, event) => wideOf(r) >= 4 && notSoft(r) && (hardNews(r) || !!event && categoryWeight(r, {}) >= 0.6); // R152: or the caller knows it for an event
export const wideNews = (r, now) => now - newsAt(r._members || [r]) < 432e5 && hardWide(r);
export function wideFirst(rows, now = Date.now(), from = 1, of = r => r) {
  if (!WIDE_FIRST) return rows; const out = [...rows];
  let last = out.length - 1; while (last >= from && !wideNews(of(out[last]), now)) last--;
  // a story three outlets carry that stood above one of these keeps its place above it; a soft one gains nothing
  for (let i = from; i <= last; i++) { const s = of(out[i]); if (wideOf(s) > 2 && notSoft(s)) { const j = out.findIndex((r, k) => k >= from && k < i && wideOf(of(r)) < 3); if (j >= 0) out.splice(j, 0, ...out.splice(i, 1)); } }
  return out;
}
export function leadFirst(rows, now = Date.now(), { home = false } = {}) { rows = byScore(rows, now, home); return home ? clearLead(rows, now) : rows; }
function byScore(rows, now, home) {
  const h = rows[0], up = rows.filter(x => Math.round(x.importance) > Math.round(h.importance)).sort((a, b) => b.importance - a.importance); if (!up.length) return rows;
  const ms = x => x._members || [x], age = x => Math.min(...ms(x).map(m => (now - new Date(m.pubDate)) / 36e5 || 0)), wide = x => (x._impParts || {}).outlets || 1, _heroSkipped = [];
  for (const x of up) {
    const f = softOf(x) || (filler(x.title) && 'filler'), no = f ? `format:${f}` : labelOnly(x) && !labelOnly(h) ? 'says nothing happened' : outranks(h, x, now) || (home && wide(x) < 2 && wide(h) > 2) ? `one outlet, the lead has ${wide(h)}` : wide(x) < 2 && age(h) <= 2 && coreFamilies(ms(h)) >= 5 ? 'one outlet, 5+ core outlets have the lead' : age(x) > 12 && age(h) <= 3 && wide(h) > 2 ? 'over 12 h old, the lead is fresh' : '';
    if (!no) return [{ ...x, _heroSkipped }, ...rows.filter(r => r !== x)];
    _heroSkipped.push({ title: x.title.slice(0, 90), reason: `score ${Math.round(x.importance)}, ${no}` });
  }
  return [{ ...h, _heroSkipped: [...(h._heroSkipped || []), ..._heroSkipped] }, ...rows.slice(1)];
}

// U4c: "why it matters" — turn a score's `parts` into ONE short reason, for the chip on a Top
// Story. Picks the single most salient driver; returns null when nothing is strong enough (never a
// weak/filler chip). Pure, unit-tested (importance-u1.test.mjs).
export function whyItMatters(parts) {
  if (!parts) return null;
  const { breadth = 0, category = 0, hub = 0, market = 0, velocity = 0, outlets = 0 } = parts;
  if (parts.merged && outlets >= 3) return `${outlets} outlets covering`; // R83: a joined event says how wide it is
  if (market >= 15) return 'Market-moving';
  if (hub >= 20) return 'In your lanes';
  if (outlets >= 6) return `${outlets} outlets covering`;
  if (velocity >= 8) return 'Developing fast';
  if (outlets >= 3) return `${outlets} outlets covering`;
  if (category >= 15 && breadth >= 20) return 'Major story';
  return null;
}

// ── The score.
// ctx: { now, marketTrigger (bool), lanes[], keywords[], followedTeams[], houstonHit(bool),
//        followedHit(bool), isFinalOrChamp(bool), cat }
const _kwOf = new WeakMap(); // R76: the lower-cased keyword list, once per ranking pass
function keywordsOf(ctx) {
  const key = ctx.keywords || ctx.lanes; if (!key) return []; const c = _kwOf.get(key); if (c && c.lanes === ctx.lanes && c.n === key.length) return c.v;
  const v = [...(ctx.keywords || []), ...(ctx.lanes || [])].map(s => String(s).toLowerCase()).filter(k => k.length > 2); _kwOf.set(key, { lanes: ctx.lanes, n: key.length, v }); return v;
}
export function importanceScore(cluster, ctx = {}) {
  const now = ctx.now || Date.now();
  const category = String((cluster && (cluster.cat || cluster._cat)) || ctx.cat || 'general').toLowerCase();
  const t = text(cluster);
  const mems = members(cluster);
  const outlets = realOutlets(cluster, { category, repTitle: cluster && cluster.title });
  const outletCount = outlets.size;
  const weighted = [...outlets.values()].reduce((a, b) => a + b, 0);

  // Breadth (35): log-scaled weighted distinct real publishers (≈8 weighted → full).
  // R141: past 8 it keeps growing, slower, up to 20 — 14 outlets is a bigger story than 11.
  const breadth = 35 * Math.min(1, Math.log2(1 + weighted) / Math.log2(9)) + (WIDE_GROWS && weighted > 8 ? 10 * Math.min(1, Math.log2(weighted / 8) / Math.log2(2.5)) : 0);

  // Category (15).
  const catW = cluster && cluster._hard ? 1 : categoryWeight(cluster, { ...ctx, _outletCount: outletCount });
  const category15 = 15 * catW;

  // Hub relevance (20): lanes / keywords / followed teams / Houston-Texas.
  const kwHit = keywordsOf(ctx).some(k => t.includes(k));
  // R37: the MY TEAMS bonus needs a VERIFIED subject match in the TITLE (not "Kentucky Christian")
  const teamHit = (ctx.followedTeams || []).some(tm => tm && typeof tm === 'object' ? !!teamMatchEvidence(cluster && cluster.title, tm) : (String(tm || '').length > 2 && t.includes(String(tm).toLowerCase())));
  const houstonHit = !!ctx.houstonHit || isTexas(t);
  // V2.6: on the Energy vertical (and the business/finance families that carry energy), an oil/gas/
  // power/data-center story is in-lane by domain, so it earns hub weight even without a keyword follow.
  const energyCat = /^(bloom|energy|business|finance)$/.test(category);
  const energyHub = energyCat && isEnergyText(t);
  let hub = 0;
  if (ctx.cat !== 'sports' && isPreview(cluster)) hub = 0; // R145: following Clemson does not make its bowl preview News
  else if (teamHit) hub = 20; else if ((kwHit || energyHub) && houstonHit) hub = 20; else if (kwHit || houstonHit || energyHub) hub = 13;

  // Market impact (15): only when a market-move trigger is active and the story is macro.
  // W4b: +15 only for a genuine market-impact story (allowlisted instrument/macro term, never an idiom).
  // X5.5a: live session → +15; RECAP (overnight/weekend, ctx.marketRecap) → capped at +5 so a stale
  // move can't inflate a day-old macro story over fresh hard news.
  const market = (ctx.marketTrigger && isMarketImpact(t)) ? (ctx.marketRecap ? 5 : 15) : 0;

  // Velocity (10): distinct real outlets whose item landed in the last 60 min.
  const recentOutlets = new Set();
  for (const m of mems) { const s = String((m && m.source) || '').trim(); if (!s || isAggregatorSource(s)) continue; const ts = new Date(m && m.pubDate).getTime(); if (Number.isFinite(ts) && now - ts <= 60 * 60e3) recentOutlets.add(s.toLowerCase()); }
  const velocity = 10 * Math.min(1, recentOutlets.size / 4);

  // Recency (≤15): gentle decay, half-life 6h. Capped so it can't outweigh breadth.
  const lead = newsAt(mems) || new Date(cluster && cluster.pubDate).getTime() || now;
  const ageH = Math.max(0, (now - lead) / 3_600_000);
  let recency = 15 * Math.pow(0.5, ageH / 6);
  // V2.2: on a market-DOMINANT day the market-impact clusters don't decay out of the lead while the
  // move is fresh — their recency floors at 80% of max, so a 5–6h-old "S&P sinks 2.9%" stays above a
  // fresh soft story until the next session resets the quotes.
  // W4a: the floor NEVER applies to an item older than 18h, and only while the move is live
  // (ctx.marketDominant is computed from live quotes, so it clears at the next regular session open
  // when the quotes reset). So a 26h-old macro item decays normally and can't hold the lead overnight.
  // X5.5a: the floor only holds for ≤6h (was 18) and only while the market is DOMINANT — and
  // marketDominant is now forced off outside the regular session, so recap days get no floor at all.
  if (ctx.marketDominant && isMarketImpact(t) && ageH <= 6) recency = Math.max(recency, 0.8 * 15);

  // Penalties.
  let penalty = 0; const pen = [];
  const isTier1 = [...outlets.values()].some(w => w >= 1.0);
  if (outletCount <= 1 && !isTier1) { penalty += 25; pen.push('single-outlet'); }
  // R33: never on a story ≥3 core/wire outlets carry, nor on a Breaking item
  if (isCommerce(t) && !(cluster && cluster._breaking) && coreFamilies(mems) < 3) { penalty += 50; pen.push('commerce'); }
  if ((isObit(t) || isRecap(t)) && outletCount < 2) { penalty += 20; pen.push('obit/recap-single'); }
  // V2.6: a small single-PROJECT energy story (a named plant/project/deal, not a commodity/market
  // macro) needs ≥3 outlets to lead — one wire picking up a foreign project announcement must not top
  // the Energy hero on thin coverage. Does not touch oil/gas/power macro moves (those are the lane).
  if (/^(bloom|energy)$/.test(category) && ENERGY_PROJECT.test(t) && !MACRO_RE.test(t) && outletCount < 3) { penalty += 22; pen.push('energy-single-project'); }
  // W4f: betting / DFS / affiliate content is deprioritised hard (−40) so it stays in the full list but
  // never leads Top Stories, the hero or My Teams.
  if (BETTING_RE.test(t)) { penalty += 40; pen.push('betting-affiliate'); }
  // AV.2 J1b (D2): a transcript / full-interview page is source material, not the story — it ranks
  // down unless ≥3 outlet families carry it ("Transcript: Neel Kashkari …" led Top Stories alone).
  if (TRANSCRIPT_RE.test(t) && outletCount < 3) { penalty += 25; pen.push('transcript'); }
  if (ctx.duplicate) { penalty += 50; pen.push('duplicate'); }
  // R13: in market RECAP mode (overnight / weekend) the business hero is hard market news, not an
  // investing pitch — a Motley Fool "…Paying Up to 11% in Dividends" led Business on a weekend.
  if (ctx.marketRecap && /^(business|finance|bloom)$/.test(category) && adviceKind(cluster && cluster.title)) { penalty += 20; pen.push('advice-in-recap'); }

  const R = Math.round;
  const raw = breadth + category15 + hub + market + velocity + recency - penalty;
  return {
    score: Math.max(0, Math.min(100, R(raw))),
    parts: { breadth: R(breadth), category: R(category15), hub, market, velocity: R(velocity), recency: R(recency), penalties: penalty, pen, outlets: outletCount },
  };
}

// R35: COUNT AUTHORITY. Every surface that shows or reports a story's outlet count — importance[],
// Breaking, mergedEvents[], the card/row ladder — reads countOutlets(). The Top Stories pass registers
// each story's FINAL (merged) count against every member link; a surface holding any of those links
// reads the registered number instead of re-counting its own (different) member set. Unregistered
// stories fall back to the one breadth function (storyBreadth / clusterBreadth).
const COUNT_REG = new Map();
export function registerCount(members, n) { if (!Number.isFinite(n)) return; for (const m of members || []) if (m && m.link) COUNT_REG.set(m.link, n); }
export function registeredCount(itemOrLinks) {
  const links = Array.isArray(itemOrLinks) ? itemOrLinks : [itemOrLinks && itemOrLinks.link, ...((itemOrLinks && (itemOrLinks._members || itemOrLinks._clusterMembers)) || []).map(m => m && m.link)];
  for (const l of links) if (l && COUNT_REG.has(l)) return COUNT_REG.get(l);
  return null;
}
export function countOutlets(a) { const r = registeredCount(a); return r != null ? r : storyBreadth(a).n; }
export function __resetCounts() { COUNT_REG.clear(); }
// R52: Breaking reads the ONE count authority. Breaking qualified at the app root BEFORE the page
// registered its Top Stories counts, so its row text (its own outletCount), detail.outlets (breadth)
// and breakingRaw.outlets (_clusterSources.length, capped at 8) were three different numbers. Call this
// AFTER registration: every Breaking item gets n = countOutlets(cluster), its "N outlets" text is
// rewritten to n, and a Breaking-only cluster registers n so every later label reads the same number.
export function unifyBreakingCounts(items) {
  const out = [];
  for (const b of items || []) {
    if (!b) continue;
    const members = b._clusterMembers || b._members || [b];
    const n = countOutlets({ ...b, _members: members });
    if (registeredCount({ ...b, _members: members }) == null) registerCount(members.concat([b]), n);
    b._breakingOutlets = n;
    if (typeof b._breakingWhy === 'string') b._breakingWhy = b._breakingWhy.replace(/^\d+ outlets/, `${n} outlets`);
    out.push(n);
  }
  return out;
}


export { formatOf, sharesName } from './formats.js';
