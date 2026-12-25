// AV.2 A2 — TOP HEADLINES selection (pure, node-testable). Replaces the main-column Breaking strip
// AND the Developing rail with ONE rail module on every page: hard-news headlines only, ≤8 rows,
// ranked by importance with a breaking boost, excluding what the main column already shows (hero +
// secondary Top Stories, by key AND by cluster sibling) — one story, one place.
//
// Row signals:
//   • breaking (red dot)  — ≥4 core outlets, freshest ≤60 min, an event noun/strong term in a title.
//   • developing          — ≥2 outlets, ≥2 of them in the last 30 min (label rule: label.js).
//   • myTeam ("★ My Team") — a followed-team sports story admitted onto a non-Sports page.
// Lane-aware: the module is scoped to the page (see LANE rules below). Rows >3h drop unless the
// cluster has ≥6 core outlets.
import { memo1 } from '../clustering/memo.js';
import { thinForm } from '../importance/formats.js';
import { softOf, leadOf } from '../top-stories/entries.js';
import { drain } from '../perf/sliced.js';
import { clusterStoriesGen } from '../clustering/index.js';
import { isHardNewsTitle, isOpinionOrAnalysis, hasStrongTerm, isPromoItem, isJunkTitle } from '../breaking/index.js';
import { importanceScore, clusterBreadth, registeredCount, LISTICLE_RE, BUY_RE, ADVICE_RE } from '../importance/index.js';
import { outletFamily } from '../ranking/family.js';
import { confirmationRung } from '../ladder/index.js'; // C2
import { isAiModelTitle } from '../lanes/ai-model.js'; // R42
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
const NEWSLETTER_RE = /\b(?:bookmarked|reading list|newsletter|morning brief(?:ing)?|evening brief(?:ing)?|weekly (?:round-?up|digest)|round-?up:|what we(?:'|’)re reading|links we like|the download:)\b/i;
const FLUFF_RE = /\b(?:swimsuit|bikini|wows? fans|fans react|goes viral|red carpet|outfit)\b|[’']s?\s+nails\b/i;
// R17: clickbait / first-person advice shapes (live Business rail: three Motley Fool rows — "…Here's the
// Price I Expect…", "…History Says What the First Year…", "…Just Announced Great News for Investors";
// Also Moving: "Could rogue AI agents empty my bank account…"). Shared by Top Headlines, Also Moving
// and the Briefing (deterministic + AI input), so one filter decides everywhere.
const CLICKBAIT_RE = new RegExp([
  "\\bI(?:'|’)?(?:m|ve|d|ll)?\\s+(?:expect|think|believe|predict|bought|sold|own|am|would|will|plan|just|wouldn(?:'|’)t|can(?:'|’)t|don(?:'|’)t)\\b", // first person
  "^(?:could|can|should|will|would|is|are|do|does|did|am)\\b[^?]*\\b(?:my|me|i)\\b",                                                  // "Could … my bank account"
  "\\bshould you (?:buy|sell|own|hold)\\b",
  "\\b(?:\\d+|two|three|four|five|six|seven|eight|nine|ten)\\s+(?:[\\w'’-]+\\s+){0,2}?stocks?\\s+to\\s+(?:buy|own|hold|sell|watch)\\b",
  "\\bjust (?:announced|delivered|gave|got) (?:great|good|terrific|fantastic|huge|wonderful) news\\b",
  "\\bhistory says\\b",
  "\\bhere(?:'|’)s why\\b",
  "\\bworth owning\\b",
].join('|'), 'i');
export const headlineQuality = memo1(qualityRaw); // R76
function qualityRaw(title) {
  const t = String(title || '');
  if (NEWSLETTER_RE.test(t)) return 'newsletter';
  if (LISTICLE_RE.test(t) || BUY_RE.test(t)) return 'listicle';
  if (ADVICE_RE.test(t)) return 'advice';
  if (CLICKBAIT_RE.test(t)) return 'clickbait'; // R17
  if (FLUFF_RE.test(t)) return 'fluff';
  return thinForm(t); // R109
}

const H = 3600e3;
// R117: a lone outlet's headline fills a slot only when it says something happened ("… Christmas carols" does not)
const HAPPENED = /\b(?:warn|urge|sue|compromise|unveil|award|secure|open|begin|start|complete|delay|halt|face|set|join|build|add|report|rise|fall|jump|drop|surge|slip|gain|climb|cut|raise|plan|seek|buy|sell|launch|release|expand|agree|approve|reject|block|order|charge|file|name|hire|lose|beat|hit|say|get|take|make|move|shut|close|end|stop|pass|pause|double|recall|settle|test|find|show|sign|announce|acquire|raise|invest|propose|scrap|restart|reopen|deepen|conclude|widen|spread|grow|return|resign|arrest|kill|strike|collapse|vote|rule|extend|suspend|resume|threaten|accuse|deny|den(?:ie)|back|slow|speed|ease|tighten|unlock)(?:s|es|d|ed)?\b|\b(?:sued|wins?|ban(?:s|ned)|won|fell|rose|built|bought|sold|said|found|lost|took|made|began|is|are|was|were|will|to [a-z]{3,})\b/i;
// R17 (b): outlet families whose LONE report may hold a Top Headlines slot (names = outletFamily()).
const HARD_LANES = /^(general|business|finance)$/;
const HARD_NEWS_SINGLE = new Set(['Reuters', 'AP', 'Bloomberg', 'CNBC', 'WSJ', 'FT', 'Axios', 'BBC']);
const lc = s => String(s || '').trim().toLowerCase();
const tsOf = a => { const t = new Date(a && a.pubDate).getTime(); return Number.isFinite(t) ? t : NaN; };

export function selectTopHeadlines(items, opts) { return drain(selectTopHeadlinesGen(items, opts)); }
export function* selectTopHeadlinesGen(items, opts = {}) { // R76: may pause between stories
  const {
    now = Date.now(), lane = 'general', isCore = () => false, keyOf = a => lc(a && a.title).slice(0, 60),
    exclude = null, isClaimed = null, followedTeam = null, max = 8, rejected = null, fillTo = 0, celebNames = null,
    isKnown = () => true, // R9: outlet quality tier — an outlet not in our registry needs ≥3 families
  } = opts;
  const late = fillTo > 0 && lane !== 'general'; // R117: today's older hard news may fill a thin category module, never replace a fresher row
  const pool = (items || []).filter(a => a && a.title && a.link && !isPromoItem(a) && !isJunkTitle(a) && Number.isFinite(tsOf(a)) && now - tsOf(a) <= (late ? 24 : 12) * H && tsOf(a) - now <= 10 * 60e3);
  yield; const clusters = yield* clusterStoriesGen(pool);
  const rows = [];
  for (const c of clusters) {
    yield;
    // FeedPage passes pre-clustered representatives (each with its own _clusterMembers) — flatten so
    // the outlet / core counts see every real article, not one per representative.
    // App's title-dedupe keeps identical-title copies from other outlets as _dups — they count too.
    const members = (c._clusterMembers || [c]).flatMap(m => (m && m._clusterMembers && m._clusterMembers.length ? m._clusterMembers : [m])).flatMap(m => (m && m._dups ? [m, ...m._dups] : [m]));
    const rej = reason => { if (rejected) rejected.push({ title: c.title, reason, rule: reason, outlet: outletFamily(c.source, c.title) || c.source || null }); }; // R42: every reject names its outlet + rule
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
    if (!Number.isFinite(freshest)) { rej('no-outlet'); continue; } // R117: a forum post or a link list alone (Hacker News, Techmeme) is no outlet's headline
    const outlets = registeredCount(members.map(m => m && m.link)) || clusterBreadth(members, { category: c.cat, repTitle: c.title }).n || 1; // R15 → R35: the registered count first
    const ageMin = Math.max(0, Math.round((now - freshest) / 60000));
    // A headline is corroborated: ≥2 distinct outlets (a lone post stays in Latest).
    // AV.2 J2 (D5): on a thin CATEGORY lane (Energy trade press is mostly single-outlet) a lone outlet
    // may FILL the module up to `fillTo` rows — ranked below every corroborated row, never on Home.
    const single = outlets < 2;
    const older = ageMin > 180 && core.size < 6;
    if (single && !late) { rej('single-outlet'); continue; }
    // R17 (b): a lone outlet fills a slot only from the hard-news allowlist (three Motley Fool rows
    // filled the Business rail on single-outlet fill).
    // Scope: the hard-news lanes (Home/general, Business, Markets). Topic lanes (Energy trade press, Tech,
    // Health, Pop, Sports) keep their specialist-press fill — that press IS their hard news (J2).
    const notAllowed = single && HARD_LANES.test(lane) && !HARD_NEWS_SINGLE.has(outletFamily(c.source, c.title));
    if (older && !late) { rej('stale>3h'); continue; }
    let rep = c; if (softOf(c)) { const news = leadOf(members); if (!news || softOf(news)) { rej('quality:' + softOf(c)); continue; } rep = { ...c, ...news }; } // R109
    // R42: on Energy, an AI MODEL named after an element (Gemini 4 Hydrogen / Helium / Carbon / Neon) is not energy
    if (lane === 'bloom' && isAiModelTitle(rep.title)) { rej('ai-model-not-energy'); continue; }
    const q = headlineQuality(rep.title); // R9: quality gate (listicle / newsletter / advice / fluff)
    if (q) { rej('quality:' + q); continue; }
    if (!isKnown(rep.source) && outlets < 3) { rej('obscure-outlet'); continue; }
    if (excludeFromBreadth(rep) || members.every(m => excludeFromBreadth(m))) { rej('opinion'); continue; }
    // hard news: a named subject (isHardNewsTitle) — or a corroborated, non-opinion, non-question
    // headline whose only proper noun leads the sentence ("Senate passes …" has no mid-title entity).
    const hard = isHardNewsTitle(rep) || members.some(isHardNewsTitle) || (!/\?\s*$/.test(rep.title || '') && !isOpinionOrAnalysis(rep.title));
    if (lane !== 'popculture' && !hard) { rej('not-hard-news'); continue; }
    const titles = members.map(m => m.title || '').join('  ·  '), says = HAPPENED.test(titles) || EVENT_RE.test(titles) || members.some(m => String(m.title || '').trim().split(/\s+/).length > 8); // a label is short; nine words and up is a sentence
    if (older && !(says && isHardNewsTitle(rep))) { rej('stale>3h'); continue; }
    if (single && !says) { rej('says-nothing-happened'); continue; }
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
    const developing = !breaking && outlets >= 2 && newOutlets >= 2; // R63-2: growth alone never made a 1-outlet row "Developing"
    const imp = importanceScore({ ...rep, _clusterMembers: members }, { now, cat: lane === 'general' ? rep.cat : lane });
    const score = (imp && Number.isFinite(imp.score) ? imp.score : outlets * 5) + (breaking ? 15 : 0) + (developing ? 4 : 0) + (lanePass.myTeam ? 4 : 0);
    rows.push({
      key: keyOf(rep), memberKeys: members.map(keyOf), item: rep, title: rep.title, source: outletFamily(rep.source, rep.title) || rep.source,
      outlets, core: core.size, ageMin, pubDate: new Date(freshest).toISOString(), breaking, developing,
      myTeam: !!lanePass.myTeam, score, single, older, notAllowed, ...(() => { const L = confirmationRung(outlets, members); return { rung: L.rung, rungLabel: L.label, rungWire: L.wire }; })(), // C2 (+R44 wire)
      why: `${outlets}src·${core.size}core·${ageMin}m${breaking ? '·breaking' : ''}${developing ? '·developing' : ''}${lanePass.myTeam ? '·myteam' : ''}`,
    });
  }
  rows.sort((a, b) => (a.older - b.older) || (a.single - b.single) || b.score - a.score || a.ageMin - b.ageMin);
  // R17 (b): max ONE row per outlet in the rail, unless that outlet's rows all carry ≥3 outlet families.
  const perOutlet = new Map(); const capped = [];
  for (const r of rows) {
    const prev = perOutlet.get(r.source) || [];
    // scoped like the allowlist: Energy's single-outlet trade-press fill (J2, ≥3 rows) is one outlet by design
    if (HARD_LANES.test(lane) && prev.length && !(r.outlets >= 3 && prev.every(p => p.outlets >= 3))) { if (rejected) rejected.push({ title: r.title, reason: 'outlet-cap' }); continue; }
    prev.push(r); perOutlet.set(r.source, prev); capped.push(r);
  }
  // R17 (b): a lone non-allowlisted outlet never fills a hard-news lane — UNLESS the module would
  // otherwise be empty, then exactly ONE such row (quality-filtered, best score) keeps Top Headlines
  // present (A2). Live Business always has allowlisted rows, so this only fires on thin data.
  const allowed = capped.filter(r => !r.notAllowed);
  const fallback = allowed.length ? [] : capped.filter(r => r.notAllowed).slice(0, 1);
  for (const r of capped) if (r.notAllowed && !fallback.includes(r) && rejected) rejected.push({ title: r.title, reason: 'single-outlet-not-allowlisted' });
  capped.length = 0; capped.push(...allowed, ...fallback);
  const multi = capped.filter(r => !r.single && !r.older);
  return (multi.length >= (fillTo || 0) ? multi : capped.slice(0, Math.max(multi.length, fillTo))).slice(0, max);
}

// Page → lane. Home = general hard news; Business & Markets share one lane.
export function laneForPage(cat, isHome) {
  if (isHome || !cat || cat === 'general') return 'general';
  return cat;
}
