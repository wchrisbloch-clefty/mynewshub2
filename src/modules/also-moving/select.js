// AG3: "Also moving" — behind-the-scenes stories that did NOT make Top now or any outlet's glance
// lead, but are relevant. Pure + unit-tested. Labelled inferred; never raises a tier. Each row gets a
// neutral "why" chip. A fan/alt/local-ONLY story needs >=2 DISTINCT ranks to qualify on coverage (so
// a lone fan blog or a single alt post can't surface). Max 2 per publisher.
import { rankOf } from '../ranking/rank.js';
import { headlineQuality } from '../top-headlines/select.js'; // R17
import { isFilingNoise } from '../trending-v2/filing.js'; // X5.5g: SEC/EDGAR filing notices never "also move"

const LOW = new Set(['fan', 'alt', 'local']);
// R19 (a): lane vocabulary per page (Energy = the importance ENERGY_HUB terms); other lanes use the
// reader's own keyword hits. Business/finance are one lane; 'general'/'world' carry anything.
const LANE_TERMS = { bloom: /\b(oil|crude|natural gas|lng|gasoline|diesel|refiner(?:y|ies|ing)|pipelines?|power grid|electric grid|grid|ercot|utility|utilities|power plants?|nuclear|reactors?|data cent(?:er|re)s?|hyperscalers?|electricity|megawatts?|gigawatts?|petroleum|opec|shale|drilling|offshore wind|wind|solar|fuel cells?|hydrogen|microgrids?|energy|emissions|carbon|lithium|batter(?:y|ies)|storage)\b/gi };
const famOf = c => (/^(business|finance)$/.test(String(c || '')) ? 'business' : String(c || ''));
// R24: science / medical journals (Nature, Science, The Lancet, …) — by source name, the four the booth saw + peers.
const JOURNAL_RE = /^(nature|science|the lancet|lancet|nejm|new england journal of medicine|jama|bmj|cell|sciencedaily|science daily|phys\.org|pnas)\b/i;
export function isJournal(source) { return JOURNAL_RE.test(String(source || '').trim()); }
function offLane(itemCat, pageCat) { return !!(itemCat && pageCat && !/^(general|world)$/.test(itemCat) && famOf(itemCat) !== famOf(pageCat)); }
function laneTermsInTitle(title, pageCat, kwHits) {
  const t = String(title || ''); const found = new Set();
  const re = LANE_TERMS[pageCat]; if (re) for (const m of t.matchAll(re)) found.add(m[1].toLowerCase());
  for (const k of kwHits || []) if (new RegExp(`\\b${String(k).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(t)) found.add(String(k).toLowerCase());
  return found.size;
}

// pool: candidate articles (already cluster-annotated + promo-filtered + NOT already shown elsewhere).
// opts: { excludeKeys:Set, storyKey, kwMatch, cat, followedTeams:[], trendingHas, voiceFlag, max=5 }
//   kwMatch(a,cat) → array of matched keywords; trendingHas(a) → bool; voiceFlag(a) → {name,ago}|null.
// trendingHas (AG4) and voiceFlag (AG5) are optional and wired in by those items.
export function selectAlsoMoving(pool, opts = {}) {
  const { excludeKeys = new Set(), storyKey, kwMatch, cat, followedTeams = [], trendingHas, voiceFlag, max = 5, rejected = null } = opts;
  const key = storyKey || (a => (a.title || '').slice(0, 60).toLowerCase().replace(/\s+/g, ''));
  const out = [];
  const pubCount = {};
  for (const a of pool || []) {
    if (!a || !a.title || !a.link || excludeKeys.has(key(a))) continue;
    if (isFilingNoise(a.title)) continue;
    if (headlineQuality(a.title)) continue; // R17: clickbait / listicle / advice never "also moves"
    // R24: a science/medical journal needs ≥2 lane terms in the title on a topic page, whatever the reason
    if (cat && cat !== 'general' && isJournal(a.source) && laneTermsInTitle(a.title, cat, kwMatch ? (kwMatch(a, cat) || []) : []) < 2) { if (rejected) rejected.push({ title: String(a.title).slice(0, 80), cat: a.cat, reason: 'journal-off-lane' }); continue; } // X5.5g: "Form 4 …", "8-K …", "For: <date> By Investing.com"
    const pub = (a.source || '').toLowerCase();
    if ((pubCount[pub] || 0) >= 2) continue;

    const size = a._clusterSize || 1;
    const vf = voiceFlag && voiceFlag(a);
    const kwHits = kwMatch ? (kwMatch(a, cat) || []) : [];
    const teamHit = followedTeams.find(t => t && (a.title + ' ' + (a.desc || '')).toLowerCase().includes(String(t).toLowerCase()));
    let why = '';
    if (size >= 2) {
      // (a) multi-outlet coverage — but a fan/alt/local-only cluster needs >=2 distinct ranks.
      if (LOW.has(rankOf(a.source))) {
        const ranks = new Set((a._clusterSources || [a.source]).map(rankOf));
        if (ranks.size < 2) continue;
      }
      why = `${size} outlets`;
    } else if (vf) why = `${vf.name}${vf.ago ? ' · ' + vf.ago : ''} ↗`;
    else if (trendingHas && trendingHas(a)) why = 'Trending';
    else if (kwHits.length) {
      // R19 (a): a keyword hit on an item from OUTSIDE the page's lane (a Nature paper on Energy via
      // "hydrogen") needs ≥2 distinct lane terms in the TITLE — one shared word is not relevance.
      // R24: WIDE-DISCOVERY items (keyword web search) are stamped with the PAGE's cat (`_wide`), so the
      // cat test alone never fired live — their origin is off-lane by definition.
      if ((a._wide || offLane(a.cat, cat) || isJournal(a.source)) && laneTermsInTitle(a.title, cat, kwHits) < 2) { if (rejected) rejected.push({ title: String(a.title).slice(0, 80), cat: a.cat, reason: 'off-lane-keyword', keyword: kwHits[0] }); continue; }
      why = `Your keyword: ${kwHits[0]}`;
    }
    else if (teamHit) why = `Your team: ${teamHit}`;
    else continue;

    pubCount[pub] = (pubCount[pub] || 0) + 1;
    out.push({ item: a, why });
    if (out.length >= max) break;
  }
  return out;
}
