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

// AV.2 J1c: the lane lexicons live in ONE shared module (hero / Top Stories / Top Headlines agree).
import { laneVerdict, isSportsContent, CELEB_RE, GAMETHREAD_RE, BETTING_RE } from '../lanes/index.js';
export { CELEB_RE, GAMETHREAD_RE, BETTING_RE };
const CASE_FOLLOWUP_RE = /\b(sentenced|trial|arraigned|plea\w*|lawsuit|verdict|convicted|acquitted|mistrial)\b/i;
const EVENT_RE = /\b(explosions?|explodes?|blasts?|evacuat\w*|earthquake|shooting|shooter|gunman|airstrikes?|missiles?|hostages?|wildfire|hurricane|tornado|derail\w*|collapse[sd]?|crash(?:es|ed)?|terror\w*|attacks?|outbreak|manhunt|assassinat\w*|coup|killed|dies|died|dead|resigns?|fired|arrested|indicted|ceasefire|invasion|strikes?|sanctions?|talks|summit|deal|election|vote|ruling|ruled|out for|placed on ir|injured reserve|traded|trade|signs?|hired)\b/i;

// R9: Top Headlines quality gate — listicles, newsletters/reading lists and advice/fluff never take a
// slot (live: "Bookmarked: News Stories On Our Reading List", "3 Stocks to Buy Before 2027…",
// "Notre Dame Football Reporter 'Wows' Fans With Tiny Swimsuit Photo", "Russell Wilson Paid Special
// Tribute To Caleb Williams' Nails"). Returns the reject reason or null.
const NUMWORD = '(?:\\d+|two|three|four|five|six|seven|eight|nine|ten|twelve|fifteen|twenty)';
const LISTICLE_RE = new RegExp(`^${NUMWORD}\\s+(?:[\\w'’-]+\\s+){0,3}?(?:stocks?|etfs?|ways|things|reasons|tips|picks|moves|lessons|signs|mistakes|charts|takeaways|questions|players|games|stories|books|shows|deals)\\b`, 'i');
const BUY_RE = /\b(?:stocks?|etfs?|shares|dividend stocks?|reits?)\s+(?:to|you should|worth)\s+(?:buy|own|hold|watch|sell)\b|\bbuy before\b|\b(?:millionaire|retire) (?:maker|early)\b/i;
const NEWSLETTER_RE = /\b(?:bookmarked|reading list|newsletter|morning brief(?:ing)?|evening brief(?:ing)?|weekly (?:round-?up|digest)|round-?up:|what we(?:'|’)re reading|links we like|the download:)\b/i;
const ADVICE_RE = /\b(?:should you (?:buy|sell|invest)|here(?:'|’)s how to|how to (?:invest|retire|save|buy|watch)|tips (?:for|to)|ways to (?:save|invest|retire))\b/i;
const FLUFF_RE = /\b(?:swimsuit|bikini|wows? fans|fans react|goes viral|red carpet|outfit)\b|[’']s?\s+nails\b/i;
export function headlineQuality(title) {
  const t = String(title || '');
  if (NEWSLETTER_RE.test(t)) return 'newsletter';
  if (LISTICLE_RE.test(t) || BUY_RE.test(t)) return 'listicle';
  if (ADVICE_RE.test(t)) return 'advice';
  if (FLUFF_RE.test(t)) return 'fluff';
  return null;
}

const H = 3600e3;
const lc = s => String(s || '').trim().toLowerCase();
const tsOf = a => { const t = new Date(a && a.pubDate).getTime(); return Number.isFinite(t) ? t : NaN; };

export function selectTopHeadlines(items, opts = {}) {
  const {
    now = Date.now(), lane = 'general', isCore = () => false, keyOf = a => lc(a && a.title).slice(0, 60),
    exclude = null, isClaimed = null, followedTeam = null, max = 8, rejected = null, fillTo = 0, celebNames = null,
    isKnown = () => true, // R9: outlet quality tier — an outlet not in our registry needs ≥3 families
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
    // AV.2 J2 (D5): on a thin CATEGORY lane (Energy trade press is mostly single-outlet) a lone outlet
    // may FILL the module up to `fillTo` rows — ranked below every corroborated row, never on Home.
    const single = outlets < 2;
    if (single && !(fillTo && lane !== 'general' && ageMin <= 360)) { rej('single-outlet'); continue; }
    if (ageMin > 180 && core.size < 6) { rej('stale>3h'); continue; }
    const rep = c;
    const q = headlineQuality(rep.title); // R9: quality gate (listicle / newsletter / advice / fluff)
    if (q) { rej('quality:' + q); continue; }
    if (!isKnown(rep.source) && outlets < 3) { rej('obscure-outlet'); continue; }
    if (excludeFromBreadth(rep) || members.every(m => excludeFromBreadth(m))) { rej('opinion'); continue; }
    // hard news: a named subject (isHardNewsTitle) — or a corroborated, non-opinion, non-question
    // headline whose only proper noun leads the sentence ("Senate passes …" has no mid-title entity).
    const hard = isHardNewsTitle(rep) || members.some(isHardNewsTitle) || (!/\?\s*$/.test(rep.title || '') && !isOpinionOrAnalysis(rep.title));
    if (lane !== 'popculture' && !hard) { rej('not-hard-news'); continue; }
    const titles = members.map(m => m.title || '').join('  ·  ');
    if (CASE_FOLLOWUP_RE.test(rep.title || '') && core.size < 5) { rej('case-followup'); continue; }
    const strong = members.some(hasStrongTerm) || EVENT_RE.test(titles);
    const breaking = core.size >= 4 && ageMin <= 60 && strong;
    const myTeam = !!(followedTeam && isSportsContent(rep) && members.some(m => followedTeam(m))); // J1c: sports by CONTENT, not feed
    const sportsBreaking = hard && strong && ageMin <= 120 && (core.size >= 2 || breaking);
    // AV.2 J1c: content-based lane rule (shared). Sports on a non-Sports page needs ★ My Team breaking or
    // ≥8 distinct outlet FAMILIES within 2h; podcasts/celebrity are judged on every member's title.
    const memberTitles = [rep, ...members].map(x => (x && x.title) || '').join('  ·  ');
    const lanePass = /\b(podcast|episode \d+)\b/i.test(memberTitles) ? { ok: false, reason: 'podcast' }
      : (lane !== 'popculture' && lane !== 'sports' && members.some(m => laneVerdict({ title: m.title, cat: m.cat }, lane, {}).reason === 'celebrity')) ? { ok: false, reason: 'celebrity' }
      : laneVerdict(rep, lane, { myTeam, sportsBreaking, families: outlets, ageMin, celebNames });
    if (!lanePass.ok) { rej(lanePass.reason); continue; }
    const newOutlets = [...srcFirst.values()].filter(t => now - t <= 30 * 60e3).length;
    const developing = !breaking && newOutlets >= 2;
    const imp = importanceScore({ ...rep, _clusterMembers: members }, { now, cat: lane === 'general' ? rep.cat : lane });
    const score = (imp && Number.isFinite(imp.score) ? imp.score : outlets * 5) + (breaking ? 15 : 0) + (developing ? 4 : 0) + (lanePass.myTeam ? 4 : 0);
    rows.push({
      key: keyOf(rep), memberKeys: members.map(keyOf), item: rep, title: rep.title, source: outletFamily(rep.source, rep.title) || rep.source,
      outlets, core: core.size, ageMin, pubDate: new Date(freshest).toISOString(), breaking, developing,
      myTeam: !!lanePass.myTeam, score, single,
      why: `${outlets}src·${core.size}core·${ageMin}m${breaking ? '·breaking' : ''}${developing ? '·developing' : ''}${lanePass.myTeam ? '·myteam' : ''}`,
    });
  }
  rows.sort((a, b) => (a.single - b.single) || b.score - a.score || a.ageMin - b.ageMin);
  const multi = rows.filter(r => !r.single);
  return (multi.length >= (fillTo || 0) ? multi : rows.slice(0, Math.max(multi.length, fillTo))).slice(0, max);
}

// Page → lane. Home = general hard news; Business & Markets share one lane.
export function laneForPage(cat, isHome) {
  if (isHome || !cat || cat === 'general') return 'general';
  return cat;
}
