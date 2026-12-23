// R11 — deterministic Briefing (pure, node-testable). Live: the Briefing showed the Prince William/
// Kate card twice and "Anthropic to block Claude…" twice (CNBC Top News + CNBC Tech), and led News
// with "Madison Avenue is Manhattan's most supercharged development corridor" on a day with Hezbollah
// and Senate stories — because each section was first-N-by-recency per category with a per-category
// title key. Here: (1) ONE cluster pass across every category → a story appears once; (2) ranked by the
// same importance score as Top Stories (not recency); (3) "5 things" needs no AI at all.
import { drain } from '../perf/sliced.js';
import { clusterStoriesGen, onePerClusterGen } from '../clustering/index.js';
import { importanceScore, storyBreadth } from '../importance/index.js';
import { linkVia } from '../top-stories/event.js'; // R54 (6): distinct EVENTS, same matcher as merging
import { isPromoItem, isJunkTitle } from '../breaking/index.js';
import { headlineQuality } from '../top-headlines/select.js';

const H = 3600e3;
const fresh = (a, now, maxH) => { const t = new Date(a && a.pubDate).getTime(); return Number.isFinite(t) && now - t <= maxH * H && t - now <= 10 * 60e3; };

// Every story once, scored. opts.exclude: category ids left out (comedy …). Returns
// [{ item, cat, score, members }] in importance order.
export function rankBriefing(arts, opts) { return drain(rankBriefingGen(arts, opts)); }
export function* rankBriefingGen(arts, { // R68/R70: sliced
  exclude = [], now = Date.now(), maxH = 24 } = {}) {
  const flat = []; let _f = 0;
  for (const [cat, list] of Object.entries(arts || {})) {
    if (exclude.includes(cat)) continue;
    for (const a of list || []) if ((++_f % 40 === 0 && (yield), true) && a && a.title && a.link && !isPromoItem(a) && !isJunkTitle(a) && fresh(a, now, maxH)) flat.push({ ...a, cat: a.cat || cat });
  }
  const out = [];
  yield; let _n = 0;
  for (const c of yield* clusterStoriesGen(flat)) {
    if (++_n % 15 === 0) yield;
    if (headlineQuality(c.title)) continue; // listicles / newsletters / advice never brief
    const members = c._clusterMembers || [c];
    const imp = importanceScore({ title: c.title, desc: c.desc, cat: c.cat, pubDate: c.pubDate, _clusterMembers: members }, { now, cat: c.cat });
    out.push({ item: c, cat: c.cat, score: imp.score, members });
  }
  out.sort((x, y) => (y.score - x.score) || (new Date(y.item.pubDate) - new Date(x.item.pubDate)));
  // belt-and-braces: a near-identical headline that escaped clustering (6 h window) still shows once
  const kept = new Set(yield* onePerClusterGen(out.map(r => r.item)));
  return out.filter(r => kept.has(r.item));
}

// "The Briefing": the 5 most important stories across every category (≤2 per category so one beat
// can't fill it). Deterministic — renders with no AI.
export function fiveThings(arts, opts = {}) { return pickFive(rankBriefing(arts, opts)); }
export function* fiveThingsGen(arts, opts = {}) { return yield* pickFiveGen(yield* rankBriefingGen(arts, opts)); }

// R54 (6): the five must be the day's corroborated stories. Live they were Trump Accounts (8 outlets) +
// four single-outlet items (ESPN NBA, BBC, Data Center Frontier, On3 Recruiting) while 3-outlet
// Netanyahu/Hormuz and Starship stories were Breaking. Rule: slots 1–3 need ≥3 outlets, 4–5 need ≥2;
// at most ONE sports item; never a single-outlet story; five DISTINCT events (linkVia); ≤2 per category.
// Fewer than five qualify → fewer render (never padded with single-source items).
export const FIVE_MIN_OUTLETS = [3, 3, 3, 2, 2];
const outletsOfRow = r => (r && Number.isFinite(r.outlets)) ? r.outlets : storyBreadth({ ...(r && r.item), _members: (r && r.members) || [] }).n;
const asEventRow = r => ({ title: r.item.title, cat: r.cat, source: r.item.source, pubDate: r.item.pubDate, members: (r.members || []).map(m => ({ link: m.link, title: m.title, source: m.source })) });
export function pickFive(ranked) { return drain(pickFiveGen(ranked)); }
function* pickFiveGen(ranked) {
  let _n = 0;
  const out = []; const per = new Map(); let sports = 0;
  const fits = (r, slot) => {
    const n = outletsOfRow(r);
    if (n < FIVE_MIN_OUTLETS[slot]) return false;
    if (r.cat === 'sports' && sports >= 1) return false;
    if ((per.get(r.cat) || 0) >= 2) return false;
    if (out.some(o => o === r || linkVia(asEventRow(o), asEventRow(r)))) return false;
    return true;
  };
  const take = r => { out.push(r); per.set(r.cat, (per.get(r.cat) || 0) + 1); if (r.cat === 'sports') sports++; };
  for (const r of ranked || []) { if (++_n % 20 === 0) yield; if (out.length >= 3) break; if (!out.includes(r) && fits(r, 0)) take(r); }   // slots 1–3: ≥3 outlets
  for (const r of ranked || []) { if (++_n % 20 === 0) yield; if (out.length >= 5) break; if (!out.includes(r) && fits(r, 3)) take(r); }   // slots 4–5: ≥2 outlets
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
