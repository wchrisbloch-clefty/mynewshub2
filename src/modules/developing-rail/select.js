// AI4.2 + AP7 — DEVELOPING RAIL selection (pure, unit-tested). Was a pure recency rail; AP7 ranks by
// SIGNIFICANCE instead: independent source count (cluster size), category weight, in-lane bonus,
// velocity/recency and a Breaking bump. Gate: a row needs ≥2 independent sources OR a tier-1/core
// source. Service pieces ("what you need to know", "before you go"), ticket-price rows and
// assistant-coach-hire items are DEMOTED unless they hit CB's Houston-teams / energy / finance lanes.
// Each row carries `outlets` (source count) and a `why`. Still reads the SAME items the page loaded.

import { excludeFromBreadth } from '../opinion/index.js';

// V2.4: Developing is SERIOUS-ONLY. Soft verticals (pop culture, comedy, entertainment, lifestyle)
// and opinion/columns are never "developing news", whatever their outlet count — they belong in the
// feed, not this rail. Sports/energy/finance/tech/health/general stay (CB's lanes live there).
const SOFT_DEV_CAT = /^(popculture|comedy|entertainment|culture|lifestyle)$/i;

// Low-value shapes (service/how-to, ticket prices, assistant/coordinator hires).
const SERVICE_RE = /\b(what you need to know|here'?s what|everything you need to know|before you go|where to watch|how to watch|watch party|your guide to|a guide to)\b/i;
const TICKET_RE = /\bticket prices?\b|\btickets?\b[^.]*\b(rise|soar|surge|climb|jump|drop|fall|above|under|over)\b|\bprices? (rise|soar|surge|climb|jump) (above|over|past|to)\b/i;
const COACHHIRE_RE = /\bto hire\b[^.]*\b(assistant|coordinator|analyst|coach)\b|\bhires?\b[^.]*\bas\b[^.]*\b(assistant|coordinator|analyst)\b|\bnames?\b[^.]*\bas (?:its|their|an|the) (?:assistant|offensive|defensive|associate)\b/i;
// Broad lane (scoring bonus): anything in CB's world, incl. a bare Houston/Texas mention.
const LANE_RE = /\b(houston|harris county|texans|astros|rockets|dallas stars|energy|oil|gas|lng|ercot|grid|refinery|pipeline|markets?|stocks?|\bfed\b|inflation|earnings|nasdaq|dow jones|s&p|louisville|kentucky)\b/i;
// Strict lane (demotion EXEMPTION): his teams / energy / finance only — NOT a bare city mention, so
// "FSU to hire Houston's Robert Beacham" is still demoted (incidental hometown, not a Houston team).
const LANE_STRICT_RE = /\b(texans|astros|rockets|dallas stars|energy|oil|gas|lng|ercot|grid|refinery|pipeline|markets?|stocks?|\bfed\b|inflation|earnings|nasdaq|dow jones|s&p|louisville|kentucky)\b/i;
const CAT_WEIGHT = { general: 3, bloom: 3, finance: 3, business: 2, tech: 2, health: 1, sports: 1, popculture: 0, comedy: 0 };

export function developingItems(items, { now = Date.now(), maxAgeMin = 90, max = 5, isCore, keyOf, isBreaking, exclude } = {}) {
  // Group same-story items into clusters → count DISTINCT sources (independent corroboration).
  const groups = new Map();
  for (const a of items || []) {
    if (!a || !a.title || !a.link) continue;
    const t = a.pubDate ? new Date(a.pubDate).getTime() : 0;
    if (!t || !isFinite(t)) continue;
    const ageMin = Math.round((now - t) / 60000);
    if (ageMin < 0 || ageMin > maxAgeMin) continue; // last 90 min only
    const k = (keyOf ? keyOf(a) : (a.title || '').slice(0, 60).toLowerCase().replace(/\s+/g, '')) || a.link;
    if (exclude && exclude.has(k)) continue; // AR4.1: a story already shown higher up (Top Stories) is not repeated here
    const g = groups.get(k) || { k, rep: a, ageMin, sources: new Set(), core: false };
    if (a.source) g.sources.add(String(a.source).toLowerCase());
    if (isCore && isCore(a.source)) g.core = true;
    if (ageMin < g.ageMin) { g.ageMin = ageMin; g.rep = a; } // freshest member represents the cluster
    groups.set(k, g);
  }

  const scored = [];
  for (const g of groups.values()) {
    const outlets = g.sources.size || 1;
    // AP7 gate: real corroboration — ≥2 independent sources OR a tier-1/core outlet.
    if (!(outlets >= 2 || g.core)) continue;
    const rep = g.rep;
    // V2.4: serious-only gate — drop soft-vertical and opinion clusters before scoring.
    if (SOFT_DEV_CAT.test(String(rep.cat || '')) || excludeFromBreadth(rep)) continue;
    const title = rep.title || '';
    const inLane = LANE_RE.test(title);
    const laneExempt = LANE_STRICT_RE.test(title);
    const isService = SERVICE_RE.test(title) || TICKET_RE.test(title) || COACHHIRE_RE.test(title);
    const demote = isService && !laneExempt;
    const catW = CAT_WEIGHT[rep.cat] != null ? CAT_WEIGHT[rep.cat] : 1;
    const recencyW = Math.max(0, (maxAgeMin - g.ageMin) / maxAgeMin); // 0..1, fresher = higher (velocity proxy)
    const breaking = !!(isBreaking ? isBreaking(rep) : (rep.isAlert || rep._breaking));
    let score = outlets * 10 + catW * 3 + (inLane ? 6 : 0) + recencyW * 4 + (breaking ? 8 : 0);
    if (demote) score -= 25; // service/ticket/coach-hire sink below real developing news
    const why = `${outlets} src${outlets === 1 ? '' : 's'}${g.core ? '·core' : ''}${inLane ? '·lane' : ''}${breaking ? '·breaking' : ''}${demote ? '·service(demoted)' : ''}·${g.ageMin}m`;
    scored.push({ title, link: rep.link, source: rep.source, ageMin: g.ageMin, outlets, breaking, demote, inLane, score, why, _item: rep });
  }
  // Rank by significance; recency breaks ties. (A pure-recency rail would sort on ageMin only.)
  scored.sort((a, b) => b.score - a.score || a.ageMin - b.ageMin);
  return scored.slice(0, max);
}
