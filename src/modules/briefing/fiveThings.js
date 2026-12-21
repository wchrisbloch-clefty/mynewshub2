// R11 — deterministic Briefing (pure, node-testable). Live: the Briefing showed the Prince William/
// Kate card twice and "Anthropic to block Claude…" twice (CNBC Top News + CNBC Tech), and led News
// with "Madison Avenue is Manhattan's most supercharged development corridor" on a day with Hezbollah
// and Senate stories — because each section was first-N-by-recency per category with a per-category
// title key. Here: (1) ONE cluster pass across every category → a story appears once; (2) ranked by the
// same importance score as Top Stories (not recency); (3) "5 things" needs no AI at all.
import { clusterStories, sameStory } from '../clustering/index.js';
import { importanceScore } from '../importance/index.js';
import { isPromoItem, isJunkTitle } from '../breaking/index.js';
import { headlineQuality } from '../top-headlines/select.js';

const H = 3600e3;
const fresh = (a, now, maxH) => { const t = new Date(a && a.pubDate).getTime(); return Number.isFinite(t) && now - t <= maxH * H && t - now <= 10 * 60e3; };

// Every story once, scored. opts.exclude: category ids left out (comedy …). Returns
// [{ item, cat, score, members }] in importance order.
export function rankBriefing(arts, { exclude = [], now = Date.now(), maxH = 24 } = {}) {
  const flat = [];
  for (const [cat, list] of Object.entries(arts || {})) {
    if (exclude.includes(cat)) continue;
    for (const a of list || []) if (a && a.title && a.link && !isPromoItem(a) && !isJunkTitle(a) && fresh(a, now, maxH)) flat.push({ ...a, cat: a.cat || cat });
  }
  const out = [];
  for (const c of clusterStories(flat)) {
    if (headlineQuality(c.title)) continue; // listicles / newsletters / advice never brief
    const members = c._clusterMembers || [c];
    const imp = importanceScore({ title: c.title, desc: c.desc, cat: c.cat, pubDate: c.pubDate, _clusterMembers: members }, { now, cat: c.cat });
    out.push({ item: c, cat: c.cat, score: imp.score, members });
  }
  out.sort((x, y) => (y.score - x.score) || (new Date(y.item.pubDate) - new Date(x.item.pubDate)));
  // belt-and-braces: a near-identical headline that escaped clustering (6 h window) still shows once
  const kept = [];
  for (const r of out) if (!kept.some(k => sameStory(k.item, r.item))) kept.push(r);
  return kept;
}

// "The Briefing": the 5 most important stories across every category (≤2 per category so one beat
// can't fill it). Deterministic — renders with no AI.
export function fiveThings(arts, opts = {}) {
  const ranked = rankBriefing(arts, opts);
  const per = new Map(); const out = [];
  for (const r of ranked) { const n = per.get(r.cat) || 0; if (n >= 2) continue; per.set(r.cat, n + 1); out.push(r); if (out.length >= 5) break; }
  // few categories loaded → top up in importance order (still never a duplicate)
  for (const r of ranked) { if (out.length >= 5) break; if (!out.includes(r)) out.push(r); }
  return out.sort((x, y) => ranked.indexOf(x) - ranked.indexOf(y));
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
