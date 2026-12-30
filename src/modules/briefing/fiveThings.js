// R11 — deterministic Briefing (pure, node-testable). Live: the Briefing showed the Prince William/
// Kate card twice and "Anthropic to block Claude…" twice (CNBC Top News + CNBC Tech), and led News
// with "Madison Avenue is Manhattan's most supercharged development corridor" on a day with Hezbollah
// and Senate stories — because each section was first-N-by-recency per category with a per-category
// title key. Here: (1) ONE cluster pass across every category → a story appears once; (2) ranked by the
// same importance score as Top Stories (not recency); (3) "5 things" needs no AI at all.
import { drain } from '../perf/sliced.js';
import { clusterStoriesGen, onePerClusterGen } from '../clustering/index.js';
import { importanceScore, storyBreadth, wideFirst, hardWide } from '../importance/index.js';
import { linkVia } from '../top-stories/event.js'; // R54 (6): distinct EVENTS, same matcher as merging
import { isPromoItem, isJunkTitle } from '../breaking/index.js';
import { saidNews, nudge } from '../editor/labels.js'; // R123
import { headlineQuality } from '../top-headlines/select.js';
import { joinEntriesGen, settle, softForm, softOf, leadOf } from '../top-stories/entries.js'; // R108
import { adviceKind, commerceText } from '../importance/index.js';
import { limit, MAX, kindOf } from '../subject/index.js'; // R142
import { hasVerb } from './check.js';
import { isSportsContent } from '../lanes/index.js'; // R116.2: sports by what it says, not by its feed

// R108: what may be a briefing story at all, in every type. A statistics page names a number series and says nothing
// happened ("US natural gas storage"); a short title with no verb is a label unless three outlets carry it.
const SERIES = /\b(storage|inventor(?:y|ies)|prices?|production|consumption|statistics|stats|data|index|rates?|rig count|outlook|figures|balances|imports|exports|futures|yields|calendar|dashboard|tracker|monitor)(?: (?:report|summary|table|by (?:state|country|region|month)))?\s*$/i;
// Fantasy advice, betting lines, outfits and arrivals, all-time rankings: never a briefing story, in any type. A law about
// betting, a record high and tourist arrivals are news and stay.
const FILLER = [
  ['fantasy', /\bfantasy (?:football|baseball|basketball|hockey|golf|rankings?|plays?|line-?ups?|advice|picks|waivers?|start|flex)\b|\b(?:dfs|cash game plays|waiver wire|start (?:'em|or sit)|sit 'em|superflex)\b/i],
  ['betting', /\b(?:best bets?|parlays?|player props?|prop bets?|moneyline|over\/under|promo code|expert picks|against the spread)\b|\bodds\b.{0,30}\b(?:lines?|spreads?|picks?|predictions?)\b|\b(?:lines?|spreads?|picks?|predictions?(?! markets?))\b.{0,30}\bodds\b|\bpicks (?:and|&) predictions?\b|\bvs?\.? .{2,60}\b(?:predictions?|picks|odds|betting)\b|\bbetting (?:lines?|picks?|tips?|guide|preview|odds|trends)\b/i],
  ['outfits', /\b(?:top|best|pre-?game|player|tunnel|game ?day|star|celebrity) arrivals\b|\b(?:best|worst)[- ]dressed\b|\b(?:red carpet|tunnel|pre-?game) (?:looks|fits?|fashion|outfits?)\b|\b(?:day|game|holiday|pre-?game) (?:drip|fits|outfits?)\b|\boutfits\s*$/i],
  ['highlight reel', /\b(?:nfl|nba|wnba|mlb|nhl|mls|week \d+|full|game|match)\b.{0,24}\bhighlights\b\s*(?:$|[:|–—-])/i],
  ['all-time ranking', /^(?:the )?(?:ranking|ranked|top \d+|\d+ |best|greatest|every)\b.{0,80}\b(?:all[- ]time|in history)\b|\ball[- ]time (?:\w+ ){0,3}(?:rankings?|ranked|top \d+)\b|\ball[- ]time list\b|\bgreatest \w+ ever\b/i],
];
export const fillerForm = t => { const s = String(t || '').replace(/[‘’]/g, "'"); for (const [k, re] of FILLER) if (re.test(s)) return k; return null; };
// a headline, or the whole article: then an address under /opinion/ counts too (R116.3)
export const notAStory = (a, outlets = 1) => { const title = typeof a === 'string' ? a : String((a && a.title) || ''); return (typeof a === 'string' ? softForm(a) : softOf(a, outlets)) || (typeof a !== 'string' && saidNews(a) ? null : fillerForm(title) || headlineQuality(title) || adviceKind(title) || (commerceText(title) ? 'shopping' : null) || (hasVerb(title) ? null : SERIES.test(title) ? 'statistics' : outlets < 3 && String(title).trim().split(/\s+/).length < 4 ? 'label' : null)); };

const H = 3600e3;
const fresh = (a, now, maxH) => { const t = new Date(a && a.pubDate).getTime(); return Number.isFinite(t) && now - t <= maxH * H && t - now <= 10 * 60e3; };

// Every story once, scored. opts.exclude: category ids left out (comedy …). Returns
// [{ item, cat, score, members }] in importance order.
export function rankBriefing(arts, opts) { return drain(rankBriefingGen(arts, opts)); }
export function* rankBriefingGen(arts, { // R68/R70: sliced
  exclude = [], now = Date.now(), maxH = 24, ctx = {} } = {}) {
  const flat = []; let _f = 0;
  for (const [cat, list] of Object.entries(arts || {})) {
    if (exclude.includes(cat)) continue;
    for (const a of list || []) if ((++_f % 40 === 0 && (yield), true) && a && a.title && a.link && !isPromoItem(a) && !isJunkTitle(a) && fresh(a, now, maxH)) flat.push({ ...a, cat: a.cat || cat });
  }
  const out = [], scored = (item, cat, members) => ({ item, cat, score: importanceScore({ title: item.title, desc: item.desc, cat, pubDate: item.pubDate, _clusterMembers: members }, { ...ctx, now, cat }).score, members });
  yield; let _n = 0;
  for (const c of yield* clusterStoriesGen(flat)) {
    if (++_n % 15 === 0) yield;
    const members = c._clusterMembers || [c], wide = c._clusterSize || 1;
    let item = c; if (notAStory(c, wide)) { const good = members.filter(m => !notAStory(m, wide)); if (!good.length) continue; item = leadOf(good) || good[0]; } // the news headline leads, or nothing does
    out.push(scored(item, c.cat, members));
  }
  nudge(out, r => ({ score: r.score, outlets: outletsOfRow(r) }), (r, to) => { r.score = to; }, r => r.item);
  const order = (x, y) => (y.score - x.score) || (new Date(y.item.pubDate) - new Date(x.item.pubDate)); out.sort(order);
  // R108: the same-event join Home does before it gives out slots (R98): one storm, one truce
  const all = out.map(r => ({ title: r.item.title, cat: r.cat, pubDate: r.item.pubDate, members: r.members })), gone = new Set();
  for (const g of yield* joinEntriesGen(all)) {
    if (g.idx.length < 2) continue; yield;
    const xs = g.idx.map(i => out[i]), { members, lead } = settle(g.idx.map(i => all[i])), n = scored(lead && !notAStory(lead, 3) ? lead : xs[0].item, xs[0].cat, members);
    Object.assign(xs[0], n, { score: Math.max(n.score, ...xs.map(x => x.score)) }); for (const x of xs.slice(1)) gone.add(x);
  }
  if (gone.size) { const live = out.filter(r => !gone.has(r)); out.splice(0, out.length, ...live); out.sort(order); }
  // belt-and-braces: a near-identical headline that escaped clustering (6 h window) still shows once
  const kept = new Set(yield* onePerClusterGen(out.map(r => r.item)));
  return out.filter(r => kept.has(r.item));
}

// "The Briefing": the 5 most important stories across every category. Deterministic — renders with no AI.
export function fiveThings(arts, opts = {}) { return pickFive(rankBriefing(arts, opts)); }
export function* fiveThingsGen(arts, opts = {}) { return yield* pickFiveGen(yield* rankBriefingGen(arts, opts)); }

// R54 (6): the five must be the day's corroborated stories. Live they were Trump Accounts (8 outlets) +
// four single-outlet items (ESPN NBA, BBC, Data Center Frontier, On3 Recruiting) while 3-outlet
// Netanyahu/Hormuz and Starship stories were Breaking. Rule: slots 1–3 need ≥3 outlets, 4–5 need ≥2;
// at most ONE sports item; never a single-outlet story; five DISTINCT events (linkVia).
// R108: ≤4 News, ≤2 from any other category (the old "≤2 per category" kept real News out for a sports quote). A fifth
// News story gives up its slot only to a story of another category that scores within 10 points of it.
export const NEWS_MAX = 4, OTHER_MAX = 2, GIVE_WAY = 10, SPORTS_OUTLETS = 5;
// Fewer than five qualify → fewer render (never padded with single-source items).
export const FIVE_MIN_OUTLETS = [3, 3, 3, 2, 2];
export const outletsOfRow = r => (r && Number.isFinite(r.outlets)) ? r.outlets : storyBreadth({ ...(r && r.item), _members: (r && r.members) || [] }).n;
// R149: hard news four outlets carry above what one or two carry, below the first place, unless the subject limit put
// another row there than the one that led (`was`)
const asStory = r => ({ ...r.item, cat: r.cat, _members: r.members, _impParts: { outlets: outletsOfRow(r) } });
export const wide = (rows, now = Date.now(), was = rows) => wideFirst(rows, now, rows[0] === was[0] ? 1 : 0, asStory);
// R152: a sports story takes a place in the five only when no hard news story four outlets carry is waiting for one
export const NEWS_WAITS = true;
const EVENTS = /^(?:war|crash|fire|quake|storm|shooting|outbreak|court)$/, hard = r => hardWide(asStory(r), EVENTS.test(kindOf(String(r.item.title)) || '')); // "fighter jets collide" is a crash, whatever words the score knows
export const isSport = r => isSportsContent(r.cat === 'sports' ? r : r.item);
export const asEventRow = r => ({ title: r.item.title, cat: r.cat, source: r.item.source, pubDate: r.item.pubDate, members: (r.members || []).map(m => ({ link: m.link, title: m.title, source: m.source })) });
export function pickFive(ranked) { return drain(pickFiveGen(ranked)); }
// R142: two of the five at most are about one subject; it gets a place back only when nothing else fills it
function* pickFiveGen(rows) { const from = (rows || []).filter(r => outletsOfRow(r) >= FIVE_MIN_OUTLETS[4]), { kept, left } = limit(from, MAX.morning); let five = yield* pickGen(wide(kept, undefined, from)); if (left.length && five.length < 5) five = yield* pickGen([...kept, ...left]); return five; }
function* pickGen(ranked) {
  let _n = 0;
  const out = []; const per = new Map(); let sports = 0;
  const fits = (r, slot) => {
    const n = outletsOfRow(r);
    if (n < FIVE_MIN_OUTLETS[slot]) return false;
    if (isSport(r) && (sports >= 1 || (slot < 3 ? n < SPORTS_OUTLETS : n < 4))) return false;
    if (r.cat !== 'general' && (per.get(r.cat) || 0) >= OTHER_MAX) return false;
    if (out.some(o => o === r || linkVia(asEventRow(o), asEventRow(r)))) return false;
    return true;
  };
  // the fifth News story: is there a story of another category close enough to take its place?
  // …and a two-outlet story of another category waits for a News story just as strong that three outlets carry
  const other = (r, slot) => { if (r.cat !== 'general' && outletsOfRow(r) < 3 && (per.get('general') || 0) < NEWS_MAX) return ranked.find(x => x.cat === 'general' && !out.includes(x) && (x.score || 0) >= (r.score || 0) - GIVE_WAY && fits(x, 0)) || r;
    if (r.cat !== 'general' || (per.get('general') || 0) < NEWS_MAX) return r; return ranked.find(x => x.cat !== 'general' && !isSport(x) /* R116 */ && !out.includes(x) && (x.score || 0) >= (r.score || 0) - GIVE_WAY && fits(x, slot)) || r; };
  const take = r => { out.push(r); per.set(r.cat, (per.get(r.cat) || 0) + 1); if (isSport(r)) sports++; };
  const next = (r, slot, max) => { for (let x; NEWS_WAITS && isSport(r) && out.length < max && (x = ranked.find(y => !out.includes(y) && !isSport(y) && hard(y) && fits(y, slot)));) take(other(x, slot)); if (out.length < max && fits(r, slot)) take(other(r, slot)); }; // R152
  for (const r of ranked || []) { if (++_n % 20 === 0) yield; if (out.length >= 3) break; if (!out.includes(r) && fits(r, 0)) next(r, 0, 3); }   // slots 1–3: ≥3 outlets
  for (const r of ranked || []) { if (++_n % 20 === 0) yield; if (out.length >= 5) break; if (!out.includes(r) && fits(r, 3)) next(r, 3, 5); }   // slots 4–5: ≥2 outlets
  return out;
}
// The violations an old five would have (for the report + tests).
export function fiveViolations(list) {
  const v = []; let sp = 0;
  const L = list || [];
  L.forEach((r, i) => {
    const n = outletsOfRow(r);
    if (n < 2) v.push(`slot ${i + 1}: ${n} outlet(s)`);
    else if (i < 3 && n < 3 && L.slice(i + 1).some(x => outletsOfRow(x) >= 3)) v.push(`slot ${i + 1}: ${n} outlets ahead of a ≥3-outlet story`);
    if (r.cat === 'sports' && ++sp > 1) v.push(`slot ${i + 1}: 2nd sports item`);
  });
  return v;
}

// Per-category sections built from the SAME ranking, each story in exactly one place (the first of
// the 5 things, else its own category). `taken` = item links already shown above.
export function briefingSections(arts, { perCat = 5, taken = new Set(), ...opts } = {}) {
  const sections = {};
  for (const r of rankBriefing(arts, opts)) {
    if ((r.members || []).some(m => taken.has(m.link))) continue;
    const list = (sections[r.cat] = sections[r.cat] || []);
    if (list.length < perCat) { list.push(r.item); for (const m of r.members || []) taken.add(m.link); }
  }
  return sections;
}

// R21 (c): should opening the Briefing start an AI generation? Pure. Stale = no briefing today or one
// ≥90 min old; an auto attempt runs at most once per 90 min. → { run, reason }.
export const BRIEFING_STALE_MIN = 90;
export function briefingAutoPlan({ cache = null, today, now = Date.now(), lastAutoAt = 0 } = {}) {
  const has = !!(cache && cache.date === today && (cache.body || (cache.bullets || []).length));
  const ageMin = has && cache.ts ? (now - cache.ts) / 60000 : Infinity;
  if (has && ageMin < BRIEFING_STALE_MIN) return { run: false, reason: `fresh:${Math.round(ageMin)}m` };
  const sinceAuto = lastAutoAt ? (now - lastAutoAt) / 60000 : Infinity;
  if (sinceAuto < BRIEFING_STALE_MIN) return { run: false, reason: `auto-tried:${Math.round(sinceAuto)}m-ago` };
  return { run: true, reason: has ? `stale:${Math.round(ageMin)}m` : 'none-today' };
}
