// AV.2 A2 — TOP HEADLINES selection (pure, node-testable). Replaces the main-column Breaking strip
// AND the Developing rail with ONE rail module on every page: hard-news headlines only, ≤8 rows,
// ranked by importance with a breaking boost, excluding what the main column already shows (hero +
// secondary Top Stories, by key AND by cluster sibling) — one story, one place.
//
// Row signals:
//   • breaking (red dot)  — ≥4 core outlets, freshest ≤60 min, an event noun/strong term in a title.
//   • developing (tag)    — the cluster gained ≥2 distinct outlets in the last 30 min.
//   • myTeam ("★ My Team") — a followed-team sports story admitted onto a non-Sports page.
// Lane-aware: the module is scoped to the page (see LANE rules below). Rows >3h drop unless the
// cluster has ≥6 core outlets.
import { clusterStories } from '../clustering/index.js';
import { isHardNewsTitle, isOpinionOrAnalysis, hasStrongTerm, isPromoItem, isJunkTitle } from '../breaking/index.js';
import { importanceScore } from '../importance/index.js';
import { outletFamily } from '../ranking/family.js';
import { excludeFromBreadth } from '../opinion/index.js';

const SOFT_CAT = /^(popculture|comedy|entertainment|culture|lifestyle|music|podcasts?)$/i;
// Entertainment / celebrity lexicon (B3 extends this; Pop Culture pages ALLOW it).
export const CELEB_RE = /\b(strictly|dancing with the stars|love island|bake off|x factor|american idol|the voice|bachelor(?:ette)?|kardashians?|charlie sheen|denise richards|taylor swift|travis kelce|beyonc[eé]|red carpet|celebrit(?:y|ies)|reality (?:tv|star|show)|soap star|eastenders|coronation street|emmerdale)\b/i;
// High-school / club game threads (allowed on Sports only).
export const GAMETHREAD_RE = /\b(?:boys|girls)'?\s+(?:soccer|basketball|football|volleyball|baseball|softball|wrestling|hockey|lacrosse)\b|\bgame cent(?:er|re|ral)\b|\blive updates?\b|\blive blog\b|\blive scores?\b|\bmatch thread\b|\bvs\.?\s.+[-–—]\s*(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{1,2},\s*\d{4}/i;
// Wagering framings — never a headline, even for a followed team (they stay in Latest).
export const BETTING_RE = /\b(picks?|odds|spreads?|predictions?|parlays?|dfs|promo(?: code)?|best bets?|betting|player props?)\b/i;
// a general-cat item that is really a game-day sports item (Army-Navy coin toss).
const SPORTSY_RE = /\b(coin toss|kickoff|halftime|tailgat\w*|army-navy game|game day|starting lineup)\b/i;
const PODCAST_RE = /\b(podcast|episode \d+|48 hours|case by case)\b/i;
const CASE_FOLLOWUP_RE = /\b(sentenced|trial|arraigned|plea\w*|lawsuit|verdict|convicted|acquitted|mistrial)\b/i;
const EVENT_RE = /\b(explosions?|explodes?|blasts?|evacuat\w*|earthquake|shooting|shooter|gunman|airstrikes?|missiles?|hostages?|wildfire|hurricane|tornado|derail\w*|collapse[sd]?|crash(?:es|ed)?|terror\w*|attacks?|outbreak|manhunt|assassinat\w*|coup|killed|dies|died|dead|resigns?|fired|arrested|indicted|ceasefire|invasion|strikes?|sanctions?|talks|summit|deal|election|vote|ruling|ruled|out for|placed on ir|injured reserve|traded|trade|signs?|hired)\b/i;

const H = 3600e3;
const lc = s => String(s || '').trim().toLowerCase();
const tsOf = a => { const t = new Date(a && a.pubDate).getTime(); return Number.isFinite(t) ? t : NaN; };

// lane: 'general' (Home) | 'sports' | 'popculture' | 'business' | 'finance' | 'tech' | 'bloom' | 'health' | …
function laneAdmits(lane, rep, members, ctx) {
  const cat = lc(rep.cat);
  const titles = [rep, ...members].map(x => (x && x.title) || '').join('  ·  ');
  if (BETTING_RE.test(rep.title || '')) return { ok: false, reason: 'betting' };
  if (PODCAST_RE.test(titles)) return { ok: false, reason: 'podcast' };
  if (lane === 'sports') return { ok: true };
  if (lane === 'popculture') return { ok: true };
  // Every hard-news lane (Home + Business/Tech/Energy/Health): no celebrity, no game threads.
  if (CELEB_RE.test(titles)) return { ok: false, reason: 'celebrity' };
  if (GAMETHREAD_RE.test(rep.title || '')) return { ok: false, reason: 'gamethread' };
  if (cat === 'sports' || SPORTSY_RE.test(rep.title || '')) {
    // Sports enters a non-Sports page only by exception: (a) a breaking story about a followed team
    // (shown with ★ My Team), or (b) ≥8 core outlets within 2h.
    if (ctx.myTeam && ctx.sportsBreaking) return { ok: true, myTeam: true };
    if (ctx.core >= 8 && ctx.ageMin <= 120) return { ok: true };
    return { ok: false, reason: 'routine-sports' };
  }
  if (SOFT_CAT.test(cat)) return { ok: false, reason: 'soft-cat' };
  return { ok: true };
}

export function selectTopHeadlines(items, opts = {}) {
  const {
    now = Date.now(), lane = 'general', isCore = () => false, keyOf = a => lc(a && a.title).slice(0, 60),
    exclude = null, isClaimed = null, followedTeam = null, max = 8, rejected = null,
  } = opts;
  const pool = (items || []).filter(a => a && a.title && a.link && !isPromoItem(a) && !isJunkTitle(a) && Number.isFinite(tsOf(a)) && now - tsOf(a) <= 12 * H && tsOf(a) - now <= 10 * 60e3);
  const clusters = clusterStories(pool);
  const rows = [];
  for (const c of clusters) {
    // FeedPage passes pre-clustered representatives (each with its own _clusterMembers) — flatten so
    // the outlet / core counts see every real article, not one per representative.
    // App's title-dedupe keeps identical-title copies from other outlets as _dups — they count too.
    const members = (c._clusterMembers || [c]).flatMap(m => (m && m._clusterMembers && m._clusterMembers.length ? m._clusterMembers : [m])).flatMap(m => (m && m._dups ? [m, ...m._dups] : [m]));
    const rej = reason => { if (rejected) rejected.push({ title: c.title, reason }); };
    // one story, one place — any member already placed (by key or cluster sibling) drops the cluster.
    if (members.some(m => (exclude && exclude.has(keyOf(m))) || (isClaimed && isClaimed(m)))) { rej('placed'); continue; }
    const srcFirst = new Map(); // outlet → first time it carried the story
    const core = new Set();
    let freshest = -Infinity;
    for (const m of members) {
      const f = outletFamily(m.source, m.title); const s = f && lc(f); const t = tsOf(m); // AV.2 J1a: outlet FAMILY
      if (!s || !Number.isFinite(t)) continue;
      if (!srcFirst.has(s) || t < srcFirst.get(s)) srcFirst.set(s, t);
      if (isCore(m.source)) core.add(s);
      if (t > freshest) freshest = t;
    }
    const outlets = srcFirst.size || 1;
    const ageMin = Math.max(0, Math.round((now - freshest) / 60000));
    // A headline is corroborated: ≥2 distinct outlets (a lone post stays in Latest).
    if (outlets < 2) { rej('single-outlet'); continue; }
    if (ageMin > 180 && core.size < 6) { rej('stale>3h'); continue; }
    const rep = c;
    if (excludeFromBreadth(rep) || members.every(m => excludeFromBreadth(m))) { rej('opinion'); continue; }
    // hard news: a named subject (isHardNewsTitle) — or a corroborated, non-opinion, non-question
    // headline whose only proper noun leads the sentence ("Senate passes …" has no mid-title entity).
    const hard = isHardNewsTitle(rep) || members.some(isHardNewsTitle) || (!/\?\s*$/.test(rep.title || '') && !isOpinionOrAnalysis(rep.title));
    if (lane !== 'popculture' && !hard) { rej('not-hard-news'); continue; }
    const titles = members.map(m => m.title || '').join('  ·  ');
    if (CASE_FOLLOWUP_RE.test(rep.title || '') && core.size < 5) { rej('case-followup'); continue; }
    const strong = members.some(hasStrongTerm) || EVENT_RE.test(titles);
    const breaking = core.size >= 4 && ageMin <= 60 && strong;
    const myTeam = !!(followedTeam && lc(rep.cat) === 'sports' && members.some(m => followedTeam(m)));
    const sportsBreaking = hard && strong && ageMin <= 120 && (core.size >= 2 || breaking);
    const lanePass = laneAdmits(lane, rep, members, { myTeam, sportsBreaking, core: core.size, ageMin });
    if (!lanePass.ok) { rej(lanePass.reason); continue; }
    const newOutlets = [...srcFirst.values()].filter(t => now - t <= 30 * 60e3).length;
    const developing = !breaking && newOutlets >= 2;
    const imp = importanceScore({ ...rep, _clusterMembers: members }, { now, cat: lane === 'general' ? rep.cat : lane });
    const score = (imp && Number.isFinite(imp.score) ? imp.score : outlets * 5) + (breaking ? 15 : 0) + (developing ? 4 : 0) + (lanePass.myTeam ? 4 : 0);
    rows.push({
      key: keyOf(rep), memberKeys: members.map(keyOf), item: rep, title: rep.title, source: outletFamily(rep.source, rep.title) || rep.source,
      outlets, core: core.size, ageMin, pubDate: new Date(freshest).toISOString(), breaking, developing,
      myTeam: !!lanePass.myTeam, score,
      why: `${outlets}src·${core.size}core·${ageMin}m${breaking ? '·breaking' : ''}${developing ? '·developing' : ''}${lanePass.myTeam ? '·myteam' : ''}`,
    });
  }
  rows.sort((a, b) => b.score - a.score || a.ageMin - b.ageMin);
  return rows.slice(0, max);
}

// Page → lane. Home = general hard news; Business & Markets share one lane.
export function laneForPage(cat, isHome) {
  if (isHome || !cat || cat === 'general') return 'general';
  return cat;
}
