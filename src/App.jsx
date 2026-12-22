// MyNewsHub v26 — AI unified panel + search rebuild + General hero layout + gap fixes (read state, clustering, velocity trending, share, paywall, keyboard shortcuts, PWA, stats)
// ─────────────────────────────────────────────────────────────────────────────
// Builds on v25a. Completes the unified-design system. v25a established the
// foundation (NBC sans typography, modern pill bar, ~225 lines orphan cleanup);
// v25b adds the Google News grid pattern, per-vertical accents, simpler sidebar,
// and brings Business in line with Markets' Bloomberg treatment.
//
// Changes from v25a:
//
//  ── Google News grid (.gn-grid) ──
//  • New universal layout class for "list of articles" views
//  • Lead card (large with image, full-width) + 3-column equal grid below
//  • Applied to: General homepage, Sports article feed (below score strip),
//    Markets news section, Pop Culture, Bloom Energy
//  • Cards in the grid are unified .fc cards — same structure everywhere
//
//  ── Per-vertical accents (thin layer, not full replacement) ──
//  • General: neutral (homepage baseline, no extra accent)
//  • Sports: dark navy score strip + purple sport tabs preserved (signature)
//  • Markets: orange Bloomberg accent preserved + extended to Business
//  • Pop Culture: pink var(--accent-pink) top-border on cards, slightly bigger images
//  • Briefing: left-bar Morning Brew style (kept from v22b)
//  • Bloom Energy: blue var(--accent) light accent
//
//  ── Sidebar simplification ──
//  • Tabbed sidebar (Trending|Latest|Business|Sports) → single trending column
//  • Topics + Sources collapsible kept from v22a
//  • Less visual noise, one clear job per rail
//
//  ── Business Bloomberg styling ──
//  • Business page now uses same orange var(--amber) accent + dense card treatment
//    as Markets
//  • Cards stay unified .fc structure but with Bloomberg-style top accent
//
//  ── Storage ──
//  • Storage v25a_ → v25b_, migration from v25a/v24/v23/v22
// ─────────────────────────────────────────────────────────────────────────────

import { useState, useEffect, useLayoutEffect, useCallback, useMemo, useRef, Fragment, lazy, Suspense, startTransition } from 'react';
import { createPortal } from 'react-dom'; // AQ1: portal the More menu to body (escapes .nav-tabs overflow:hidden clip)
// Extracted, dependency-isolated capability modules (see src/modules/*/README.md)
import { clusterStories, laneMixDetail, hotClusterTopics, rankClusters, TREND_STOP, decodeEntities, capByPublisher, sameStory, sameStoryStrong, clusterKey } from './modules/clustering';
import { opinionLabel, contentClass, excludeFromBreadth } from './modules/opinion';
import { ogBudgetTake, ogBudgetState, ogNoteCached, OG_BUDGET_MAX as OG_BUDGET_MAX_ } from './modules/og-budget';
import { sourceStatus, unavailableCount, noteSourceLoad } from './modules/source-health/status';
import { SourceImage, hasUsableImage, isVideoUrl, repeatedImageUrls, imageVerdict } from './modules/source-image';
// AV.2 B6: CoveragePips retired (plain "N sources" text — ≤2 chip styles)
import { buildMergedUrl, parseMerged, cityAbbr, isSevere as wxSevere, conditionGlyph } from './modules/weather/wx.js'; // AL1/AN1: one weather fetch + header-band glyph
const WeatherSheet = lazy(() => import('./modules/weather/WeatherSheet.jsx')); // AL1: lazy weather detail
// R4 bundle: ShareControl is only handed to the (lazy) Podcasts page — load it lazily too
const ShareControl = lazy(() => import('./modules/share').then(m => ({ default: m.ShareControl })));
import { findConnections } from './modules/connections/connections.js';
import { qualifyBreaking, isPromoItem, isJunkTitle, hasStrongTerm } from './modules/breaking';
import { claimConnections, claimAcrossSections, makeClusterClaim } from './modules/dedup/railDedup';
import { ChipRow } from './modules/chip-row/ChipRow'; // T2: one shared sub-topic chip row
import { reconcileHeld } from './modules/stable-list/heldList';
import { partitionSatire } from './modules/satire';
import { rankByVelocity, signalFor } from '../lib/voices/velocity';
import { DEBUG, dbgRender, dbgPoll, dbgMount, dbgSwipe, DebugOverlay } from './modules/debug';
import { evaluateSwipe } from './modules/swipe-gesture';
import { useScores, configureScores, loadScores as loadScoresStore, anyLiveGame } from './state';
import { makeVoice, upsertVoice, removeVoice as removeVoiceModel, mergeVoices, clearTombstone, voiceId, VOICE_PLATFORMS } from './modules/voices/model';
// AG5: SEED_VOICES + the AetherHub roster are loaded lazily (see seedBase) so they stay OUT of the
// initial chunk — freeing room under the +1.1% cap for AG5.2/AG5.3/AG4.
// G4: code-split heavy, not-needed-at-first-paint surfaces. Home is never lazy.
// ChatBot is always mounted but not first-paint; ResolveModal is rare.
// AE2 bundle offset: the rail ConnectionsStrip (one use, below the fold) is split off the initial
// chunk; findConnections (logic) stays eager. A self-wrapping lazy keeps the call site unchanged.
const ConnectionsStripLazy = lazy(() => import('./modules/connections/ConnectionsStrip.jsx').then(m => ({ default: m.ConnectionsStrip })));
function ConnectionsStrip(props) { return <Suspense fallback={null}><ConnectionsStripLazy {...props} /></Suspense>; }
// AF1 bundle offset: StateOfPlay (~10.8KB) renders in the rail (isolated from the feed via
// .sop-hoist, and below the fold on phone) and loads its own data async, so it is split off the
// initial chunk; selectStateOfPlay (logic) stays eager. Self-wrapping lazy, null fallback (no
// empty box — the component owns its own skeleton/empty states once loaded).
const StateOfPlayLazy = lazy(() => import('./modules/state-of-play/StateOfPlay.jsx').then(m => ({ default: m.StateOfPlay })));
function StateOfPlay(props) { return <Suspense fallback={null}><StateOfPlayLazy {...props} /></Suspense>; }
const ResolveModal = lazy(() => import('./modules/voices/ResolveModal').then(m => ({ default: m.ResolveModal })));
const VoiceFinderModal = lazy(() => import('./modules/voices/VoiceFinderModal').then(m => ({ default: m.VoiceFinderModal })));
import { VoicesStrip } from './modules/voices/VoicesStrip';
// AE2 bundle offset: the extractor is imported on demand at its reader/analyze call site (below),
// not here, so it leaves the initial chunk.
// AE2 bundle offset: retrieval (retrieveFeedContext / buildFeedContextBlock) is used ONLY by the
// lazy ChatBot (src/modules/concierge), never in App.jsx — importing it here forced ~2KB of it
// into the initial chunk for nothing. Removed so the ranking module fits under the gzip cap.
// XPulse is click-to-load (nothing fetches until tapped) and renders only at feed position 2 /
// in the reader — never on the phone-Home first screen — so it is split off the initial chunk.
// A self-wrapping lazy component keeps every <XPulse/> call site unchanged; fallback={null}
// (the collapsed trigger is below the first screen and non-blocking).
const XPulseLazy = lazy(() => import('./modules/x-pulse').then(m => ({ default: m.XPulse })));
function XPulse(props) { return <Suspense fallback={null}><XPulseLazy {...props} /></Suspense>; }
// X3c (V6): selectStateOfPlay/filterSopByCategory no longer used in App — the SoP component/page keep their own.
import { rankHomeTop, freshTopStories, TOP_FRESH_H } from './modules/top-stories/select';
import { fiveThings, briefingSections, briefingAutoPlan } from './modules/briefing/fiveThings.js'; // R11, R21
import { dropBadScript } from './modules/title-script/index.js'; // R12
const scriptLog = () => { if (!DEBUG || typeof window === 'undefined') return null; window.__dbg = window.__dbg || {}; return (window.__dbg.titleScriptRejects = window.__dbg.titleScriptRejects || []); };
import { mergeSameEvent, topicKeyOf, collapseRendered } from './modules/top-stories/event.js';
import { confirmationRung } from './modules/ladder/index.js'; // C2
import { buildThreads } from './modules/threads/index.js'; // R57
import { ListenRoot, ListenButton } from './modules/listen/ListenStub.jsx'; // R47: stub only; engine + player are lazy
import { registerSpeakable, listen as listenCmd } from './modules/listen/registry.js';
import { setSessionLastVisit, pillLabel, isNewSince, getSessionLastVisit, useSeenAfterView, appliedLinks, scrollToFirstNew, splitSeen, sinceLabel } from './modules/since/index.js'; // C3
import { NewStoriesPill, CaughtUp } from './modules/since/NewPill.jsx'; // R49/R63
import { TodayStrip } from './modules/today/TodayStrip.jsx'; // R49 (stub; viewer + cards are lazy)
import { hook } from './modules/today/hook.js';
import { isEvergreen, subjectName } from './modules/evergreen/index.js'; // R41
import { importanceScore, whyItMatters as impWhyRaw, pickHero, expandMembers, coreFamilies, storyBreadth, clusterBreadth, countOutlets, registerCount, unifyBreakingCounts } from './modules/importance';
// R7: the "N outlets covering" chip reads the story's ONE breadth value, never a second count.
const impWhy = (parts, a) => impWhyRaw(parts && a ? { ...parts, outlets: storyBreadth(a).n } : parts); // U1/U4c/V2.1b: importance score + chip reason + hero-by-importance
import { setMarketQuotes, getMarketQuotes, subscribeMarketQuotes, marketMode } from './modules/market/quote-cache'; // U4c3/V2.2: shared ticker quotes → importance ctx + banner + market-day dominance
import { scoreStory, rankMode, coverageOf, isAlt as isAltSource, isCore, rankOf, interleaveByPublisher, ensureGeoMix, DOWNRANK, nonUsCultureDownrank, selectHero } from './modules/ranking';
import { selectAlsoMoving } from './modules/also-moving/select'; // AG3
import { selectForMe } from './modules/interests/forMe.js'; // AV.2 A3
import { familySet, outletFamily } from './modules/ranking/family.js'; // AV.2 J1b / B6
import { laneVerdict, isSportsContent, celebNamesFrom } from './modules/lanes/index.js'; // AV.2 J1c / B3
import { composePage, composeUsedSet, composeLayout, storyKeysOf } from './modules/compose/composePage'; // X3a: the pure page composer (dedupe cascade)
import { sourcesForSub } from './modules/feeds-sub'; // AH3.1: canonical sub keys
import { anyWholeWord, wholeWordMatch, isAcronymKey, caseSensitiveWholeWord } from './modules/text-match';
import { relTime, freshMs } from './modules/freshness'; // ADD-7.4: trustworthy dates + "3y ago" fix
import { houstonLocalSignal, neighbourhoodBoost, areaOf, followedBoost, ALL_AREAS } from './modules/houston'; // ADD-8: local relevance + CB neighbourhoods
import { getInterests, cycleMeta, setMeta, interestBoost, interestId } from './modules/interests/model'; // AJ3: unified interests
import { TopicTag } from './modules/topic-tag';
import { CatIcon, SHOW_CHIP_ICONS } from './modules/cat-icon';
import { cleanSourceName } from './modules/source-name';
import { SnapshotCard, CoverageList } from './modules/snapshot-card';
// Z7: lazy-split the phone/iPad-portrait Home surface off the initial chunk (it never renders on
// desktop). The Suspense fallback reserves full height so the chunk swap causes no layout shift.
const MobileHome = lazy(() => import('./modules/mobile-home').then(m => ({ default: m.MobileHome })));
import { FollowSourceContext, FollowSourceChip } from './modules/follow-source';
import { useMarkets } from './modules/markets-surface/useMarkets.js';
// AE2 bundle offset: the ~6KB MarketsSurface component renders only on the Markets tab, so it is
// split off the initial chunk; the tiny useMarkets hook stays eager. Self-wrapping lazy.
const MarketsSurfaceLazy = lazy(() => import('./modules/markets-surface/MarketsSurface.jsx').then(m => ({ default: m.MarketsSurface })));
function MarketsSurface(props) { return <Suspense fallback={null}><MarketsSurfaceLazy {...props} /></Suspense>; }
import { parseRoute, buildPath } from './modules/routing';
import { migrateFeedsZ2, migrateFeedsAE, FEEDS_MIG_V } from './modules/feeds-migrate';
import { PROMPT_VERSION } from '../lib/ai-models.js';
import { cleanTitle, dekIsRedundant, repeatedSuffixes, stripSuffixes } from '../lib/titles.js'; // AP5/AP4/AQ5: suffix + dek guards
import { createLastGood } from './modules/source-health/lastGood.js'; // R8
import { isRetiredFeed, hostBackoffMs } from '../lib/feed-hosts.js'; // AR3: retired-feed hiding + 429 backoff
import { selectTopHeadlines, laneForPage } from './modules/top-headlines/select.js'; // AV.2 A2
import { TIER_LABEL, tagProvenance, TierBadge } from './modules/provenance';
const ChatBot = lazy(() => import('./modules/concierge').then(m => ({ default: m.ChatBot })));
const AnalyzePanel = lazy(() => import('./modules/analyze/AnalyzePanel').then(m => ({ default: m.AnalyzePanel })));
// ADD-2 (lazy): the new AI-panel extras (Short|Detailed toggle, basis chip, thin-text block) — loaded
// only when a reader AI panel opens, so 0 bytes in the initial chunk.
const AiExtras = lazy(() => import('./modules/analyze/AiExtras').then(m => ({ default: m.AiExtras })));
const ArticleReader = lazy(() => import('./modules/reader/ArticleReader').then(m => ({ default: m.ArticleReader })));
// I2: full pages are code-split and lazy. Each has an idle prefetch (prefetchLazy) and a
// hover prefetch (prefetchPage) so the chunk is warm before the reader clicks its nav tab.
const PodcastsPage = lazy(() => import('./modules/podcasts/PodcastsPage').then(m => ({ default: m.PodcastsPage })));
const SourcesPage = lazy(() => import('./modules/sources/SourcesPage').then(m => ({ default: m.SourcesPage })));
const CustomizePanel = lazy(() => import('./modules/customize/CustomizePanel').then(m => ({ default: m.CustomizePanel })));
const BriefingPage = lazy(() => import('./modules/briefing/BriefingPage').then(m => ({ default: m.BriefingPage })));
const SportsPage = lazy(() => import('./modules/sports/SportsPage').then(m => ({ default: m.SportsPage })));
const StateOfPlayPage = lazy(() => import('./modules/state-of-play-page/StateOfPlayPage').then(m => ({ default: m.StateOfPlayPage })));
const DesignPage = lazy(() => import('./modules/design-page/DesignPage').then(m => ({ default: m.DesignPage }))); // U7: URL-only /design
const PAGE_IMPORTERS = { podcasts: () => import('./modules/podcasts/PodcastsPage'), sources: () => import('./modules/sources/SourcesPage'), briefing: () => import('./modules/briefing/BriefingPage'), sports: () => import('./modules/sports/SportsPage'),
  // AL3: More-menu destinations prefetch too (were missing → first open paid the chunk cost).
  trending: () => import('./modules/trending-v2/TrendingV2Section'), radar: () => import('./modules/radar/RadarPage'), voices: () => import('./modules/voices-page/VoicesPage') };
export const prefetchPage = (name) => { const f = PAGE_IMPORTERS[name]; return f ? Promise.resolve().then(f).catch(() => {}) : Promise.resolve(); };
// AQ1: navigating from More must survive a stale/failed page chunk — set the tab optimistically, retry
// the import once, and on a second failure do a full reload (fresh index + chunks). Pure + injectable.
export function navigateWithChunkRetry(name, onPick, { importer, reload } = {}) {
  try { onPick(name); } catch {}
  const imp = importer || PAGE_IMPORTERS[name];
  if (!imp) return Promise.resolve();
  const doReload = reload || (() => { try { if (typeof window !== 'undefined') window.location.reload(); } catch {} });
  return Promise.resolve().then(imp).catch(() => Promise.resolve().then(imp)).catch(() => { doReload(); });
}
if (typeof window !== 'undefined') window.__navRetry = navigateWithChunkRetry; // AQ1: failed-chunk test hook
// AQ1: a small ring buffer of the LAST 20 real events on the More toggle/menu, published to the
// ?debug report (window.__dbg.moreTrace) so a failure is diagnosable even when the menu never shows.
// Zero cost in production (writes only when window.__dbg exists, i.e. under ?debug=1).
export function recordMoreTrace(entry) {
  if (typeof window === 'undefined' || !window.__dbg) return;
  const a = window.__dbg.moreTrace = window.__dbg.moreTrace || [];
  a.push({ ts: (typeof performance !== 'undefined' ? Math.round(performance.now()) : Date.now()), ...entry });
  while (a.length > 20) a.shift();
}
// AL3: debug-only interaction timing (pointerdown → next 2 animation frames) + long-task capture.
// Zero cost when ?debug is off (guarded by DEBUG). Results land in window.__dbg.interaction and
// window.__dbg.longtasks for the Copy report. `DEBUG` is defined in ./modules/debug.
let _ltWired = false;
function markInteraction(label) {
  if (!DEBUG || typeof performance === 'undefined') return;
  if (!_ltWired && typeof PerformanceObserver !== 'undefined') {
    _ltWired = true;
    try { const po = new PerformanceObserver((l) => { try { window.__dbg = window.__dbg || {}; const a = window.__dbg.longtasks = window.__dbg.longtasks || []; for (const e of l.getEntries()) a.push(Math.round(e.duration)); } catch {} }); po.observe({ entryTypes: ['longtask'] }); } catch {}
  }
  const t0 = performance.now();
  const done = () => { try { window.__dbg = window.__dbg || {}; const m = window.__dbg.interaction = window.__dbg.interaction || {}; m[label] = Math.round(performance.now() - t0); } catch {} };
  requestAnimationFrame(() => requestAnimationFrame(done));
}
const prefetchCustomize = () => import('./modules/customize/CustomizePanel');
// AG2: "Right now across outlets" glance — lazy (not first paint).
// W5: AcrossOutlets retired — Connections (the locked cross-category component) is the single surface.
// AG3: "Also moving" strip — lazy (not first paint).
// AV.2 A2: the Top Headlines VIEW is a lazy chunk (selection stays in the main bundle for dedupe).
const TopHeadlinesLazy = lazy(() => import('./modules/top-headlines/TopHeadlines.jsx').then(m => ({ default: m.TopHeadlines })));
function TopHeadlines(props) { return <Suspense fallback={null}><TopHeadlinesLazy {...props}/></Suspense>; }
const AlsoMoving = lazy(() => import('./modules/also-moving/AlsoMoving').then(m => ({ default: m.AlsoMoving })));
const EnergyPrices = lazy(() => import('./modules/energy-prices/EnergyPrices').then(m => ({ default: m.EnergyPrices }))); // C4
// AJ2: Trending v2 — lazy surface (two lanes + why-lines + region toggle). Engine/signals are inside.
const TrendingV2Section = lazy(() => import('./modules/trending-v2/TrendingV2Section').then(m => ({ default: m.TrendingV2Section })));
// AJ3: For You lane — lazy; interest-matched stories with "because you follow X".
const ForYouLane = lazy(() => import('./modules/interests/ForYouLane').then(m => ({ default: m.ForYouLane })));
// AJ1: Search v2 full page — lazy (the small search input stays in the initial chunk).
const SearchV2Panel = lazy(() => import('./modules/search-v2/SearchV2Panel').then(m => ({ default: m.SearchV2Panel })));
// AI3: Radar tab — lazy chunk (0 bytes on first paint).
const VoicesPage = lazy(() => import('./modules/voices-page/VoicesPage').then(m => ({ default: m.VoicesPage }))); // R48
const RadarPage = lazy(() => import('./modules/radar/RadarPage').then(m => ({ default: m.RadarPage })));
const SmartBriefCard = lazy(() => import('./modules/smartbrief/SmartBriefCard').then(m => ({ default: m.SmartBriefCard }))); // AO5
const SourceHealthSheet = lazy(() => import('./modules/source-health/SourceHealthSheet').then(m => ({ default: m.SourceHealthSheet }))); // AQ2
const prefetchLazy = () => { import('./modules/concierge'); import('./modules/voices/ResolveModal'); import('./modules/x-pulse'); import('./modules/analyze/AnalyzePanel'); import('./modules/reader/ArticleReader'); prefetchCustomize(); Object.values(PAGE_IMPORTERS).forEach(f => f()); };
// Icons: single set (lucide-react), fixed size per context — item 7.
import { Settings, RefreshCw, Moon, Sun, User,
  Zap, Droplet, Leaf, TrendingUp, Scale, LayoutGrid, Film, Music, BookOpen, Laugh, Trophy,
  ChevronDown, X as XIcon, ExternalLink, Sparkles, Star, Check, ArrowRight,
  Home as HomeIcon, Search as SearchIcon, Menu as MenuIcon, FileText } from 'lucide-react';
import { isCloudSyncEnabled, hasCloudSession, getUserId, signInWithEmail, signOut, onAuthStateChange, loadProfileFromCloud, saveProfileToCloud, emitEvent } from './lib/cloudSync';

// ─── CATEGORIES ───────────────────────────────────────────────────────────────
// One brand accent across all sections — hierarchy comes from type, not colour-coded
// boxes (editorial-premium, FT/NBC). Section identity is the label text itself.
const CATS = {
  // P1/P3: each category carries its own muted identity colour (the --cat-*-text token, >=4.5:1
  // on surface) instead of the single brand accent. This colours the EXISTING category signals
  // (source/eyebrow text, the SoP label rule, active trending chips) — no new elements — so the
  // app reads by category the way the AetherHub look wants. The brand navy --accent stays on the
  // nav pill, buttons, links and focus rings (those use var(--accent) directly, not cc.color).
  general:    { label:'News',         color:'var(--cat-general-text)',    bg:'var(--accent-bg)', emoji:'' },
  sports:     { label:'Sports',       color:'var(--cat-sports-text)',     bg:'var(--accent-bg)', emoji:'' },
  business:   { label:'Business',     color:'var(--cat-business-text)',   bg:'var(--accent-bg)', emoji:'' },
  finance:    { label:'Markets',      color:'var(--cat-finance-text)',    bg:'var(--accent-bg)', emoji:'' },
  bloom:      { label:'Energy',       color:'var(--cat-bloom-text)',      bg:'var(--accent-bg)', emoji:'' },
  tech:       { label:'AI & Tech',    color:'var(--cat-tech-text)',       bg:'var(--accent-bg)', emoji:'' },
  popculture: { label:'Pop Culture',  color:'var(--cat-popculture-text)', bg:'var(--accent-bg)', emoji:'' },
  comedy:     { label:'Comedy',       color:'var(--cat-comedy-text)',     bg:'var(--accent-bg)', emoji:'' },
  health:     { label:'Health & Longevity', color:'var(--cat-health-text)', bg:'var(--accent-bg)', emoji:'' },
};

// ── Energy subsector tagging (Pass L item 3) — classify an Energy (bloom) story into
// the industry-standard segments so its badge reads e.g. "Downstream" instead of a
// generic "Energy" wherever it surfaces (Top Stories, General, State of Play, Trending).
// This does NOT create new filter categories — the Energy sub-tab rail is unchanged; it
// only labels the article. Checked most-specific first; a story with no oil-&-gas value-
// chain signal (e.g. pure clean-energy/policy) returns null and keeps the "Energy" label.
const ENERGY_SUBSECTORS = [
  { key:'petrochemical', label:'Petrochemical', kws:['petrochemical','petrochemicals','ethylene','propylene','olefin','olefins','naphtha','steam cracker','cracker plant','polyethylene','polypropylene','polymer','plastics','pvc','resin','feedstock','chemical plant'] },
  { key:'downstream',    label:'Downstream',    kws:['refinery','refineries','refining','downstream','gasoline','diesel','jet fuel','retail fuel','fuel station','petrol station','pump price','refined product','crack spread','fuel terminal','marketing margin'] },
  { key:'upstream',      label:'Upstream',      kws:['upstream','exploration','drilling','offshore drill','shale','fracking','frack','wellhead','oil well','rig count','e&p','wildcat','seismic','reserves','appraisal','spud','oilfield production'] },
  { key:'oilgas',        label:'Oil & Gas',     kws:['oil','crude','opec','pipeline','lng','barrel','brent','wti','petroleum','midstream','natural gas','gas field'] },
];
function energySubsector(a) {
  if (!a) return null;
  const t = ((a.title || '') + ' ' + (a.desc || '')).toLowerCase();
  for (const s of ENERGY_SUBSECTORS) { if (s.kws.some(k => t.includes(k))) return s; }
  return null;
}
// Badge shown for a story's category. For Energy stories that carry a subsector signal,
// the specific subsector wins; everything else uses its category label.
function catBadge(a) {
  const cc = CATS[a && a.cat] || CATS.general;
  if (a && a.cat === 'bloom') { const s = energySubsector(a); if (s) return { label: s.label, color: cc.color, subsector: s.key }; }
  return { label: cc.label, color: cc.color, subsector: null };
}

// X2a: one story once per page. Reuses the SAME cluster identity the rest of the app uses —
// clusterKey (first-10-word normalized title) catches exact + whitespace/punctuation variants, and
// sameStory (shared cluster members OR bigram-Jaccard >= 0.28) catches near-duplicates that the
// first-60-char dedupe() misses (e.g. the three NY Post "Martha Stewart apology" headlines). The
// FIRST occurrence is kept; if the feed carries cluster members we surface the existing "N sources"
// treatment downstream. No new clustering — just applied to every category feed, not only Home.
function onePerCluster(items) {
  const kept = [];
  const keys = new Set();
  for (const a of (items || [])) {
    if (!a || !a.title) continue;
    const ck = clusterKey(a.title);
    if (ck && keys.has(ck)) continue;
    if (kept.some(k => sameStory(k, a))) continue;
    kept.push(a);
    if (ck) keys.add(ck);
  }
  return kept;
}

// X2b: is a story's category label TRUSTWORTHY on a mixed surface? We have no content classifier —
// a story's `.cat` is just the feed it was fetched from (see conformance-X0.md). So on mixed
// surfaces (Home Top Stories, State of Play) we only show the category label when the story's OWN
// text confirms that category via the EXISTING keyword matcher (kwMatch). When it cannot confirm
// (e.g. a tornado-risk story fetched from the sports source The Spun contains no sports keyword),
// we show NO label rather than guess a wrong one. A full re-classification would need a new
// classifier/rule — reported as a proposal in the batch report, NOT built here.
function labelConfirmed(a, kwFor) {
  if (!a || !a.cat) return false;
  const confirmed = a.cat === 'general' ? true // "News" is the catch-all, never a contradiction
    : (() => { try { return (kwFor(a, a.cat) || []).length > 0; } catch { return true; } })();
  // Y4: under ?debug=1 record each mixed-surface label decision (keyed by title so repeats collapse)
  // so the label-confirmation audit can tally how many labels the kwMatch rule suppresses vs the
  // naive "always show the feed category" baseline — per surface, per category, with examples. No
  // network, no behaviour change.
  if (DEBUG && typeof window !== 'undefined' && a.title) {
    const d = (window.__dbg = window.__dbg || {});
    (d.labels = d.labels || {})[a.title] = { cat: a.cat, confirmed, source: a.source || '' };
  }
  return confirmed;
}

// Cover image with a REAL labeled fallback. Fills its (position:relative) parent: a
// branded placeholder sits underneath and the <img> loads on top; if the src is missing
// OR fails to load (e.g. a hotlink-protected source like Thoroughbred Daily News that
// 403s cross-site requests), the <img> hides and the labeled placeholder shows through —
// never a blank box. Replaces bare `background-image` divs, which can't detect failure.
function CoverImg({ src, label, alt = '' }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => { setFailed(false); }, [src]);
  return (
    <>
      <div className="cover-img-ph"><span className="cover-img-ph-label">{label || 'MyNewsHub'}</span></div>
      {src && !failed && (
        <img className="cover-img" src={src} alt={alt} loading="lazy" onError={() => setFailed(true)}/>
      )}
    </>
  );
}

// X1: the ONE image path lives in ./modules/source-image (imported at the top as SourceImage).

// One consistent line-icon (Feather stroke) for settings/customize affordances —
// inherits text colour, single stroke weight. Replaces the old gear emoji in chrome.
// Icon sizing scale — one fixed size per context (item 7). Nav/action icons in the
// top bar, action icons on buttons, and small inline meta icons each get one size.
const ICON = { nav: 16, action: 15, meta: 13, header: 20 }; // U4: header utility icons render at 20
const IconGear = ({size=ICON.meta}) => (
  <Settings size={size} strokeWidth={1.9} style={{flexShrink:0,verticalAlign:'-2px'}} aria-hidden="true"/>
);

// Order for mobile swipe-left/right navigation between categories.
// Matches the mobile chip bar order so swiping feels like advancing the chips.
// v24a: Swipe order matches the mobile chip bar order. Today is removed;
// General is the home position so swipes start from there.
// D1: 'health' added in its chip-bar position (after Sports); the stray 'finance'
// (which has no mobile chip — it is folded into Business) is dropped so every swipe
// target is a reachable chip, keeping this list a true mirror of MOBILE_CHIPS.
const SWIPE_ORDER = ['general','business','bloom','tech','sports','health','popculture'];
// M4.3: the pages where left/right swipe-to-change-category is ARMED. Home (`general`) is a
// sectioned hub, not a category, so swipe is OFF there (category-hopping off Home is
// unexpected); the six category pages keep it. Navigation still steps through SWIPE_ORDER,
// so swiping right off the first category can still land on Home — you just can't swipe once
// there. Flip Home back on in one line by adding 'general' here. The bottom bar + chip bar
// remain the primary way to move; nothing is removed.
const SWIPE_PAGES = ['business','bloom','tech','sports','health','popculture'];
// N5: iPad-portrait sectioned Home — experiment behind a single flag, DEFAULT OFF. When true,
// the phone Home's sectioned surface (<MobileHome/>) also renders at 641–900px (iPad portrait)
// in place of the desktop FeedPage, and the duplicate header scores band is hidden there. With
// the flag OFF, every gate below short-circuits to false, so the output is identical to today.
const IPAD_PORTRAIT_SECTIONS = false;
// AV.2 A3: ONE page structure on every device. The phone Home now uses the same FeedPage narrow path
// as every other page (Top Stories → Top Headlines → Latest → For Me → Also Moving → Trending →
// Connections) instead of the sectioned <MobileHome/>. One-line rollback: set this to true.
const PHONE_SECTIONED_HOME = false;
// X3c (V6): category/Home State of Play is fully removed (rail = Developing → Trending →
// Connections; the composer places the feed column explicitly). The full "All top stories" page
// (the 'stateofplay' tab) and the entity/team StateOfPlay hubs are separate views and remain.

const TICKERS = [
  { sym:'BE',      label:'Bloom Energy', short:'BE', color:'var(--accent)' }, // W6: show the real NYSE symbol (BE), not the cryptic "BLOOM"; full name in the title attr
  { sym:'CL=F',    label:'Crude Oil',    short:'OIL',   color:'var(--green)' },
  // D3: fetch 'BTC-USD' (actual Bitcoin). Plain 'BTC' on Yahoo is a ~$36 Grayscale
  // fund, which is what produced the bogus "$36.86" tile. `short` keeps the label tidy.
  { sym:'BTC-USD', label:'Bitcoin', short:'BTC', color:'var(--amber)' },
];

// D3: price decimals by instrument. True indices (^GSPC/^DJI/^IXIC) show whole
// numbers; everything else — gas (NG=F), oil (CL=F), crypto, equities — shows 2
// decimals. Fixes natural gas rendering as "3" under the indices' 0-decimal format.
// AA4.4: a ticker never renders a mysterious faded/blank tile. When a quote has a price but no
// finite change (market closed / stale), show a neutral "Closed" at the same colour as the rest —
// not a faded disabled look — with an explanatory title/aria-label on the tile.
function TkChg({ q, sym }) {
  if (!q) return null;
  if (!Number.isFinite(q.pct)) return <span className="ss-tk-chg ss-tk-closed">Closed</span>;
  const up = q.chg >= 0;
  // U2: commodity futures (CL=F oil, NG=F gas — any `=F` symbol) show the ± move in a NEUTRAL colour,
  // never red/green. A daily oil/gas move is information, not a gain/loss. Equity indices keep up/down.
  const neutral = /=F$/.test(sym || '');
  // AQ10.5: a move of ±2% or more carries a subtle tinted band (up/down tokens) so big movers stand out.
  const big = Math.abs(q.pct) >= 2;
  const cls = neutral ? 'neutral' : (up ? 'up' : 'down');
  return <span className={`ss-tk-chg tnum ${cls}${big && !neutral ? ' ss-tk-big' : ''}`}>{up ? '+' : '−'}{Math.abs(q.pct).toFixed(2)}%</span>;
}
const fmtQuotePrice = (sym, price) =>
  Number(price).toLocaleString('en-US', /^\^/.test(sym)
    ? { maximumFractionDigits: 0 }
    : { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// X3b: the in-column MarketMoveBanner is removed — the status-strip ticker already carries the move
// and the hero keeps its inline market chip, so a second in-feed banner was redundant.

const PODCAST_FEEDS = [
  { name:'Joe Rogan Experience', host:'Joe Rogan',         url:'https://feeds.megaphone.fm/GLT1412515089',   emoji:'' },
  { name:'Ben Shapiro Show',     host:'Ben Shapiro',       url:'https://feeds.megaphone.fm/BVDWV5370667266', emoji:'' },
  { name:'Tucker Carlson Show',  host:'Tucker Carlson',    url:'https://feeds.megaphone.fm/RSV1597324942',   emoji:'' },
  { name:'Candace',              host:'Candace Owens',     url:'https://feeds.megaphone.fm/candace',         emoji:'' },
  { name:'Morning Wire',         host:'Daily Wire',        url:'https://feeds.megaphone.fm/BVDWV8747925072', emoji:'' },
  { name:'All-In Podcast',       host:'Chamath & Besties', url:'https://allinchamathjason.libsyn.com/rss',   emoji:'' },
  { name:'Flagrant',             host:'Andrew Schulz',     url:'https://feeds.megaphone.fm/APPI6857213837',  emoji:'' },
  { name:'NPR Politics',         host:'NPR',               url:'https://feeds.npr.org/510310/podcast.xml',   emoji:'' },
  { name:'Marketplace',          host:'APM',               url:'https://feeds.publicradio.org/public_feeds/marketplace-pm/rss/rss', emoji:'' },
];

const DEFAULT_KW = {
  general:    ['Houston','Texas','Trump','Congress','White House','geopolitical','AI','tech','Iran','tariffs'],
  sports:     ['Texans','Rockets','Astros','Braves','Kentucky','Clemson','NFL','MLB','NBA','CFB','recruiting','transfer portal'],
  business:   ['energy','oil','gas','data center','ERCOT','LNG','power grid','onshoring','AI','infrastructure'],
  finance:    ['investing','real estate','stock market','interest rates','Fed','inflation','crypto','portfolio'],
  bloom:      ['Bloom Energy','fuel cell','hydrogen','microgrid','distributed power','data center','onshoring','industrial energy','utility','ERCOT'],
  tech:       ['AI','artificial intelligence','OpenAI','Anthropic','Google','Apple','Microsoft','NVIDIA','semiconductor','startup','LLM','AGI','robotics','chip'],
  popculture: ['celebrity','movie','TV','streaming','Hollywood','music','album','box office','Grammy','Billboard','viral','red carpet'],
  comedy:     ['satire','parody','humor','comedy'],
  health:     ['longevity','healthspan','sleep','nutrition','metabolic health','supplements','exercise','fasting','VO2 max','protein','zone 2','glucose','cardiovascular','Alzheimer','muscle','omega-3','sauna','biomarkers'],
};

const DEFAULT_FEEDS = {
  general: [
    // Z2: NEWS is headlines-first. The clearly non-news publishers that were in the general bucket
    // are reclassified to the category they belong to (per-feed cat override) so they no longer
    // qualify as General lead / Top stories / breaking — they still appear on their category page and
    // in its sections. Moved (old -> new): TechCrunch -> tech (already present there; removed here),
    // CNBC Top News -> business, Morning Brew -> business, Bloomberg (markets) -> finance. Left as
    // general: BBC, NPR, Fox, NY Post, The Hill, Washington Times, Guardian US, Axios, Breitbart,
    // KHOU, Chron, Morning Wire.
    { name:'BBC News',          url:'https://feeds.bbci.co.uk/news/rss.xml',                                    on:true },
    { name:'NPR News',          url:'https://feeds.npr.org/1001/rss.xml',                                       on:true },
    { name:'Fox News',          url:'https://moxie.foxnews.com/google-publisher/latest.xml',                    on:true },
    { name:'NY Post',           url:'https://nypost.com/feed/',                                                 on:true },
    { name:'The Hill',          url:'https://thehill.com/homenews/feed/',                                       on:true },
    { name:'Washington Times',  url:'https://www.washingtontimes.com/rss/headlines/news/',                      on:true },
    { name:'The Guardian US',   url:'https://www.theguardian.com/us/rss',                                       on:true },
    { name:'Axios',             url:'https://api.axios.com/feed/',                                              on:true },
    { name:'Breitbart',         url:'https://feeds.feedburner.com/breitbart',                                   on:true },
    // KHOU + Chron stay FETCHED (they power the Houston Local strip) but are ranked `local`
    // (RANK_BY_NAME), so AE2/AE3 keep them out of News Top now / lead / Breaking unless the
    // Houston gate opens (>=2 outlets or a major-event term). AE7 tags them `local` on devices.
    { name:'KHOU Houston',      url:'https://www.khou.com/feeds/syndication/rss/news',                          on:true },
    { name:'Chron.com',         url:'https://www.chron.com/rss/feed/News-270.php',                              on:true },
    // ADD-8: HYPERLOCAL sources for CB's neighbourhoods (evidence in docs/verification/batch-AI-local-
    // sources.md). The Buzz Magazines covers Bellaire / West University / River Oaks / Memorial /
    // Tanglewood; Community Impact runs a "Bellaire–Meyerland–West University" and a "Heights–River
    // Oaks–Montrose" edition. Fetched via Google-News site-search (reliable RSS; same pattern as the
    // AP/Reuters feeds), ranked `local`, UNVERIFIED until CB's device runs the Source test (AE9).
    { name:'The Buzz Magazines', url:'https://news.google.com/rss/search?q=site:thebuzzmagazines.com%20when:14d&hl=en-US&gl=US&ceid=US:en', on:true, _ae:true, tier:'inferred' },
    { name:'Community Impact',   url:'https://news.google.com/rss/search?q=site:communityimpact.com%20when:7d%20(Bellaire%20OR%20Meyerland%20OR%20%22West%20University%22%20OR%20%22River%20Oaks%22%20OR%20Meyerland)&hl=en-US&gl=US&ceid=US:en', on:true, _ae:true, tier:'inferred' },
    { name:'Morning Wire',      url:'https://feeds.megaphone.fm/BVDWV8747925072',                               on:true },
    // ── AE1 core NEWS additions (UNVERIFIED until CB's device runs the Source test, AE9) ──
    { name:'AP (Google News)',  url:'https://news.google.com/rss/search?q=when:1d%20site:apnews.com&hl=en-US&gl=US&ceid=US:en', on:true, _ae:true, tier:'inferred' },
    { name:'Reuters (Google News)', url:'https://news.google.com/rss/search?q=when:1d%20site:reuters.com&hl=en-US&gl=US&ceid=US:en', on:true, _ae:true, tier:'inferred' },
    { name:'CBS News',          url:'https://www.cbsnews.com/latest/rss/main',                                  on:true, _ae:true },
    { name:'ABC News',          url:'https://feeds.abcnews.com/abcnews/topstories',                             on:true, _ae:true },
    { name:'NBC News',          url:'https://feeds.nbcnews.com/nbcnews/public/news',                            on:true, _ae:true },
    { name:'CNN',               url:'http://rss.cnn.com/rss/cnn_topstories.rss',                                on:true, _ae:true },
    { name:'The New York Times',url:'https://rss.nytimes.com/services/xml/rss/nyt/HomePage.xml',                on:true, _ae:true },
    { name:'Wall Street Journal', url:'https://feeds.content.dowjones.io/public/rss/RSSWorldNews',              on:true, _ae:true },
    { name:'Politico',          url:'https://rss.politico.com/politics-news.xml',                               on:true, _ae:true },
    { name:'Google News — Top stories', url:'https://news.google.com/rss?hl=en-US&gl=US&ceid=US:en',            on:true, _ae:true, tier:'inferred' },
    // ALT lane (AE1.3b) — "alternative perspective", never leads/breaks/raises a tier.
    { name:'The Daily Wire',    url:'https://www.dailywire.com/feeds/rss.xml',                                  on:true, _ae:true, _alt:true },
  ],
  sports: [
    // ESPN via its supported JSON news API (site.api.espn.com) — the old
    // www.espn.com/espn/rss/* feeds returned 200 with a non-RSS body (0 items).
    { name:'ESPN NFL',             url:'https://site.api.espn.com/apis/site/v2/sports/football/nfl/news',       on:true },
    { name:'ESPN NBA',             url:'https://site.api.espn.com/apis/site/v2/sports/basketball/nba/news',     on:true },
    { name:'ESPN MLB',             url:'https://site.api.espn.com/apis/site/v2/sports/baseball/mlb/news',       on:true },
    { name:'ESPN CFB',             url:'https://site.api.espn.com/apis/site/v2/sports/football/college-football/news',        on:true },
    { name:'ESPN CBB',             url:'https://site.api.espn.com/apis/site/v2/sports/basketball/mens-college-basketball/news', on:true },
    { name:'CBS Sports NFL',       url:'https://www.cbssports.com/rss/headlines/nfl',                           on:true },
    { name:'CBS Sports NBA',       url:'https://www.cbssports.com/rss/headlines/nba',                           on:true },
    { name:'CBS Sports MLB',       url:'https://www.cbssports.com/rss/headlines/mlb',                           on:true },
    { name:'CBS Sports CFB',       url:'https://www.cbssports.com/rss/headlines/college-football',              on:true },
    { name:'CBS Sports CBB',       url:'https://www.cbssports.com/rss/headlines/college-basketball',            on:true },
    { name:'Pro Football Talk',    url:'https://www.nbcsports.com/profootballtalk.rss',                         on:true },
    { name:'Yahoo Sports',         url:'https://sports.yahoo.com/rss/',                                         on:true },
    { name:'OutKick',              url:'https://www.outkick.com/feed/',                                              on:true },
    { name:'Baseball America',     url:'https://www.baseballamerica.com/feed/',                                      on:false },
    { name:'247Sports',            url:'https://247sports.com/Page/College-Sports-News-and-Recruiting-100021/Feeds/', on:true, note:'blocked-by-publisher', blocked:'publisher', blockedReason:'bot challenge (406)' }, // R28: primary never requested · R26: bot challenge on every probe — fallback only, never spoofed
    { name:'On3 Recruiting',       url:'https://www.on3.com/feed/',                                             on:true },
    { name:'The Spun',             url:'https://thespun.com/.rss/full/',                                        on:true },
    // Horse racing
    { name:'BloodHorse',           url:'https://www.bloodhorse.com/horse-racing/feeds/news/all-news',                          on:true },
    { name:'Thoroughbred Daily News', url:'https://www.thoroughbreddailynews.com/feed/',                         on:true },
    { name:'Horse Race Nation',    url:'https://www.horseracingnation.com/rss/newsfeed.aspx',                                      on:true, fallbackUrl:'https://news.google.com/rss/search?q=when:2d%20site:horseracingnation.com&hl=en-US&gl=US&ceid=US:en' }, // AH2: code 0; GNews on the real domain
    { name:"America's Best Racing", url:'https://www.americasbestracing.net/rss.xml',                            on:true },
    { name:'Daily Racing Form',    url:'https://www.drf.com/news/rss/news',                                      on:false },
    // Golf — GolfWeek / Golf Digest / Golf Channel / No Laying Up all went dead (404/403).
    { name:'Golf.com',             url:'https://golf.com/feed/',                                                on:true },
    { name:'ESPN Golf',            url:'https://site.api.espn.com/apis/site/v2/sports/golf/pga/news',           on:true },
    { name:'Golf Monthly',         url:'https://www.golfmonthly.com/feeds.xml',                                      on:true },
    // ── AE1 core SPORTS additions (UNVERIFIED until CB's device runs the Source test, AE9).
    //   The Spun / OutKick / 247Sports / On3 are ranked `fan` (RANK_BY_NAME) so they never lead
    //   Top now or trigger Breaking; racing/golf appear only under their own chips (AE6). ──
    { name:'The Athletic',         url:'https://news.google.com/rss/search?q=when:1d%20site:nytimes.com/athletic&hl=en-US&gl=US&ceid=US:en', on:true, _ae:true },
    { name:'Fox Sports',           url:'https://api.foxsports.com/v2/content/optimized-rss?partnerKey=MB0Wehpmuj2lUhuRhQaafhBjAJqaPU244mlTDK1i&size=30',      on:true, _ae:true },
    { name:'Sports Illustrated',   url:'https://www.si.com/feed',                              on:true, _ae:true },
    { name:'Bleacher Report',      url:'https://feeds.bleacherreport.com/articles',                             on:true, _ae:true }, // T4: real feed (704 items verified) — was bleacherreport.com/articles/feed (404)
    { name:'Google News — Sports', url:'https://news.google.com/rss/headlines/section/topic/SPORTS?hl=en-US&gl=US&ceid=US:en', on:true, _ae:true, tier:'inferred' },
    // AG2.2: general top-headline sports outlets for the "Across outlets" glance.
    { name:'ESPN',                 url:'https://www.espn.com/espn/rss/news',                                   on:true, _ae:true },
    { name:'NBC Sports',           url:'https://news.google.com/rss/search?q=when:2d%20site:nbcsports.com&hl=en-US&gl=US&ceid=US:en', on:true, _ae:true, tier:'inferred' },
  ],
  business: [
    // AE1.2: the seven energy/data-center feeds that also live in `bloom` were removed from
    // `business` so every feed has ONE home category (Oilprice, Utility Dive, Data Center
    // Dynamics, Power Magazine, Rigzone, Canary Media → bloom; MIT Tech Review → tech only).
    // Cross-category visibility stays via clustering / Top stories. AE1 core adds: Reuters
    // Business + WSJ Business (Google News / publisher feeds). (new = UNVERIFIED)
    { name:'NPR Business',           url:'https://feeds.npr.org/1006/rss.xml',                                  on:true },
    { name:'CNBC Business',          url:'https://www.cnbc.com/id/10001147/device/rss/rss.html',                on:true },
    { name:'CNBC Top News',          url:'https://www.cnbc.com/id/100003114/device/rss/rss.html',               on:true }, // Z2: moved from general
    { name:'Morning Brew',           url:'https://www.morningbrew.com/feed',                                    on:true }, // Z2: moved from general
    { name:'The Guardian Business',  url:'https://www.theguardian.com/business/rss',                            on:true },
    { name:'CNBC Tech',              url:'https://www.cnbc.com/id/19854910/device/rss/rss.html',                on:true },
    // ── AE1 additions (UNVERIFIED until the Source test runs on CB's device, AE9) ──
    { name:'Reuters Business (Google News)', url:'https://news.google.com/rss/search?q=when:1d%20site:reuters.com%20business&hl=en-US&gl=US&ceid=US:en', on:true, _ae:true },
    { name:'WSJ Business',           url:'https://feeds.content.dowjones.io/public/rss/WSJcomUSBusiness',       on:true, _ae:true },
    // ALT lane (AE1.3b) — shown, labelled "alternative perspective", never leads/breaks.
    { name:'ZeroHedge',              url:'https://feeds.feedburner.com/zerohedge/feed',                         on:true, _ae:true, _alt:true },
    // R60 (CB, 2026-12-22): Watcher Guru REMOVED from Business — no public feed; its Google News proxy was the
    // failing step. It lives on as a Voices entry (seed, Alt view; CB-named handle confirmed via Accept).
  ],
  finance: [
    { name:'MarketWatch',   url:'https://feeds.marketwatch.com/marketwatch/topstories/',                        on:true },
    { name:'Bloomberg',     url:'https://feeds.bloomberg.com/markets/news.rss',                                 on:true }, // Z2: moved from general (markets)
    { name:'Yahoo Finance', url:'https://news.google.com/rss/search?q=when:2d%20site:finance.yahoo.com&hl=en-US&gl=US&ceid=US:en',                                      on:true },
    { name:'Motley Fool',   url:'https://www.fool.com/feeds/index.aspx',                                        on:true },
    { name:'BiggerPockets', url:'https://www.biggerpockets.com/blog/feed',                                      on:true },
    { name:'CNBC Finance',  url:'https://www.cnbc.com/id/10000664/device/rss/rss.html',                         on:true },
  ],
  bloom: [
    // AE1.2: MIT Tech Review removed here (tech only). AE6: `sub` hints route a feed into the
    // Oil & Gas 3rd-level chips (upstream/midstream/downstream) and Policy. (new = UNVERIFIED)
    { name:'Oilprice.com',          url:'https://oilprice.com/rss/main',                                        on:true, sub:'upstream' },
    { name:'Utility Dive',          url:'https://www.utilitydive.com/feeds/news/',                               on:true, sub:'power' },
    { name:'Data Center Dynamics',  url:'https://www.datacenterdynamics.com/en/rss/',                            on:true, sub:'datacenter' },
    { name:'Power Magazine',        url:'https://www.powermag.com/feed/',                                        on:true, sub:'power' },
    { name:'CNBC Energy',           url:'https://www.cnbc.com/id/19836768/device/rss/rss.html',                  on:true },
    { name:'Canary Media',          url:'https://www.canarymedia.com/rss',                                       on:true, sub:'clean' },
    { name:'Rigzone',               url:'https://www.rigzone.com/news/rss/rigzone_latest.aspx',                   on:true, sub:'upstream' },
    { name:'Data Center Frontier',  url:'https://news.google.com/rss/search?q=when:3d%20%22data%20center%20frontier%22&hl=en-US&gl=US&ceid=US:en',                                on:true,  tier:'reported', sub:'datacenter' }, // AH2: thin (2 items) — merge GNews on the publisher name
    // ── AE1 additions (UNVERIFIED until CB's device runs the Source test, AE9). More energy
    //   depth (World Oil, Oil & Gas Journal, Offshore, Pipeline & Gas Journal, Hart) is listed
    //   verified-URL-pending in the sources doc — added under the +0.5% bundle cap in a follow-up. ──
    { name:'Natural Gas Intelligence', url:'https://www.naturalgasintel.com/feed/',                             on:true, _ae:true, sub:'midstream' },
    { name:'Hydrocarbon Processing', url:'https://www.hydrocarbonprocessing.com/rss',                           on:true, _ae:true, sub:'downstream' },
    { name:'EIA Today in Energy',   url:'https://www.eia.gov/rss/todayinenergy.xml',                             on:true, _ae:true, tier:'verified', sub:'policy', blocked:'publisher', blockedReason:'blocks datacenter requests' }, // R28: 403 from Vercel even with honest headers (R27) — primary never requested
    { name:'American Petroleum Institute (Google News)', url:'https://news.google.com/rss/search?q=%22American%20Petroleum%20Institute%22%20when:7d&hl=en-US&gl=US&ceid=US:en', on:true, _ae:true, sub:'policy' }, // AG1: name search (site:api.org returned nothing)
    // ── AF5: energy trade depth. World Oil + OGJ serve application/rss+xml 200 (publisher-listed
    //   feed URLs), item-level pending CB's device Source test → UNVERIFIED (no tier). The app
    //   encodeURIComponent()s the URL once, so the raw OGJ `input={...}` is stored literally.
    //   Offshore Magazine, Pipeline & Gas Journal and Hart Energy are UNVERIFIED-pending in the
    //   sources doc — their public RSS URL 404s / is unresolved, so no guessed URL is shipped. ──
    { name:'World Oil',                     url:'https://www.worldoil.com/rss?feed=news',                                                        on:true, _ae:true, sub:'upstream' },
    { name:'Oil & Gas Journal',             url:'https://www.ogj.com/__rss/website-scheduled-content.xml?input={"sectionAlias":"general-interest"}',       on:true, _ae:true, sub:'upstream' },
    { name:'Oil & Gas Journal — Pipelines', url:'https://www.ogj.com/__rss/website-scheduled-content.xml?input={"sectionAlias":"pipelines-transportation"}', on:true, _ae:true, sub:'midstream' },
  ],
  popculture: [
    { name:'Variety',           url:'https://variety.com/feed/',                                  on:true },
    { name:'IndieWire',         url:'https://www.indiewire.com/feed/',                            on:true },
    { name:'Collider',          url:'https://collider.com/feed/',                                 on:true },
    { name:'The AV Club',       url:'https://www.avclub.com/rss',                                 on:true },
    { name:'Hollywood Reporter',url:'https://www.hollywoodreporter.com/feed/',                    on:true },
    { name:'Vanity Fair',       url:'https://www.vanityfair.com/feed/rss',                        on:true },
    { name:'BuzzFeed Celebrity',url:'https://www.buzzfeed.com/celebrity.xml',                     on:true },
    { name:'Rolling Stone',     url:'https://www.rollingstone.com/feed/',                         on:true },
    { name:'Pitchfork',         url:'https://pitchfork.com/rss/news/',                            on:true },
    { name:'Billboard',         url:'https://www.billboard.com/feed/',                            on:true },
    { name:'Deadline',          url:'https://deadline.com/feed/',                                 on:true },
    { name:'Screen Rant',       url:'https://screenrant.com/feed/',                               on:true },
    { name:'NME',               url:'https://www.nme.com/feed/',                                  on:false },
  ],
  tech: [
    { name:'TechCrunch',        url:'https://techcrunch.com/feed/',                               on:true },
    { name:'The Verge',         url:'https://www.theverge.com/rss/index.xml',                     on:true },
    { name:'Wired',             url:'https://www.wired.com/feed/rss',                             on:true },
    { name:'Ars Technica',      url:'https://feeds.arstechnica.com/arstechnica/index',            on:true },
    { name:'VentureBeat',       url:'https://venturebeat.com/feed/',                              on:true, mergeFallbackUrl:'https://news.google.com/rss/search?q=when:2d%20%22venturebeat%22&hl=en-US&gl=US&ceid=US:en' }, // AH2: thin (8 items) — merge GNews on the publisher name
    { name:'MIT Tech Review',   url:'https://www.technologyreview.com/feed/',                     on:true },
    { name:'Hacker News',       url:'https://news.ycombinator.com/rss',                                on:true,  tier:'inferred' }, // AG1: hnrss (news.ycombinator.com/rss blocked on device)
    { name:'IEEE Spectrum',     url:'https://spectrum.ieee.org/feeds/feed.rss',                   on:true },
    { name:'9to5Google',        url:'https://9to5google.com/feed/',                               on:false },
    { name:'9to5Mac',           url:'https://9to5mac.com/feed/',                                  on:false },
    // ── AF5: AI "stay-current" daily digests. sub:'staycurrent' routes them to the Tech
    //   "Stay current" chip (AF2.1). TLDR AI / Hugging Face / Import AI VERIFIED (returned <item>s
    //   over the agent proxy); Latent Space serves application/rss+xml 200 but item-level is pending
    //   CB's device Source test, so it ships UNVERIFIED (no tier). Hard Fork omitted — no first-party
    //   RSS URL could be resolved (never guessed). ──
    { name:'TLDR AI',           url:'https://tldr.tech/api/rss/ai',                               on:true, _ae:true, tier:'verified', sub:'staycurrent' },
    { name:'Hugging Face',      url:'https://huggingface.co/blog/feed.xml',                       on:true, _ae:true, tier:'verified', sub:'staycurrent' },
    { name:'Import AI',         url:'https://importai.substack.com/feed',                         on:true, _ae:true, tier:'verified', sub:'staycurrent' },
    { name:'Latent Space',      url:'https://www.latent.space/feed',                              on:true, _ae:true, sub:'staycurrent' },
    // Analysis (reported) — opt-in; surfaced via the Source Directory (Pass L item 4).
    // (Semafor Tech dropped: no RSS endpoint could be verified — their old
    //  /rss/technology.xml 404s and egress is blocked here, so rather than ship another
    //  guess it's omitted until a working URL is confirmed.)
    { name:'Platformer',        url:'https://www.platformer.news/feed',                           on:false, tier:'reported' },
    { name:'Stratechery',       url:'https://stratechery.com/feed/',                              on:false, tier:'reported' },
    // Primary-source model releases (verified) — same tier treatment as SEC/Reuters.
    // (Anthropic dropped: it publishes no first-party RSS feed.)
    { name:'OpenAI',            url:'https://openai.com/news/rss.xml',                            on:true,  tier:'verified' },
    { name:'Google DeepMind',   url:'https://deepmind.google/blog/rss.xml',                       on:true,  tier:'verified' },
    // ── AE1 AI&TECH additions (UNVERIFIED until CB's device runs the Source test, AE9).
    //   "Stay current" voices carry sub:'staycurrent' so AE6's new sub-chip can gather them.
    //   More stay-current voices (TLDR AI, Hugging Face, Import AI, Latent Space, Hard Fork) are
    //   listed verified-URL-pending in docs/verification/batch-AE-sources.md — added under the
    //   +0.5% bundle cap in a follow-up. ──
    { name:'Techmeme',          url:'https://www.techmeme.com/feed.xml',                          on:true,  _ae:true },
    { name:'Simon Willison',    url:'https://simonwillison.net/atom/everything/',                 on:true,  _ae:true, sub:'staycurrent' },
    { name:'One Useful Thing',  url:'https://www.oneusefulthing.org/feed',                        on:true,  _ae:true, sub:'staycurrent' },
  ],
  comedy: [
    { name:'The Babylon Bee', url:'https://babylonbee.com/feed',  on:true },
    { name:'The Onion',       url:'https://www.theonion.com/rss', on:true },
  ],
  // Health & Longevity. ScienceDaily is wire-service science reporting → tiered
  // 'verified'; the personality-driven shows are 'reported'. (URLs are starter
  // guesses — swap/expand as better feeds are found.)
  health: [
    { name:'ScienceDaily Health', url:'https://www.sciencedaily.com/rss/health_medicine.xml', on:true, tier:'verified' },
    { name:'Huberman Lab',        url:'https://feeds.megaphone.fm/hubermanlab',                on:true, tier:'reported' },
    { name:'Peter Attia — The Drive', url:'https://peterattiadrive.libsyn.com/rss',            on:true, tier:'reported' },
    { name:'FoundMyFitness',      url:'https://podcast.foundmyfitness.com/rss',                on:true, tier:'reported' },
  ],
};

const DEFAULT_SOCIAL = {
  general: {
    twitter:   ['@Bloomberg','@Reuters','@WSJ','@FoxNews','@CNN','@CNBC','@BBCWorld','@DailyWire','@HoustonChron','@Axios'],
    linkedin:  [],
    instagram: [],
    youtube:   ['AssociatedPress','CNBC','BloombergTelevision'],
  },
  sports: {
    twitter:   ['@HoustonTexans','@HoustonRockets','@astros','@Braves','@KentuckyMBB','@UKFootball','@ClemsonFB','@247Sports','@Rivals','@On3Sports','@espn'],
    linkedin:  [],
    instagram: ['@houstontexans','@houstonrockets','@astros','@braves','@kentuckymbb','@ukfootball','@clemsonfootball','@espn','@nfl','@mlb','@nba'],
    youtube:   ['ESPN','NFL','NBA','MLB'],
  },
  business: {
    twitter:   ['@OilandGasJnl','@HartEnergy','@UtilityDive','@EENewsUpdates','@POWERmagazine','@DCDnews','@Rigzone','@OpenAI','@nvidia'],
    linkedin:  ['Marathon Petroleum','ExxonMobil','Chevron','Shell','NRG Energy','Bloom Energy','Google DeepMind','NVIDIA','Microsoft'],
    instagram: [],
    youtube:   ['bloomenergy','Bloomberg','CNBC'],
  },
  finance: {
    twitter:   ['@MarketWatch','@YahooFinance','@Kiplinger','@MotleyFool','@Investopedia','@BiggerPockets','@CNBC','@FinancialTimes'],
    linkedin:  ['Marathon Petroleum','Bloom Energy'],
    instagram: [],
    youtube:   ['BloombergTelevision','CNBCtelevision','YahooFinance'],
  },
  bloom: {
    twitter:   ['@BloomEnergy','@UtilityDive','@POWERmagazine','@DCDnews','@CanaryMediaInc'],
    linkedin:  ['Bloom Energy','Marathon Petroleum','ExxonMobil','NRG Energy'],
    instagram: ['@bloomenergy'],
    youtube:   ['bloomenergy'],
  },
  popculture: {
    twitter:   ['@Variety','@EW','@Vulture','@THR','@VanityFair','@RollingStone','@pitchfork'],
    linkedin:  [],
    instagram: ['@variety','@ew','@vultureinsta','@hollywoodreporter','@vanityfair','@rollingstone'],
    youtube:   ['Variety','EW','Vulture'],
  },
  comedy: {
    twitter:   ['@TheBabylonBee','@TheOnion','@ClickHole'],
    linkedin:  [],
    instagram: ['@thebabylonbee','@theonion'],
    youtube:   ['TheBabylonBee','TheOnion'],
  },
};

// ── THE 7 DEFAULT TEAMS ──────────────────────────────────────────────────────
// DEFAULT_TEAMS is the single source of the seeded follows: the `teams` state falls
// back to it, and the followed-teams union starts from it. Each team carries an
// espnUrl + teamUrl for the favorite-team pills. Users edit/extend/reorder via the
// Customize "Sports Teams" tab; removals persist (stored `teams` overrides this seed).
const DEFAULT_TEAMS = [
  { team:'Texans',        sport:'football',   league:'nfl',                       match:'Houston Texans',    emoji:'',
    espnUrl:'https://www.espn.com/nfl/team/_/name/hou/houston-texans',
    teamUrl:'https://www.houstontexans.com/' },
  { team:'Rockets',       sport:'basketball', league:'nba',                       match:'Houston Rockets',   emoji:'',
    espnUrl:'https://www.espn.com/nba/team/_/name/hou/houston-rockets',
    teamUrl:'https://www.nba.com/rockets/' },
  { team:'Astros',        sport:'baseball',   league:'mlb',                       match:'Houston Astros',    emoji:'',
    espnUrl:'https://www.espn.com/mlb/team/_/name/hou/houston-astros',
    teamUrl:'https://www.mlb.com/astros' },
  { team:'Braves',        sport:'baseball',   league:'mlb',                       match:'Atlanta Braves',    emoji:'',
    espnUrl:'https://www.espn.com/mlb/team/_/name/atl/atlanta-braves',
    teamUrl:'https://www.mlb.com/braves' },
  { team:'UK Basketball', sport:'basketball', league:'mens-college-basketball',   match:'Kentucky',          emoji:'',
    espnUrl:'https://www.espn.com/mens-college-basketball/team/_/id/96/kentucky-wildcats',
    teamUrl:'https://ukathletics.com/sports/mens-basketball/' },
  { team:'UK Football',   sport:'football',   league:'college-football',          match:'Kentucky',          emoji:'',
    espnUrl:'https://www.espn.com/college-football/team/_/id/96/kentucky-wildcats',
    teamUrl:'https://ukathletics.com/sports/football/' },
  { team:'Clemson FB',    sport:'football',   league:'college-football',          match:'Clemson',           emoji:'',
    espnUrl:'https://www.espn.com/college-football/team/_/id/228/clemson-tigers',
    teamUrl:'https://clemsontigers.com/sports/football/' },
];

const LEAGUES = [
  { key:'nfl', label:'NFL',       sport:'football',   league:'nfl',                     emoji:'', accent:'var(--accent)' },
  { key:'nba', label:'NBA',       sport:'basketball', league:'nba',                     emoji:'', accent:'var(--accent)' },
  { key:'mlb', label:'MLB',       sport:'baseball',   league:'mlb',                     emoji:'', accent:'var(--accent)' },
  { key:'cfb', label:'College FB',sport:'football',   league:'college-football',        emoji:'', accent:'var(--accent)' },
  { key:'cbb', label:'College BB',sport:'basketball', league:'mens-college-basketball', emoji:'', accent:'var(--accent)' },
];

// Normalize a league value to its short KEY (nfl/nba/mlb/cfb/cbb). DEFAULT_TEAMS store
// the ESPN path ('college-football'); myTeams store the key ('cfb'). The unified
// followed-teams list keys on the KEY so the two reconcile and dedup correctly.
const _LEAGUE_KEY_BY_PATH = (() => { const m = {}; LEAGUES.forEach(l => { m[l.key] = l.key; m[l.league] = l.key; }); return m; })();
const leagueKey = (lg) => _LEAGUE_KEY_BY_PATH[lg] || lg || '';

// Tier 3 (Phase 5): ~20 major programs per league for the team-chip rail.
// slug = name lowercased + hyphenated; query = name lowercased (substring match).
const TEAM_CHIPS = {
  nfl: ['Chiefs','Eagles','Cowboys','49ers','Bills','Ravens','Lions','Dolphins','Packers','Bengals','Jets','Steelers','Vikings','Texans','Jaguars','Chargers','Rams','Seahawks','Patriots','Giants'],
  nba: ['Celtics','Lakers','Warriors','Nuggets','Bucks','Heat','Knicks','76ers','Suns','Mavericks','Timberwolves','Thunder','Cavaliers','Clippers','Rockets','Pacers','Kings','Magic','Bulls','Nets'],
  mlb: ['Dodgers','Yankees','Braves','Astros','Phillies','Orioles','Rangers','Cubs','Mets','Red Sox','Padres','Guardians','Brewers','Cardinals','Twins','Mariners','Blue Jays','Rays','Tigers','Royals'],
  cfb: ['Georgia','Alabama','Ohio State','Michigan','Texas','Oregon','Clemson','Notre Dame','Penn State','LSU','Tennessee','Florida State','USC','Oklahoma','Ole Miss','Kentucky','Auburn','Miami','Washington','Utah'],
  cbb: ['UConn','Kansas','Duke','Kentucky','North Carolina','Purdue','Houston','Gonzaga','Arizona','Tennessee','Baylor','Michigan State','UCLA','Marquette','Auburn','Creighton','Illinois','Alabama','Indiana','Villanova'],
};
const teamSlug = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
// Canonical identity key for a team (slug+normalized league). Used for dedup AND for
// the removal tombstones that keep an unfollowed team removed across a cloud sync.
const teamKeyOf = (name, lg) => `${teamSlug(name || '')}|${leagueKey(lg)}`;

// 4a: canonicalize a followed-teams list. The dedup invariant is teamSlug(name)+league,
// computed from the NAME every time — never a stored route-param slug, which was the
// second, divergent slug source. Also merges any duplicates already in storage/profile.
// A genuinely distinct team that shares a name across leagues (e.g. Kentucky CFB vs CBB)
// has a different league, so it is correctly kept as two entries.
function normalizeMyTeams(arr) {
  if (!Array.isArray(arr)) return [];
  const seen = new Set(), out = [];
  for (const t of arr) {
    if (!t || !t.name) continue;
    const slug = teamSlug(t.name);
    const league = t.league || '';
    const key = `${slug}|${league}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ ...t, slug });
  }
  return out;
}

// ── ESPN public team logos (no API key). Resolve a followed team's crest from the
// ESPN teams endpoint (cached per league) and fall back to a clean initials tile if
// the league is unknown, the team isn't found, or the image errors. Sports only. ──
const ESPN_LEAGUE = { nfl:['football','nfl'], nba:['basketball','nba'], mlb:['baseball','mlb'], cfb:['football','college-football'], cbb:['basketball','mens-college-basketball'] };
const _logoCache = {};
function espnTeamLogos(leagueKey) {
  const map = ESPN_LEAGUE[leagueKey];
  if (!map) return Promise.resolve({});
  if (_logoCache[leagueKey]) return _logoCache[leagueKey];
  _logoCache[leagueKey] = (async () => {
    try {
      const r = await fetchWithTimeout(`https://site.api.espn.com/apis/site/v2/sports/${map[0]}/${map[1]}/teams`, 9000);
      const d = await r.json();
      const teams = d?.sports?.[0]?.leagues?.[0]?.teams || [];
      const out = {};
      for (const t of teams) {
        const tm = t.team || {};
        const href = tm.logos?.[0]?.href || '';
        if (!href) continue;
        [tm.displayName, tm.shortDisplayName, tm.name, tm.nickname, tm.location].filter(Boolean).forEach(n => { out[n.toLowerCase()] = href; });
      }
      return out;
    } catch { return {}; }
  })();
  return _logoCache[leagueKey];
}
function teamInitials(name = '') {
  const words = String(name).replace(/[^A-Za-z0-9 ]/g, '').split(/\s+/).filter(Boolean);
  if (!words.length) return '?';
  if (words.length === 1) return words[0].slice(0, 3).toUpperCase();
  return words.slice(0, 3).map(w => w[0]).join('').toUpperCase();
}
// AV.2 A6 (D9-4/D10): ONE TeamBadge for chips, the My Teams box, scores and badges. It reads the SAME
// logo store the rail uses (team-logos.js → ESPN teams endpoint, matched by id/abbr, cached 24h) FIRST;
// the old by-name list fetch is only a fallback. Before, chips fetched ESPN by name on their own and
// showed monograms (TEX/ROC/AST/BRA/UB/UF/CF) while the rail showed real logos. Monogram ≥24px / ≥12px.
// R13: renamed TeamBadge — the ONE team mark on every Sports surface (My Teams strip, league chips,
// team page header, follow search, rail My Teams). `src` = a logo the caller already holds (the
// game object's crest); then the shared logo store (incl. a school's crest shared across sports);
// then the by-name list; monogram last.
function TeamBadge({ name, league, size = 28, src: given = '' }) {
  const { logos = {} } = useScores();
  // same key as rail-select.teamLogoKey (league KEY : lowercased name) — inlined so the Sports-rail
  // module stays out of the initial chunk.
  const stored = logos[`${String(leagueKey(String(league || '').toLowerCase()) || '').toLowerCase()}:${String(name || '').toLowerCase()}`] || '';
  const [url, setUrl] = useState('');
  const [err, setErr] = useState(false);
  useEffect(() => {
    let live = true; setErr(false); setUrl('');
    espnTeamLogos(league).then(map => {
      if (!live) return;
      const key = String(name || '').toLowerCase();
      let href = map[key];
      if (!href) { const hit = Object.keys(map).find(k => k && (k.includes(key) || key.includes(k))); if (hit) href = map[hit]; }
      if (href) setUrl(href);
    });
    return () => { live = false; };
  }, [name, league]);
  const src = given || stored || url;
  // R23: record each crest's load outcome for teamBadgeReport (DEBUG only)
  const note = st => { if (DEBUG && typeof window !== 'undefined') { const W = (window.__dbg = window.__dbg || {}); (W.teamBadgeLoads = W.teamBadgeLoads || {})[src] = st; } };
  if (src && !err) return <img className="team-logo" style={{ width: size, height: size }} src={src} alt="" onLoad={() => note('loaded')} onError={() => { note('404'); setErr(true); }} loading="lazy"/>;
  const ph = Math.max(24, size);
  return <span className="team-logo team-logo-ph" style={{ width: ph, height: ph, fontSize: Math.max(12, Math.round(ph * 0.4)) }} aria-hidden="true">{teamInitials(name)}</span>;
}

// Reusable scoped trending pills — the same hotClusterTopics engine, over any item
// list (feed, team page, entity hub). Clamped to ~3 words; each pill has a follow
// star; the label opens the entity hub via onOpen.
function TrendingPills({ label, items, onOpen, isTopicFollowed, toggleTopic, limit = 6 }) {
  const topics = useMemo(() => hotClusterTopics(items || [], limit), [items, limit]);
  if (topics.length < 2) return null;
  return (
    <div className="trending-section trending-now-row" data-no-swipe>
      <span className="trending-section-label">{label}</span>
      {topics.map((t, i) => {
        const short = t.split(/\s+/).slice(0, 3).join(' ');
        const followed = isTopicFollowed?.(short);
        return (
          <span key={i} className="trending-chip-group">
            <button className="trending-chip" onClick={() => onOpen(short)} title={t}>{short}</button>
            {toggleTopic && <button className={`trending-follow ${followed ? 'on' : ''}`} onClick={() => toggleTopic(short)} title={followed ? 'Following' : 'Follow topic'} aria-label={followed ? 'Unfollow topic' : 'Follow topic'}>{followed ? '★' : '☆'}</button>}
          </span>
        );
      })}
    </div>
  );
}

// Search-and-add for the follow system: type to find a team (from TEAM_CHIPS across
// leagues, with logo) or add a free-text topic. Writes to myTeams/myTopics via the
// injected callbacks — the same follow/star model, just reachable without a page dive.
function FollowAdd({ isFollowingTeam, isTopicFollowed, onAddTeam, onAddTopic, onClose }) {
  const [q, setQ] = useState('');
  const ql = q.trim().toLowerCase();
  const teamResults = useMemo(() => {
    if (!ql) return [];
    const out = [];
    for (const [league, names] of Object.entries(TEAM_CHIPS)) {
      for (const name of names) if (name.toLowerCase().includes(ql)) out.push({ name, league });
    }
    return out.slice(0, 6);
  }, [ql]);
  return (
    <div className="follow-add" onClick={e => e.stopPropagation()}>
      <input autoFocus className="follow-add-input" placeholder="Search teams, or type a topic…" value={q}
        onChange={e => setQ(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter' && q.trim()) { onAddTopic(q.trim()); setQ(''); } else if (e.key === 'Escape') onClose(); }}/>
      {ql && (
        <div className="follow-add-results">
          {teamResults.map((t, i) => (
            <button key={`t-${i}`} className="follow-add-item" onClick={() => onAddTeam(t)}>
              <TeamBadge name={t.name} league={t.league} size={20}/>
              <span className="follow-add-name">{t.name}</span>
              <span className="follow-add-league">{t.league.toUpperCase()}</span>
              <span className="follow-add-star"><Star size={12} aria-hidden="true" fill={isFollowingTeam(t)?'currentColor':'none'}/></span>
            </button>
          ))}
          <button className="follow-add-item follow-add-topic" onClick={() => { onAddTopic(q.trim()); setQ(''); }}>
            <span className="follow-add-name">Follow topic “{q.trim()}”</span>
            <span className="follow-add-star"><Star size={12} aria-hidden="true" fill={isTopicFollowed(q.trim())?'currentColor':'none'}/></span>
          </button>
        </div>
      )}
    </div>
  );
}

const SK = 'v26_';
const OLD_SKS = ['v25b_','v25a_','v24_','v23_'];

// Domains known to require subscriptions — articles get a lock badge
const PAYWALL_DOMAINS = new Set([
  'wsj.com','ft.com','bloomberg.com','economist.com','nytimes.com',
  'washingtonpost.com','theathletic.com','barrons.com','hbr.org',
  'businessinsider.com','foreignpolicy.com','thetimes.co.uk',
]);

// v22b: Briefing 3-tier methodology constants.
// Tier 1: priority briefing sources — articles from these get pulled first
// and labeled as "anchor" content for the AI synthesis.
// Tier 2: per-category top headlines, deduped against Tier 1.
// Tier 3: time-aware refresh — auto-regenerate if briefing is >90min stale.
const BRIEFING_PRIORITY_SOURCES = ['Axios','Morning Brew','Morning Wire','Bloomberg'];
// The Briefing's anchor sources: the user's Briefing-scoped picker (Customize →
// Briefing) if they've chosen any, else the default priority list above.
function briefingSourceList() {
  const s = ld('briefingSources', []);
  return Array.isArray(s) && s.length ? s : BRIEFING_PRIORITY_SOURCES;
}
let lastReturnAt = 0;
const RETURN_REFRESH_MS = 15 * 60e3; // R49: a page this old re-checks its feeds when the app is reopened
const BRIEFING_EXCLUDE_CATS = ['comedy']; // satire dilutes professional briefing voice

const DEFAULT_URGENT = [
  'breaking','hurricane','earthquake','tornado','wildfire',
  'explosion','evacuation','shooting','tsunami','pandemic',
  'recall','outage','market crash','flash flood','state of emergency',
];

const INDICES = [
  { sym:'^GSPC', label:'S&P 500',     short:'S&P' },
  { sym:'^DJI',  label:'Dow Jones',   short:'DOW' },
  { sym:'^IXIC', label:'Nasdaq',      short:'NASDAQ' },
  { sym:'NG=F',  label:'Natural Gas', short:'Gas' },
];

const DEFAULT_WATCHLIST = [
  { sym:'BE',    name:'Bloom Energy' },
  { sym:'MPC',   name:'Marathon Petroleum' },
  { sym:'XOM',   name:'Exxon Mobil' },
  { sym:'CVX',   name:'Chevron' },
  { sym:'NVDA',  name:'NVIDIA' },
  { sym:'MSFT',  name:'Microsoft' },
  { sym:'GOOGL', name:'Alphabet' },
  { sym:'ASML',  name:'ASML Holding NV' },
];

const DEFAULT_WEATHER_CITIES = [
  { name:'Houston',    lat:29.7604, lon:-95.3698, tz:'America/Chicago',  slug:'Houston+TX' },
  { name:'Louisville', lat:38.2527, lon:-85.7585, tz:'America/New_York', slug:'Louisville+KY' },
];


// ─── STORAGE ─────────────────────────────────────────────────────────────────
function ld(k, d) {
  try {
    let v = localStorage.getItem(SK + k);
    if (v === null) {
      for (const prefix of OLD_SKS) {
        const old = localStorage.getItem(prefix + k);
        if (old !== null) { localStorage.setItem(SK + k, old); v = old; break; }
      }
    }
    return v ? JSON.parse(v) : d;
  } catch { return d; }
}
function sv(k, v) { try { localStorage.setItem(SK + k, JSON.stringify(v)); } catch {} }

// AQ2 / R8: per-source LAST-GOOD cache (6 h, localStorage — source-health/lastGood.js). A transient
// failure or a 429 reuses the last good items (still counted in breadth, marked _stale).
const _lgc = createLastGood({ storage: (() => { try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch { return null; } })(), prefix: SK }); // C3: blocked storage (private mode) throws on ACCESS — never at module load
const lgcGet = (name) => _lgc.get(name);
const lgcSet = (name, items) => _lgc.set(name, items);
// AQ2: NEGATIVE cache with backoff — a source that keeps failing is skipped (not re-requested) for a
// bounded window, so dead sources stop costing requests; its last-good cache still shows. In-memory.
const _negCache = {};
// AR3: floorMs lets a 429 host back off hard immediately (don't retry-storm a rate limiter); its
// fails jump to the skip threshold so negSkip holds it out for the full floor, serving last-good.
function negBump(name, floorMs = 0) { const n = _negCache[name] || { fails: 0, until: 0 }; n.fails++; if (floorMs) n.fails = Math.max(n.fails, 4); n.until = Date.now() + Math.max(Math.min(n.fails * 2 * 60e3, 15 * 60e3), floorMs); _negCache[name] = n; }
// T5: a source that returns HTTP 429 three times IN A ROW this session is session-retired — hidden
// from the "N unavailable" count and shown as "retired" in the source sheet, so a chronically rate-
// limited Google-News search (Reuters, The Buzz Magazines, Community Impact, Google News — Sports)
// doesn't inflate the unavailable number. A non-429 result (success or a different error) resets it.
const _g429 = {};
function note429(name, is429) { if (is429) _g429[name] = (_g429[name] || 0) + 1; else _g429[name] = 0; }
function is429Retired(name) { return (_g429[name] || 0) >= 3; }
function negClear(name) { if (_negCache[name]) _negCache[name] = { fails: 0, until: 0 }; }
function negSkip(name) { const n = _negCache[name]; return !!(n && n.fails >= 4 && n.until > Date.now()); }

// ─── IMAGE EXTRACTION ─────────────────────────────────────────────────────────
// ADD-3.1: never return a video/stream URL as the image — try the next candidate instead. A media:
// content url on a video RSS item is often a .mp4/.m3u8; fall through to og/thumbnail/inline image.
function extractImage(item, descHTML) {
  if (!item) return '';
  const cand = [];
  const mc = item.querySelector('content[url], [*|content][url]'); if (mc?.getAttribute('url')) cand.push(mc.getAttribute('url'));
  const mt = item.querySelector('thumbnail[url], [*|thumbnail][url]'); if (mt?.getAttribute('url')) cand.push(mt.getAttribute('url'));
  const enc = item.querySelector('enclosure[type^="image"]'); if (enc?.getAttribute('url')) cand.push(enc.getAttribute('url'));
  const iu = item.querySelector('image url'); if (iu?.textContent) cand.push(iu.textContent.trim());
  if (descHTML) { const m = descHTML.match(/<img[^>]+src=["']([^"']+)["']/i); if (m) cand.push(m[1]); }
  for (const u of cand) if (u && !isVideoUrl(u)) return u; // first non-video candidate
  return '';
}

// ─── RSS FETCH ────────────────────────────────────────────────────────────────
async function fetchWithTimeout(url, ms=8000, opts={}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try { return await fetch(url, {...opts, signal:ctrl.signal}); } finally { clearTimeout(timer); }
}
// AH2: the fallback rule, GNews helper AND the /api/feed proxy fetch all live in a lazy chunk (the
// first fetch is after first paint; the import is cached), so they stay out of the initial bundle.
let _ff = null, _doFetch = null, _batch = null;
async function ensureFeedFetch() {
  if (!_ff) { try { _ff = await import('./modules/feed-fetch'); _doFetch = _ff.makeProxyFetch(fetchWithTimeout); _batch = _ff.makeBatchFetch(fetchWithTimeout); } catch { return false; } }
  return true;
}
async function fetchRSS(url, fallbackUrl, mergeFallbackUrl, feed = null) {
  if (!await ensureFeedFetch()) return { items: [], usedFallback: false, reason: 'unavailable', status: 0 };
  // R28: a publisher-blocked source never requests its primary (background poll / Customize test too)
  if (feed && _ff.blockedReason(feed)) return (await _ff.loadBlocked([feed], { doFetch: _doFetch, gnews: _ff.gnewsFallback })).get(feed);
  return _ff.fetchWithFallback(url, { fallbackUrl, mergeFallbackUrl, gnews: _ff.gnewsFallback, doFetch: _doFetch });
}
// AN6: batched category load — orchestration lives in the lazy feed-fetch chunk (out of the
// initial bundle); this is a thin wrapper that supplies the proxy GET + batch POST fetchers.
async function fetchFeedsBatched(feeds, section, onLate = null) {
  if (!await ensureFeedFetch()) return new Map();
  // B7: hnrss runs in its own 1.5s-capped batch; on a miss Hacker News comes from the Firebase API.
  const fetchJson = u => fetchWithTimeout(u, 1500).then(r => (r && r.ok ? r.json() : null)).catch(() => null);
  return _ff.loadFeeds(feeds, { doFetch: _doFetch, batch: _batch, gnews: _ff.gnewsFallback, section, onLate, hnFallback: () => _ff.hnFirebaseItems(fetchJson) });
}

// ─── FORMATTERS ───────────────────────────────────────────────────────────────
// One consistent RELATIVE timestamp format everywhere — never a mix of relative
// and absolute clock times in the same list (CNBC pattern).
// ADD-7.4: delegates to the shared relTime — never a year-scale age (the "3y ago"/epoch-0 bug)
// and never a future age. Existing fmtDate call sites keep working; logic + tests live in
// src/modules/freshness.js.
function fmtDate(d) { return relTime(d); }
// AI4.4: a one-line hero dek from the feed description — trimmed at a WORD boundary, never mid-word.
function trimDek(s, max = 150) {
  const t = String(s || '').replace(/\s+/g, ' ').trim();
  if (!t || t.length <= max) return t;
  const cut = t.slice(0, max); const i = cut.lastIndexOf(' ');
  return (i > 60 ? cut.slice(0, i) : cut).replace(/[\s,;:.–—-]+$/, '') + '…';
}
// AP4: a hero dek that NEVER just repeats the headline. Normalize case/punctuation/whitespace; drop
// the dek when it equals, starts with, or is contained by the title, when overlap ≥ 0.8, or when it
// is the title plus a trailing publisher token (cleanTitle strips that first). Empty → no dek shown.
function dekFor(title, desc, source) {
  const cleaned = cleanTitle(String(desc || '').replace(/\s+/g, ' ').trim(), source); // strip trailing publisher
  if (!cleaned || dekIsRedundant(title, cleaned)) return '';
  return trimDek(cleaned);
}
// X5c / O2: a SCHEDULED game shows its kickoff TIME (today -> "7:30 PM"; another day -> "Sun 1:00 PM"),
// never 0/0 or an "—" placeholder. Falls back to the raw status when there is no parseable date.
function fmtKickoff(d) {
  if (!d) return '';
  try {
    const dt = new Date(d); if (isNaN(dt.getTime())) return '';
    const now = new Date();
    const time = dt.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }).replace(/ /g, ' ');
    if (dt.toDateString() === now.toDateString()) return time;
    return `${dt.toLocaleDateString([], { weekday: 'short' })} ${time}`;
  } catch { return ''; }
}
// AQ10.3: coarse recency band for the Latest-list dividers ("Last hour" / "Earlier today" /
// "Yesterday" / "Older"). Uses the trustworthy freshMs so a bad/epoch-0 date groups as null (no divider).
function timeGroup(d) {
  const t = freshMs(d); if (!Number.isFinite(t)) return null;
  const now = new Date(); const dt = new Date(t);
  if (now.getTime() - t < 3_600_000) return 'Last hour';
  if (dt.toDateString() === now.toDateString()) return 'Earlier today';
  const y = new Date(now); y.setDate(now.getDate() - 1);
  if (dt.toDateString() === y.toDateString()) return 'Yesterday';
  return 'Older';
}
function fmtDuration(s) {
  if (!s) return '';
  const parts = s.split(':').map(Number);
  if (parts.length===3) { const [h,m]=parts; return h>0?`${h}h ${m}m`:`${m}m`; }
  if (parts.length===2) return `${parts[0]}m`;
  const tot=parseInt(s); if (isNaN(tot)) return s;
  const h=Math.floor(tot/3600), m=Math.floor((tot%3600)/60);
  return h>0?`${h}h ${m}m`:`${m}m`;
}

// ─── WEATHER / QUOTES / SCORES ───────────────────────────────────────────────
// AL1: ONE Open-Meteo call for ALL cities (comma-separated coords), cached 15 min in
// sessionStorage and reused by every surface — no per-city request, no polling.
const WX_CACHE_MS = 15 * 60 * 1000;
async function fetchAllWeather(cities) {
  const use = (cities && cities.length ? cities : DEFAULT_WEATHER_CITIES).slice(0, 2);
  const ck = 'wx:' + use.map(c => c.slug).join('|');
  try {
    const raw = sessionStorage.getItem(ck);
    if (raw) { const o = JSON.parse(raw); if (o && Date.now() - o.t < WX_CACHE_MS && Array.isArray(o.d)) return o.d; }
  } catch {}
  try {
    const r = await fetchWithTimeout(buildMergedUrl(use));
    const list = parseMerged(await r.json(), use);
    try { sessionStorage.setItem(ck, JSON.stringify({ t: Date.now(), d: list })); } catch {}
    return list;
  } catch { return []; }
}
// ADD-5.3: ONE batched quote call per refresh (was ~19 /api/quote requests). Returns a {sym:{price,
// chg,pct}} map; callers map it onto their symbol list. Falls back to {} on failure (callers degrade).
async function fetchQuotes(syms) {
  const list = [...new Set((syms || []).filter(Boolean))];
  if (!list.length) return {};
  try {
    const r = await fetchWithTimeout(`/api/quote?syms=${encodeURIComponent(list.join(','))}`, 9000);
    if (r.ok) { const d = await r.json(); return d.quotes || {}; }
  } catch {}
  return {};
}
async function fetchQuote(sym) {
  try {
    const r = await fetchWithTimeout(`/api/quote?sym=${encodeURIComponent(sym)}`,7000);
    if (r.ok) { const d=await r.json(); if (typeof d.price==='number') return {price:d.price,chg:d.chg,pct:d.pct}; }
  } catch {}
  try {
    const url=`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?interval=1d&range=1d`;
    const r=await fetchWithTimeout(`https://api.allorigins.win/get?url=${encodeURIComponent(url)}`);
    const d=await r.json(), data=JSON.parse(d.contents), meta=data.chart.result[0].meta;
    const price=meta.regularMarketPrice, prev=meta.previousClose||meta.chartPreviousClose;
    return {price, chg:price-prev, pct:((price-prev)/prev)*100};
  } catch { return null; }
}
async function fetchScoreboard(sport, league) {
  try {
    const r = await fetchWithTimeout(`https://site.api.espn.com/apis/site/v2/sports/${sport}/${league}/scoreboard`,10000);
    if (!r.ok) return [];
    const d = await r.json();
    return (d.events||[]).map(ev => {
      const comp=ev.competitions?.[0];
      const home=comp?.competitors?.find(c=>c.homeAway==='home');
      const away=comp?.competitors?.find(c=>c.homeAway==='away');
      return {
        id:ev.id, name:ev.name, short:ev.shortName, date:ev.date,
        status:ev.status?.type?.description||'', state:ev.status?.type?.state||'',
        homeName:home?.team?.shortDisplayName||'', homeAbbr:home?.team?.abbreviation||'',
        homeLogo:home?.team?.logo||'', homeScore:home?.score||'',
        awayName:away?.team?.shortDisplayName||'', awayAbbr:away?.team?.abbreviation||'',
        awayLogo:away?.team?.logo||'', awayScore:away?.score||'',
        // W3: optional ESPN fields for the Sports rail's My Teams snapshot / schedule. Safe optional
        // chaining — when a field is absent the rail HIDES it (never guesses). Shapes NEEDS-DEVICE.
        homeRecord:(home?.records?.find(x=>x.type==='total')||home?.records?.[0])?.summary||'',
        awayRecord:(away?.records?.find(x=>x.type==='total')||away?.records?.[0])?.summary||'',
        broadcast:comp?.broadcasts?.[0]?.names?.[0]||comp?.geoBroadcasts?.[0]?.media?.shortName||'',
        link:ev.links?.[0]?.href||'',
      };
    });
  } catch { return []; }
}
async function fetchAllScores() {
  const results = {};
  await Promise.allSettled(LEAGUES.map(async L => {
    const games = await fetchScoreboard(L.sport, L.league);
    games.sort((a,b) => {
      const order={in:0,pre:1,post:2};
      const oa=order[a.state]??3, ob=order[b.state]??3;
      return oa!==ob ? oa-ob : new Date(a.date)-new Date(b.date);
    });
    results[L.key] = games;
  }));
  return results;
}
// v46: An ESPN league counts as "active / in-season" only when it has a game
// that is live, finished within ~2 days, or scheduled within ~1.5 days. Out-of-
// season leagues (e.g. NCAA football in summer) return games weeks away — those
// are filtered out so the scoreboard never shows dormant leagues like NCAA.
// A game must have real team data, and a FINAL/LIVE game must have real scores —
// otherwise it's bad ESPN data (e.g. "FINAL 0–0") and must be suppressed, not shown.
function isGameValid(g) {
  if (!g) return false;
  if (!(g.homeName || g.homeAbbr) || !(g.awayName || g.awayAbbr)) return false;
  if (g.state === 'post' || g.state === 'in') {
    const h = g.homeScore, aw = g.awayScore;
    if (h === '' || h == null || aw === '' || aw == null) return false;
    if (g.state === 'post' && (parseInt(h) || 0) === 0 && (parseInt(aw) || 0) === 0) return false;
  }
  return true;
}
function isGameActive(g) {
  if (!isGameValid(g)) return false;
  if (g.state === 'in') return true;
  const t = new Date(g.date).getTime();
  if (isNaN(t)) return g.state === 'post';
  const now = Date.now();
  if (g.state === 'post') return now - t < 48 * 3600 * 1000;  // final within 2d
  if (g.state === 'pre')  return t - now < 36 * 3600 * 1000;  // upcoming within 1.5d
  return Math.abs(now - t) < 36 * 3600 * 1000;
}
// Returns only the LEAGUES that currently have at least one active game.
function activeLeagues(scores) {
  return LEAGUES.filter(L => (scores[L.key] || []).some(isGameActive));
}

// URL routing primitives (parseRoute / buildPath / ROUTE_CATS) now live in
// ./modules/routing; App keeps only the stateful navigate/applyRoute orchestration.

// Normalize any league identifier to the short scoreboard key. Team records are
// inconsistent: DEFAULT_TEAMS uses ESPN paths ('college-football'), while myTeams/
// TEAM_CHIPS use short keys ('cfb'). Game `_league` is always the short key.
const LEAGUE_KEY = { nfl:'nfl', nba:'nba', mlb:'mlb', nhl:'nhl', 'college-football':'cfb', cfb:'cfb', 'mens-college-basketball':'cbb', cbb:'cbb', 'womens-college-basketball':'wcbb' };
const normLeague = l => LEAGUE_KEY[(l||'').toLowerCase()] || (l||'').toLowerCase();
// Whole-word match: a short token like "Houston" must not light up an unrelated
// "Houston" team, and a term must match on a word boundary, not as a substring.
function teamTermMatches(haystack, term) {
  const t = (term||'').trim().toLowerCase();
  if (!t) return false;
  const esc = t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  try { return new RegExp(`(?:^|\\W)${esc}(?:\\W|$)`).test(haystack); }
  catch { return haystack.includes(t); }
}

function favoriteIn(game) {
  if (!game) return null;
  const txt=((game.homeName||'')+' '+(game.awayName||'')+' '+(game.short||'')+' '+(game.name||'')).toLowerCase();
  return DEFAULT_TEAMS.find(t=>teamTermMatches(txt, t.match))||null;
}

// v23: parameterized variant accepting any team list (typically the user's
// customized `teams` state). Used by SportsScoreStrip + SportsPage for
// favorite detection that respects the user's customization.
// 4d: whole-word matching + league scoping — when BOTH the game's league and the
// team record's league are known (and mappable), they must agree, so following
// "Kentucky" basketball never highlights a Kentucky *football* game.
function favoriteInList(game, list, leagueKey) {
  if (!game || !Array.isArray(list)) return null;
  const txt=((game.homeName||'')+' '+(game.awayName||'')+' '+(game.short||'')+' '+(game.name||'')).toLowerCase();
  const gLeague = normLeague(leagueKey || game._league || '');
  return list.find(t => {
    if (!teamTermMatches(txt, t.match || t.name)) return false;
    const tLeague = normLeague(t.league || '');
    if (gLeague && tLeague && gLeague !== tLeague) return false; // league scope
    return true;
  }) || null;
}

// ─── SOCIAL HELPERS ───────────────────────────────────────────────────────────
function socialUrl(platform, handle) {
  const h = handle.replace(/^@/,'');
  switch(platform) {
    case 'twitter':   return `https://twitter.com/${h}`;
    case 'linkedin':  return `https://www.linkedin.com/search/results/all/?keywords=${encodeURIComponent(h)}`;
    case 'instagram': return `https://www.instagram.com/${h.toLowerCase()}`;
    case 'youtube':   return `https://www.youtube.com/@${h}`;
    default:          return '#';
  }
}
const SOCIAL_META = {
  twitter:   {label:'X / Twitter', color:'var(--black)', bg:'var(--wash-cool)', icon:'𝕏'},
  linkedin:  {label:'LinkedIn',    color:'var(--brand-linkedin)', bg:'var(--wash-cool)', icon:'in'},
  instagram: {label:'Instagram',   color:'var(--brand-instagram)', bg:'var(--wash-pink)', icon:'IG'},
  youtube:   {label:'YouTube',     color:'var(--text2)', bg:'var(--surface2)',    icon:'▶'},
};

// ─── CUSTOM HOOKS (Yahoo-style mobile interactions) ──────────────────────────

// Returns true when viewport is mobile-sized (≤640px). Used to gate
// swipe/auto-hide/pull-to-refresh behaviors — pointless on desktop and
// expensive to wire up unconditionally.
function useIsMobile() {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 640px)').matches : false
  );
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(max-width: 640px)');
    const handler = e => setIsMobile(e.matches);
    if (mq.addEventListener) mq.addEventListener('change', handler);
    else mq.addListener(handler);
    return () => {
      if (mq.removeEventListener) mq.removeEventListener('change', handler);
      else mq.removeListener(handler);
    };
  }, []);
  return isMobile;
}

// T1: true when the viewport is wide enough for the two-column (feed + rail) layout (≥1101px).
// Home uses it to place Developing + Trending in the RAIL on desktop and in the MAIN column on
// narrow screens — WITHOUT CSS `order`, so DOM order equals visual (keyboard/screen-reader) order
// at every width. Reactive (matchMedia change listener), like useIsMobile — no polling.
function useIsWide() {
  const q = '(min-width: 1101px)';
  const [wide, setWide] = useState(() => typeof window !== 'undefined' ? window.matchMedia(q).matches : true);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia(q);
    const handler = e => setWide(e.matches);
    if (mq.addEventListener) mq.addEventListener('change', handler); else mq.addListener(handler);
    return () => { if (mq.removeEventListener) mq.removeEventListener('change', handler); else mq.removeListener(handler); };
  }, []);
  return wide;
}

// N5: true only when the iPad-portrait-sections flag is ON and the viewport is 641–900px.
// When the flag is OFF it is a constant false and wires up no listener (zero behavior change).
function useIpadPortraitSections() {
  const q = '(min-width: 641px) and (max-width: 900px)';
  const [on, setOn] = useState(() =>
    IPAD_PORTRAIT_SECTIONS && typeof window !== 'undefined' && window.matchMedia(q).matches);
  useEffect(() => {
    if (!IPAD_PORTRAIT_SECTIONS || typeof window === 'undefined') return;
    const mq = window.matchMedia(q);
    const handler = e => setOn(e.matches);
    if (mq.addEventListener) mq.addEventListener('change', handler);
    else mq.addListener(handler);
    return () => {
      if (mq.removeEventListener) mq.removeEventListener('change', handler);
      else mq.removeListener(handler);
    };
  }, []);
  return on;
}

// J2: useScrollDirection removed — the header shrink/hide is now a ref-based class
// toggle inside TopBar (no React state, so scrolling re-renders nothing).

// Horizontal swipe detection — returns touch handlers to spread onto an
// element. Fires onSwipe('left'|'right') when user completes a decisive
// horizontal swipe. Tracks touchMove to cancel early if vertical scroll
// intent is detected, preventing accidental tab changes while scrolling.
function useSwipe(onSwipe, { enabled = true } = {}) {
  // M4.2: collect the gesture's metrics here; the pure evaluateSwipe() (unit-tested in
  // modules/swipe-gesture) decides whether it's a deliberate category swipe. Rules:
  // |dx|>=100, |dx|>=3*|dy|, duration<=600ms, start outside the 24px iOS edge zone, and
  // the page must NOT have scrolled vertically during the gesture.
  const state = useRef({ x: 0, y: 0, t: 0, scrollY: 0, w: 0, active: false, cancelled: false });
  const onTouchStart = (e) => {
    if (!enabled) return;
    // Gestures that begin inside anything marked data-no-swipe (horizontal rails, sticky bars,
    // the chip bar, score strips, …) never start a swipe — ONE attribute check, enforced by a test.
    if (e.target?.closest?.('[data-no-swipe]')) {
      state.current = { x: 0, y: 0, t: 0, scrollY: 0, w: 0, active: false, cancelled: true };
      return;
    }
    const t = e.touches[0];
    state.current = {
      x: t.clientX, y: t.clientY, t: Date.now(),
      scrollY: typeof window !== 'undefined' ? window.scrollY : 0,
      w: (typeof window !== 'undefined' && window.innerWidth) || 0,
      active: true, cancelled: false,
    };
  };
  const onTouchMove = (e) => {
    if (!enabled || !state.current.active || state.current.cancelled) return;
    const t = e.touches[0];
    const dy = Math.abs(t.clientY - state.current.y);
    const dx = Math.abs(t.clientX - state.current.x);
    // Early vertical-scroll intent → cancel (so we don't fight a scroll).
    if (dy > 8 && dy > dx * 1.2) state.current.cancelled = true;
  };
  const onTouchEnd = (e) => {
    if (!enabled || !state.current.active) return;
    const st = state.current; st.active = false;
    const t = (e.changedTouches && e.changedTouches[0]) || null;
    if (!t) return;  // no end coordinate — not a gesture we can judge
    const res = evaluateSwipe({
      dx: t.clientX - st.x, dy: t.clientY - st.y, dt: Date.now() - st.t,
      startX: st.x, viewportW: st.w,
      scrollChanged: typeof window !== 'undefined' && window.scrollY !== st.scrollY,
      cancelled: st.cancelled,
    });
    dbgSwipe(res.fire, res.reason);
    if (res.fire) onSwipe(res.fire);
  };
  return { onTouchStart, onTouchMove, onTouchEnd };
}

// Pull-to-refresh. Activates only when scrollY is near 0 (user is at
// top of page). Drag down → progress indicator; release past threshold
// → fires onRefresh(). Uses 0.55 resistance curve so the drag doesn't
// feel 1:1 sluggish, capped at 140px so the indicator never flies off.
function usePullToRefresh(onRefresh, { threshold = 70, enabled = true } = {}) {
  const [distance, setDistance] = useState(0);
  const distRef = useRef(0); // track distance in ref so touchEnd reads latest value without re-subscribing
  const state = useRef({ startY: 0, active: false });

  useEffect(() => {
    if (!enabled) return;
    const onTouchStart = (e) => {
      if (window.scrollY > 4) { state.current.active = false; return; }
      state.current = { startY: e.touches[0].clientY, active: true };
    };
    const onTouchMove = (e) => {
      if (!state.current.active) return;
      const dy = e.touches[0].clientY - state.current.startY;
      if (dy > 0 && window.scrollY <= 4) {
        const pulled = Math.min(dy * 0.55, 140);
        distRef.current = pulled;
        setDistance(pulled);
      } else if (dy < 0) {
        distRef.current = 0;
        setDistance(0);
      }
    };
    const onTouchEnd = () => {
      if (!state.current.active) return;
      state.current.active = false;
      if (distRef.current >= threshold) onRefresh();
      distRef.current = 0;
      setDistance(0);
    };
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    return () => {
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
    };
  }, [enabled, onRefresh, threshold]); // removed 'distance' — was causing listener re-attachment on every move

  return { distance };
}

// ─── AI SUMMARY ───────────────────────────────────────────────────────────────
const EXTRACT_MODES = new Set(['summary','takeaways','explain','bias','related','brief']);
// Tier (b) label: shown when we couldn't extract the full body but had a usable RSS
// preview to summarize instead. Never summarize a blurb silently — always label it.
export const PREVIEW_LABEL = 'Summary from preview text — full article unavailable';
const PREVIEW_MIN = 120; // RSS preview must be at least this long to be worth summarizing
// Stable small hash (djb2) → a per-STORY cache token on the summarize URL. The request
// URL is the only thing a URL-keyed cache (CDN/proxy) can key on; `?pv=` alone is
// identical for every story, so without a per-story token two different articles would
// share one cache entry the moment this endpoint were ever GET/edge-cached. (See the
// 1d note in /api/summarize.js — POST is what masks the collision today.)
const hashKey = s => { let h = 5381; const str = String(s||''); for (let i=0;i<str.length;i++) h = ((h*33) ^ str.charCodeAt(i)) >>> 0; return h.toString(36); };
// R11b: the server's briefing budget is 20 s (lib/ai-models.js BRIEFING_BUDGET) — wait budget + 2 s so
// the server's answer (winner OR the full attempts[] of a failure) always arrives.
const BRIEFING_CLIENT_WAIT_MS = 22000;
async function fetchAISummary({type, title, content, mode='summary', url, signal, detail}) {
  // Extract-first, three honest tiers:
  //   (a) real extracted body        → normal summary
  //   (b) extraction failed, but a usable RSS preview exists → summarize it, LABELLED
  //   (c) neither                    → honest "unavailable", generate nothing
  // A YouTube video with no captions goes straight to (c): we never summarize a
  // video's description in place of its transcript.
  let body = content;
  let fromPreview = false;
  let excerptReason = '';   // AI2: the closed-list reason code when we ran on an excerpt
  let excerptCopy = '';     // AI2: reason-specific copy ("Paywalled by …", "Timed out …")
  if (url && EXTRACT_MODES.has(mode)) {
    // AE2 bundle offset: the extractor only runs when a reader/analyze action fires, so load it
    // on demand instead of in the initial chunk. AI2: ONE shared getArticleText — the resolver
    // chain (RSS → direct → GNews redirect → AMP → Firecrawl → excerpt) lives server-side and
    // returns a reason code + excerpt-mode body so this never dead-ends.
    const { getArticleText } = await import('./modules/extractor');
    const art = await getArticleText(url, { rssText: content, signal });
    if (art.canceled) return { summary:'', error:'', canceled:true };  // user hit Cancel — neutral, not an error
    if (art.text && !art.excerpt) {
      body = art.text;                                  // tier (a): real extracted body
    } else if (art.text && art.excerpt) {
      body = art.text; fromPreview = true;              // tier (b): server excerpt mode
      excerptReason = art.reason; excerptCopy = art.copy;
    } else if (art.kind !== 'youtube' && (content || '').trim().length >= PREVIEW_MIN) {
      body = (content || '').trim(); fromPreview = true; // tier (b'): client RSS preview
      excerptReason = art.reason; excerptCopy = art.copy;
    } else {                                            // tier (c): nothing usable — honest reason + retry
      return { summary:'', error: art.copy || 'Full text unavailable', reason: art.reason, unavailable:true, retry: art.reason==='timeout'||art.reason==='upstream-error' };
    }
    // ADD-2.4: thin-text honesty — if the only text is the title (or < 300 chars), do NOT summarize
    // it into a restated headline. Signal the caller to show a "not enough text" state instead.
    if (fromPreview) {
      const b = String(body || '').trim();
      const head = String(title || '').trim().slice(0, 60).toLowerCase();
      if (b.length < 300 || (head && b.slice(0, 60).toLowerCase() === head)) {
        return { summary:'', error:'', notEnoughText:true, reason: excerptReason };
      }
    }
  }
  try {
    // `pv` puts the prompt version in the request URL, so it is part of the cache key:
    // bumping PROMPT_VERSION after a buildSystem() change retires the old cached
    // summaries instead of letting them be served for the rest of the stale window.
    // `k` is a per-(story,mode) token so distinct stories can never collide on one
    // cache entry (1d). It is derived from the extraction target url when present,
    // else the title, so the same story+mode is stable across reloads.
    const ck = hashKey(`${url || title || ''}|${mode}|${mode==='summary'?(detail||'detailed'):''}`);
    // Combine the per-mode timeout with the reader's Cancel signal so Cancel aborts the summarize too.
    const toSig = AbortSignal.timeout(mode==='briefing-gen'?BRIEFING_CLIENT_WAIT_MS:mode==='takeaways'?18000:22000);
    const reqSig = signal && AbortSignal.any ? AbortSignal.any([toSig, signal]) : (signal || toSig);
    const r = await fetch(`/api/summarize?pv=${encodeURIComponent(PROMPT_VERSION)}&k=${ck}`, {
      method:'POST', headers:{'Content-Type':'application/json'},
      body: JSON.stringify({type,title,content:body,mode,preview:fromPreview,detail:detail||'detailed'}),
      signal: reqSig,
    });
    if (!r.ok) {
      const e=await r.json().catch(()=>({}));
      const detail=e.error||`HTTP ${r.status}`;
      // The API now says what each provider did; keep it out of the UI string but log it,
      // so "everything timed out" is distinguishable from "no keys" when debugging.
      if (Array.isArray(e.attempts)) console.warn('[summarize] cascade failed', e.attempts);
      if (r.status===500&&/API_KEY/i.test(detail)) return {summary:'',error:'No AI provider configured.'};
      if (r.status===504) return {summary:'',error:'Timed out — try again.'};
      return {summary:'',error:`Unavailable (${detail.slice(0,100)})`, attempts:e.attempts, totalMs:e.totalMs, retired:e.retired};
    }
    const data=await r.json();
    return {summary:data.summary||'', error:'', provider:data.provider||'', model:data.model||'', promptVersion:data.promptVersion||'', fromPreview, excerptReason, excerptCopy, retired:data.retired, finishReason:data.finishReason||null, attempts:data.attempts, totalMs:data.totalMs};
  } catch(err) {
    if (signal && signal.aborted) return {summary:'',error:'',canceled:true};  // user Cancel — neutral
    return {summary:'',error:err.name==='TimeoutError'?'Timed out':'Network error'};
  }
}

// Capture-first path for pasted media links: hits /api/listen, which pulls real
// YouTube captions or transcribes audio via Groq Whisper and returns an honest
// `provenance` flag ('captions' | 'audio' | 'show-notes'). Falls back gracefully.
async function fetchListen(url) {
  try {
    const r = await fetch('/api/listen', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url }),
      signal: AbortSignal.timeout(60000),
    });
    if (!r.ok) return { summary: '', provenance: 'show-notes', error: `HTTP ${r.status}` };
    return await r.json();
  } catch (e) {
    return { summary: '', provenance: 'show-notes', error: e.name === 'TimeoutError' ? 'Timed out' : 'Network error' };
  }
}

// Consensus / contradiction detection for entity & topic pages.
async function fetchContradictions(topic, items) {
  try {
    const r = await fetch('/api/contradictions', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ topic, items }),
      signal: AbortSignal.timeout(20000),
    });
    if (!r.ok) return { consensus: '', conflicts: [] };
    return await r.json();
  } catch { return { consensus: '', conflicts: [] }; }
}

// "Sources disagree" panel — renders ONLY when a genuine factual conflict exists.
// Positions arrive already ordered strongest-tier-first from the API, so a lone
// verified source reads as authoritative rather than a false 50/50.
// TIER_LABEL now comes from the shared provenance module (./modules/provenance):
// 'inferred' still displays as "Unverified", so this panel reads exactly as before.
function SourcesDisagree({ topic, items }) {
  const [data, setData] = useState(null);
  const [expanded, setExpanded] = useState(false);
  useEffect(() => {
    let alive = true;
    if (!topic || !items || items.length < 3) { setData(null); return () => { alive = false; }; }
    const payload = items.slice(0, 10).map(a => ({
      title: a.title, summary: (a.desc || '').slice(0, 220),
      source: a.source || '', tier: a._tier || a.tier || 'reported',
    }));
    fetchContradictions(topic, payload).then(r => { if (alive) setData(r); });
    return () => { alive = false; };
  }, [topic, items]);
  if (!data || !Array.isArray(data.conflicts) || data.conflicts.length === 0) return null;
  // Denser cluster: show the consensus + the top conflict; collapse the rest under
  // a single expand (Google-News tightness).
  const shown = expanded ? data.conflicts : data.conflicts.slice(0, 1);
  return (
    <div className="disagree-panel">
      <div className="disagree-head"><span className="disagree-dot"/> Sources disagree</div>
      {data.consensus && <div className="disagree-consensus"><strong>Most agree:</strong> {data.consensus}</div>}
      {shown.map((c, i) => (
        <div key={i} className="disagree-conflict">
          <div className="disagree-issue">{c.issue}</div>
          {c.positions.map((p, j) => (
            <div key={j} className={`disagree-pos tier-${p.tier}`}>
              <span className="disagree-tier">{TIER_LABEL[p.tier] || p.tier}</span>
              <span className="disagree-claim">{p.claim}</span>
              {p.sources && p.sources.length > 0 && <span className="disagree-src">— {p.sources.join(', ')}</span>}
            </div>
          ))}
        </div>
      ))}
      {data.conflicts.length > 1 && (
        <button className="cluster-more" onClick={() => setExpanded(e => !e)}>
          {expanded ? 'Show less ▴' : `See ${data.conflicts.length - 1} more ▾`}
        </button>
      )}
    </div>
  );
}

// Coverage-gap discovery: stories multiple wider outlets cover that none of the
// reader's own sources touched. Capped at 'reported' tier by the API.
async function fetchDiscover(category, keywords, followedSources, mode = 'gap') {
  try {
    const r = await fetch('/api/discover', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ category, keywords, followedSources, mode }),
      signal: AbortSignal.timeout(15000),
    });
    if (!r.ok) return { items: [] };
    return await r.json();
  } catch { return { items: [] }; }
}

// Team/league name → wide-scan search keyword. Short mascot names ("Rockets",
// "Heat") are ambiguous on an open web search, so we qualify them with the league
// (Rockets → "Rockets NBA") to pull the right sport's coverage across all outlets.
const LEAGUE_QUALIFIER = {
  // Sports-tab keys (Tier-3 team page derives league from the URL tab).
  nfl: 'NFL', nba: 'NBA', mlb: 'MLB',
  cfb: 'college football', cbb: 'college basketball',
  cbase: 'college baseball', racing: 'horse racing', golf: 'golf',
  // ESPN league slugs (the My-Teams hub's activeTeam.league uses these).
  'college-football': 'college football',
  'mens-college-basketball': 'college basketball',
  'womens-college-basketball': 'college basketball',
  'college-baseball': 'college baseball',
};
function teamScanKeyword(name, league) {
  const q = LEAGUE_QUALIFIER[league];
  return q ? `${name} ${q}` : name;
}


function TakeawaysContent({text}) {
  if (!text) return null;
  const lines = text.split('\n').filter(l=>l.trim());
  return (
    <div className="takeaways-list">
      {lines.map((line,i) => {
        const m = line.match(/\*\*(\d+)\.\s*([^*]+)\*\*\s*[—–-]\s*(.*)/);
        if (m) return (
          <div key={i} className="takeaway-item">
            <span className="takeaway-num">{m[1]}</span>
            <div><span className="takeaway-head">{m[2].trim()}</span><span className="takeaway-body"> — {m[3].trim()}</span></div>
          </div>
        );
        return <div key={i} className="takeaway-item"><div style={{fontSize:'var(--fs-meta)',color:'var(--text2)',lineHeight:1.55}}>{line.replace(/\*\*/g,'')}</div></div>;
      })}
    </div>
  );
}

// ─── SOURCE URL MAP ───────────────────────────────────────────────────────────
const SOURCE_URLS = {
  'BBC News':'https://www.bbc.com/news','Reuters Top News':'https://www.reuters.com',
  'CNBC Top News':'https://www.cnbc.com','Fox News':'https://www.foxnews.com',
  'NY Post':'https://nypost.com','The Hill':'https://thehill.com',
  'TechCrunch':'https://techcrunch.com','Washington Times':'https://www.washingtontimes.com',
  'The Guardian US':'https://www.theguardian.com/us','Axios':'https://www.axios.com',
  'Bloomberg':'https://www.bloomberg.com/markets',
  'Breitbart':'https://www.breitbart.com','KHOU Houston':'https://www.khou.com',
  'Click2Houston':'https://www.click2houston.com','Chron.com':'https://www.chron.com',
  'ESPN NFL':'https://www.espn.com/nfl','ESPN NBA':'https://www.espn.com/nba',
  'ESPN MLB':'https://www.espn.com/mlb','ESPN CFB':'https://www.espn.com/college-football',
  'ESPN CBB':'https://www.espn.com/mens-college-basketball',
  'CBS Sports NFL':'https://www.cbssports.com/nfl','CBS Sports NBA':'https://www.cbssports.com/nba',
  'CBS Sports MLB':'https://www.cbssports.com/mlb','CBS Sports CFB':'https://www.cbssports.com/college-football',
  'CBS Sports CBB':'https://www.cbssports.com/college-basketball',
  'Pro Football Talk':'https://profootballtalk.nbcsports.com','Bleacher Report':'https://bleacherreport.com',
  'The Ringer':'https://www.theringer.com','Athlon Sports':'https://athlonsports.com',
  '247Sports':'https://247sports.com','Kentucky Sports Radio':'https://kentuckysportsradio.com',
  'On3 Recruiting':'https://www.on3.com','The Spun':'https://thespun.com',
  'Reuters Business':'https://www.reuters.com/business','CNBC Energy':'https://www.cnbc.com/energy',
  'Oilprice.com':'https://oilprice.com','Utility Dive':'https://www.utilitydive.com',
  'Data Center Dynamics':'https://www.datacenterdynamics.com','Power Magazine':'https://www.powermag.com',
  'Rigzone':'https://www.rigzone.com','MIT Tech Review':'https://www.technologyreview.com',
  'AI News':'https://artificialintelligence-news.com','Canary Media':'https://www.canarymedia.com',
  'The Guardian Business':'https://www.theguardian.com/business','CNBC Tech':'https://www.cnbc.com/technology',
  'MarketWatch':'https://www.marketwatch.com','Yahoo Finance':'https://finance.yahoo.com',
  'Kiplinger':'https://www.kiplinger.com','Motley Fool':'https://www.fool.com',
  'Investopedia':'https://www.investopedia.com','BiggerPockets':'https://www.biggerpockets.com',
  'CNBC Finance':'https://www.cnbc.com','The Babylon Bee':'https://babylonbee.com',
  'The Onion':'https://www.theonion.com',
};

// ─── PAYWALL DETECTOR ────────────────────────────────────────────────────────
function isPaywalled(link) {
  if (!link) return false;
  try {
    const host = new URL(link).hostname.replace('www.','');
    return PAYWALL_DOMAINS.has(host);
  } catch { return false; }
}

// ─── WEB SEARCH — Google News RSS (recent articles) + DuckDuckGo fallback ────
// AO5 + AP1: SmartBrief read — POST {mode:'newsletters'} to the existing /api/discover (server key only).
// Returns [] on any failure / empty table. No secret ever reaches the client.
// AP1 OWNER GATE: the endpoint only answers with the owner token in the x-newshub-owner header.
// The token lives device-locally under OWNER_TOKEN_KEY (set once in Customize → Owner access).
// With no token on this device we make NO call at all and return [] — the card falls to its empty
// state. The token is read here only to attach the header; it is never logged.
const OWNER_TOKEN_KEY = 'mnh_owner_token';
function getOwnerToken() { try { return localStorage.getItem(OWNER_TOKEN_KEY) || ''; } catch { return ''; } }
async function fetchNewsletters() {
  const token = getOwnerToken();
  if (!token) return []; // no owner token on this device → no network call
  try {
    const r = await fetchWithTimeout('/api/discover', 10000, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-newshub-owner': token }, body: JSON.stringify({ mode: 'newsletters' }) });
    if (!r.ok) return [];
    const d = await r.json();
    return Array.isArray(d.newsletters) ? d.newsletters : [];
  } catch { return []; }
}
// AQ4: og:image enrichment — ask the server (extract ?og=1) for a page's og:image / twitter:image.
// Google-News redirect links and non-https are skipped client-side; results cached in sessionStorage
// (per URL) so a story is never re-fetched. Returns '' on any miss. The server never proxies bytes.
// S2: og:image enrichment. Returns { img, reason } (reason feeds the ?debug reasonHistogram).
// Guards against wasted calls: a session negative cache (_ogFail) + a localStorage cache with a 24h
// TTL (try/catch, per-viewer) so a URL that already failed or already resolved is never re-fetched;
// aggregator/bot-wall hosts (no og to fetch) are skipped outright.
const _ogFail = new Set(); // links whose enrich failed THIS session — never retried
const OG_BAD_HOST = /(^|\.)(news\.google\.com|twitter\.com|x\.com|t\.co|facebook\.com|reddit\.com|youtube\.com|youtu\.be)$/i;
const _ogHost = l => { try { return new URL(l).host.replace(/^www\./, ''); } catch { return ''; } };
export function ogKnownBad(link) { return !link || !/^https:\/\//i.test(link) || OG_BAD_HOST.test(_ogHost(link)) || _ogFail.has(link); }
// T5 + V3.3: og-enrichment budget lives in a pure, unit-tested module (≤24 /api/extract per page load
// globally AND ≤8 per category). OG_BUDGET_MAX is re-exported here only for the imagesInFeed _total label.
const OG_BUDGET_MAX = OG_BUDGET_MAX_;
// W7: is this link's og:image already in the fresh (<24h) cache? Cache hits make no /api/extract call,
// so they are enriched for free and don't count against the enrichment budget.
function ogCached(link) {
  if (!link) return false;
  try { const raw = localStorage.getItem(SK + 'og_' + link); if (!raw) return false; const c = JSON.parse(raw); return !!(c && Date.now() - c.at < 24 * 3600e3); } catch { return false; }
}
// X6: a 24h NEGATIVE cache of og-barren HOSTS. A host that returns no og:image repeatedly (≥3 links)
// is skipped for 24h, so Pop-Culture-style feeds whose pages never carry og don't burn the budget on
// every load. Persisted (localStorage) so it survives reloads; counted as cachedFree, not an attempt.
const OG_HOSTNEG_KEY = SK + 'og_hostneg';
function _ogHostNeg() { try { return JSON.parse(localStorage.getItem(OG_HOSTNEG_KEY) || '{}') || {}; } catch { return {}; } }
function ogHostNegBad(host) { if (!host) return false; const m = _ogHostNeg()[host]; return !!(m && m.n >= 3 && Date.now() - m.at < 24 * 3600e3); }
function ogHostNegMark(host) { if (!host) return; try { const m = _ogHostNeg(); const cur = m[host] && Date.now() - m[host].at < 24 * 3600e3 ? m[host] : { n: 0 }; m[host] = { n: cur.n + 1, at: Date.now() }; localStorage.setItem(OG_HOSTNEG_KEY, JSON.stringify(m)); } catch {} }
// R39: the first More tap on Home competed with the og-enrichment pool (fetch + JSON + setArts re-render
// of the whole feed). While the menu is opening, the pool YIELDS (workers wait between links) and its
// result commit is a non-urgent transition, so the menu's own update paints first. No new dependency.
const MENU_YIELD_MS = 1200;
function pauseEnrichForMenu() { try { window.__menuYieldUntil = Date.now() + MENU_YIELD_MS; // separate from S3.3's skip flag: a menu tap DEFERS enrichment, never cancels it
   window.__dbg && ((window.__dbg.menuYield = window.__dbg.menuYield || { count: 0 }).count++); } catch {} }
async function waitEnrichUnpaused() { try { while (typeof window !== 'undefined' && (window.__menuYieldUntil > Date.now() || window.__pauseEnrich > Date.now())) await new Promise(r => setTimeout(r, 100)); } catch {} }
async function enrichImage(link) {
  if (!link || !/^https:\/\//i.test(link)) return { img: '', reason: 'insecure' };
  if (OG_BAD_HOST.test(_ogHost(link))) { ogNoteCached(); return { img: '', reason: 'gnews-skip' }; }
  if (_ogFail.has(link)) { ogNoteCached(); return { img: '', reason: 'already-failed' }; }
  if (ogHostNegBad(_ogHost(link))) { ogNoteCached(); return { img: '', reason: 'host-og-barren' }; } // X6: 24h no-og host skip
  try { const raw = localStorage.getItem(SK + 'og_' + link); if (raw) { const c = JSON.parse(raw); if (c && Date.now() - c.at < 24 * 3600e3) { ogNoteCached(); return { img: c.v || '', reason: 'cached' }; } } } catch {}
  try {
    const r = await fetchWithTimeout(`/api/extract?og=1&url=${encodeURIComponent(link)}`, 8000);
    if (!r.ok) { _ogFail.add(link); return { img: '', reason: r.status >= 500 ? 'server-5xx' : 'http-' + r.status }; }
    const d = await r.json(); const img = (d && d.image) || '';
    let reason = 'ok';
    if (d.skip) reason = 'gnews-skip';
    else if (d.throttled) reason = 'throttled';
    else if (d.err) reason = /too-large/.test(d.err) ? 'too-large' : /timeout/.test(d.err) ? 'timeout' : /blocked/.test(d.err) ? 'blocked' : 'error';
    else if (!img) reason = 'no-og';
    if (img) { try { localStorage.setItem(SK + 'og_' + link, JSON.stringify({ v: img, at: Date.now() })); } catch {} }
    else { _ogFail.add(link); if (reason === 'no-og') ogHostNegMark(_ogHost(link)); } // X6: tally the barren host
    return { img, reason };
  } catch { _ogFail.add(link); return { img: '', reason: 'timeout' }; }
}
async function fetchWebSearch(query) {
  // Primary: Google News RSS via existing CORS proxy chain — returns real recent articles
  try {
    const gnUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=en-US&gl=US&ceid=US:en`;
    const { items } = await fetchRSS(gnUrl);
    if (items && items.length > 0) {
      return items.slice(0, 8).map(item => ({
        title: item.title,
        desc: item.desc ? item.desc.replace(/<[^>]*>/g, '').slice(0, 200) : '',
        link: item.link,
        source: item.source || 'Google News',
        pubDate: item.pubDate,
      }));
    }
  } catch {}

  // Fallback: DuckDuckGo Instant Answer
  try {
    const r = await fetchWithTimeout(`https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_redirect=1&no_html=1`, 6000);
    if (r.ok) {
      const d = await r.json();
      const results = [];
      if (d.AbstractText && d.AbstractURL) {
        results.push({ title: d.Heading || query, desc: d.AbstractText, link: d.AbstractURL, source: d.AbstractSource || 'Web' });
      }
      (d.RelatedTopics || []).slice(0, 5).forEach(t => {
        if (t.Text && t.FirstURL) {
          results.push({ title: t.Text.split(' - ')[0] || t.Text, desc: t.Text, link: t.FirstURL, source: 'DuckDuckGo' });
        }
      });
      if (results.length > 0) return results;
    }
  } catch {}
  return [];
}

// ─── TRENDING TOPICS — derived from loaded article titles ────────────────────
// TREND_STOP, clusterStories, hotClusterTopics, heatScore now live in ./modules/clustering
function getTrendingTopics(arts, limit = 10) {
  const counts = {};
  Object.values(arts).flat().forEach(a => {
    const words = (a.title || '').toLowerCase()
      .replace(/[^a-z\s]/g, ' ')
      .split(/\s+/)
      .filter(w => w.length > 4 && !TREND_STOP.has(w));
    for (let i = 0; i < words.length - 1; i++) {
      const bg = `${words[i]} ${words[i + 1]}`;
      counts[bg] = (counts[bg] || 0) + 1;
    }
    words.forEach(w => {
      if (w.length > 6) counts[w] = (counts[w] || 0) + 0.4;
    });
  });
  return Object.entries(counts)
    .filter(([, v]) => v >= 1.5)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([k]) => k);
}

// retrieval (retrieveFeedContext / buildFeedContextBlock) now lives in ./modules/retrieval

// Source recommendations based on search query
function suggestSourcesForQuery(query) {
  const q = query.toLowerCase();
  const out = [];
  if (/ercot|grid|texas energy|permian/.test(q)) {
    out.push({ name: 'EnergyWire', url: 'https://www.eenews.net/sections/energywire/feed/', cat: 'business' });
    out.push({ name: 'ERCOT Insider', url: 'https://www.ercotinsider.com/feed', cat: 'business' });
  }
  if (/data center|hyperscale|ai infra/.test(q)) {
    out.push({ name: 'Data Center Frontier', url: 'https://www.datacenterfrontier.com/feed/', cat: 'business' });
  }
  if (/midstream|pipeline/.test(q)) {
    out.push({ name: 'Pipeline & Gas Journal', url: 'https://pgjonline.com/rss', cat: 'business' });
  }
  if (/macro|fed|rates|treasuries/.test(q)) {
    out.push({ name: 'WSJ Real Time Econ', url: 'https://feeds.a.dj.com/rss/RSSEconomy.xml', cat: 'finance' });
  }
  if (/recruiting|nil|transfer portal/.test(q)) {
    out.push({ name: 'On3 NIL', url: 'https://www.on3.com/nil/feed/', cat: 'sports' });
  }
  return out;
}

// v26: Dynamic "Why It Matters" — built from user's keyword config + teams.
// Returns relevance lines specific to the article. Returns [] when not relevant.
function whyItMatters(article, userKw, userTeams) {
  const title = (article.title || '').toLowerCase();
  const desc = (article.desc || '').toLowerCase();
  const text = title + ' ' + desc;
  const lines = [];

  // Check user's own keywords for direct relevance
  const allUserKws = Object.values(userKw || {}).flat();
  const matchedKws = allUserKws.filter(k => k && text.includes(k.toLowerCase()));
  if (matchedKws.length > 0) {
    lines.push(`Matches your tracked topics: ${matchedKws.slice(0, 3).join(', ')}.`);
  }

  // Check favorite teams
  const favTeams = (userTeams || []).filter(t => t.match && text.includes((t.match || '').toLowerCase()));
  if (favTeams.length > 0) {
    lines.push(`Your team${favTeams.length > 1 ? 's' : ''}: ${favTeams.map(t => t.emoji + ' ' + t.team).join(', ')}.`);
  }

  // Energy / BD pipeline signals
  if (/ercot|grid|peaker|gas|lng|permian|fuel cell|hydrogen|microgrid|distributed power/.test(text)) {
    lines.push('Direct read on energy BD pipeline — watch for RFP signals in 30-60 days.');
  }
  if (/data center|hyperscale|ai infra|nvidia|onshoring/.test(text)) {
    lines.push('Energy + AI intersection — high-conviction growth zone.');
  }

  // Macro signals
  if (/fed|interest rates|yield|treasur|inflation|powell/.test(text)) {
    lines.push('Macro signal — rate path affects both dividend strategy and real estate.');
  }

  // Houston / Texas local
  if (/houston|harris county/.test(text) && !favTeams.length) {
    lines.push('Local impact — may affect business or community.');
  }

  // AI / tech disruption
  if (/\bai\b|chatgpt|openai|anthropic|claude|gemini|llm|artificial intelligence/.test(text)) {
    lines.push('AI / disruption angle — flag for business opportunities filter.');
  }

  return lines.slice(0, 2); // cap at 2 lines to keep the callout tight
}

// ─── STORY CLUSTERING ─────────────────────────────────────────────────────────
// Groups articles covering the same story. Uses bigram Jaccard similarity on
// titles (threshold 0.28) within a 6-hour window. Returns articles with a
// `_clusterSize` and `_clusterSources` so the card can show "3 sources covering this".
// clusterStories now lives in ./modules/clustering

// F8: Opinion/Analysis label — rules-only, in its own module (one editable constant
// OPINION_SOURCES). Imported at the top of the file; never read by tiering/ranking.

// StateOfPlay + SnapshotCard components now live in ./modules/state-of-play and ./modules/snapshot-card

// ─── GLOBAL CSS ───────────────────────────────────────────────────────────────
// Ghost design principles:
//   • Cards invisible at rest — no border, no shadow, no background
//   • Hierarchy through typography only: size, weight, color, spacing
//   • Chrome removed everywhere possible; structure implied by whitespace
//   • Utility strip = whisper bar: slim, low-contrast, stays out of the way
//   • Breaking banner: flush inline strip, not a bolted slab
//   • Sidebar: no card boxes — section label + list only
//   • Scoreboard keeps structural box (it IS a widget, not editorial content)
// T6: GLOBAL_CSS moved to ./global.css so Vite minifies it (strips ~52KB of comments + whitespace)
// and emits it as a stylesheet instead of a 202KB string parsed as part of the initial JS chunk.
import "./global.css";


// ─── DIVERSITY-AWARE TRENDING (velocity-scored) ───────────────────────────────
// Scores articles by keyword match + publication velocity (articles-per-topic in
// last 1h vs last 3h ratio). A topic with 3 articles in the last hour is hotter
// than one with 10 spread across the day. Caps per-category to avoid Sports domination.
function diverseTrending(arts, kw, limit = 8, maxPerCat = 2) {
  const allKws = Object.values(kw).flat().map(k => k.toLowerCase());
  const all = Object.values(arts).flat();
  const now = Date.now();
  const oneHour = 60 * 60 * 1000;
  const threeHours = 3 * oneHour;

  // Build topic velocity: for each keyword, count articles in 1h vs 3h
  const kwVelocity = {};
  for (const k of allKws) {
    const recent1h = all.filter(a => {
      const age = now - new Date(a.pubDate).getTime();
      return age < oneHour && (a.title + ' ' + (a.desc||'')).toLowerCase().includes(k);
    }).length;
    const recent3h = all.filter(a => {
      const age = now - new Date(a.pubDate).getTime();
      return age < threeHours && (a.title + ' ' + (a.desc||'')).toLowerCase().includes(k);
    }).length;
    kwVelocity[k] = recent3h > 0 ? (recent1h / recent3h) : 0;
  }

  const seen = new Set();
  const deduped = all.filter(a => {
    const k = a.title.slice(0,60).toLowerCase().replace(/\s+/g,'');
    if (seen.has(k)) return false; seen.add(k); return true;
  });

  deduped.sort((a,b) => {
    const aTxt=(a.title+' '+(a.desc||'')).toLowerCase();
    const bTxt=(b.title+' '+(b.desc||'')).toLowerCase();
    const aKws = allKws.filter(k=>aTxt.includes(k));
    const bKws = allKws.filter(k=>bTxt.includes(k));
    // Velocity bonus: sum velocity scores of matched keywords
    const aVel = aKws.reduce((s,k) => s + (kwVelocity[k]||0), 0);
    const bVel = bKws.reduce((s,k) => s + (kwVelocity[k]||0), 0);
    const aScore = aKws.length * 2 + aVel;
    const bScore = bKws.length * 2 + bVel;
    if (bScore !== aScore) return bScore - aScore;
    return new Date(b.pubDate) - new Date(a.pubDate);
  });

  const catCounts = {};
  const result = [];
  for (const a of deduped) {
    const cat = a.cat || 'general';
    if (!catCounts[cat]) catCounts[cat] = 0;
    if (catCounts[cat] >= maxPerCat) continue;
    catCounts[cat]++;
    result.push(a);
    if (result.length >= limit) break;
  }
  return result;
}

// ─── AUDIO LISTEN (Web Speech API TTS) ───────────────────────────────────────
// Uses the browser's SpeechSynthesis API — free, no API key needed.
// Prefers voices matching Australian English (Siri-adjacent) when available,
// falls back to any English voice, then system default.
function AudioListen({ text, title }) {
  const [listening, setListening] = useState(false);
  const [supported] = useState(() => typeof window !== 'undefined' && 'speechSynthesis' in window);
  const utterRef = useRef(null);

  const getBestVoice = () => {
    if (!window.speechSynthesis) return null;
    const voices = window.speechSynthesis.getVoices();
    // Priority: Australian English (Siri-style) → British English → any English
    return (
      voices.find(v => v.lang === 'en-AU') ||
      voices.find(v => v.lang === 'en-GB') ||
      voices.find(v => v.lang.startsWith('en') && v.name.toLowerCase().includes('female')) ||
      voices.find(v => v.lang.startsWith('en')) ||
      null
    );
  };

  const handleListen = () => {
    if (!supported) return;
    if (listening) {
      window.speechSynthesis.cancel();
      setListening(false);
      return;
    }
    const content = title ? `${title}. ${text || ''}` : text || '';
    if (!content.trim()) return;
    const utter = new SpeechSynthesisUtterance(content.slice(0, 1200));
    utter.rate = 0.95;
    utter.pitch = 1.0;
    utter.volume = 1.0;
    const voice = getBestVoice();
    if (voice) utter.voice = voice;
    utter.onend = () => setListening(false);
    utter.onerror = () => setListening(false);
    utterRef.current = utter;
    setListening(true);
    window.speechSynthesis.speak(utter);
  };

  if (!supported) return null;

  return (
    <button className={`fc-listen-btn ${listening ? 'listening' : ''}`} onClick={e => { e.stopPropagation(); handleListen(); }} title={listening ? 'Stop reading' : 'Listen to article'}>
      {listening ? (
        <><span className="listen-wave"><span className="listen-bar"/><span className="listen-bar"/><span className="listen-bar"/><span className="listen-bar"/><span className="listen-bar"/></span> Stop</>
      ) : (
        <><Music size={13} aria-hidden="true"/> Listen</>
      )}
    </button>
  );
}



// ─── ACTIVE SCORES BAR — compact live/final games for General homepage ────────
// Shared ESPN-style score tile — the SAME card on the homepage strip
// (ActiveScoresBar) and the Sports-page strip (SportsScoreStrip), so the
// scoreboard looks like one component everywhere (Pass G item 6). Each strip
// prepares `_leagueLabel` + `_fav` on the game before handing it here.
const SCORE_LEAGUE_LABEL = { nfl:'NFL', nba:'NBA', mlb:'MLB', cfb:'CFB', cbb:'CBB' };
// ADD-5.4: the scoreboard strip loaded ~30 ESPN logo images, breaking the phone image budget. On
// phone (<=640) render the abbreviation placeholder only — NO <img>, so nothing is fetched; iPad/
// desktop keep the lazy logo within their image budget.
// H2: consistent circular abbreviation fallback when a team logo image fails/blocks.
function ScoreLogo({ url, abbr }) {
  const [err, setErr] = useState(false);
  // AV.2 A6 (D10): phones showed monograms because of a deliberate PHONE_NO_LOGO gate — logos render everywhere now.
  if (!url || err) return <span className="score-tile-logo score-tile-logo-ph" aria-hidden="true">{(abbr || '').replace(/[^A-Za-z]/g, '').slice(0, 2).toUpperCase()}</span>;
  return <img className="score-tile-logo" src={url} alt="" loading="lazy" onError={() => setErr(true)}/>;
}
// AA1: calm scores. A live game shows its period/clock when the data has it ("Q3 4:12", "Top 7",
// "Halftime", "Delay") and NOTHING otherwise — never the words "Live" / "In progress". No red, no
// dot, no pulse: the scores are shown, so there is no need to shout that they are live. Red in the
// product means exactly one thing — Breaking.
function liveClock(g) {
  const s = (g.status || '').trim();
  if (/\b(live|in[\s-]?progress|in\s*prog)\b/i.test(s)) return ''; // no usable clock → show nothing
  return s;
}
function ScoreTile({ g }) {
  const live = g.state === 'in';
  const final = g.state === 'post';
  const home = g.homeAbbr || g.homeName || 'HOME';
  const away = g.awayAbbr || g.awayName || 'AWAY';
  const h = parseInt(g.homeScore) || 0, a = parseInt(g.awayScore) || 0;
  // H2: "leading/winning" gets a heavier WEIGHT, never colour — for live and final.
  const homeLead = (final || live) && h > a, awayLead = (final || live) && a > h;
  return (
    <div className={`score-tile ${live ? 'live' : ''} ${g._fav ? 'fav' : ''}`}
      onClick={() => g.link && window.open(g.link, '_blank')}>
      {/* V1c: the followed-team marker is an accent LEFT-EDGE tint on the tile (.score-tile.fav), not
          an absolute ★ in the top-right corner — the corner star overlapped the score digit ("13★"). */}
      <div className="score-tile-row">
        <span className="score-tile-side">
          <ScoreLogo url={g.awayLogo} abbr={away}/>
          <span className={`score-tile-team ${awayLead ? 'win' : ''}`}>{away}</span>
        </span>
        <span className={`score-tile-score ${awayLead ? 'win' : ''}`}>{(live || final) ? g.awayScore : ''}</span>{/* X5c: no 0/0 dashes for a scheduled game — the kickoff time is shown below */}
      </div>
      <div className="score-tile-row">
        <span className="score-tile-side">
          <ScoreLogo url={g.homeLogo} abbr={home}/>
          <span className={`score-tile-team ${homeLead ? 'win' : ''}`}>{home}</span>
        </span>
        <span className={`score-tile-score ${homeLead ? 'win' : ''}`}>{(live || final) ? g.homeScore : ''}</span>
      </div>
      <div className={`score-tile-status ${live ? 'live' : final ? 'final' : 'pre'}`}>
        {g._leagueLabel && <span className="score-tile-lg">{g._leagueLabel}</span>}
        {(() => { const when = live ? liveClock(g) : final ? 'Final' : (fmtKickoff(g.date) || g.status || ''); return (when || live) ? <span className="score-tile-when">{live && <span className="score-live-dot" aria-hidden="true"/>}{live ? `LIVE${when ? ' ' + when : ''}` : when}</span> : null; })()}{/* A5: status chip — LIVE + clock/period, Final, or the start time (read from the store; nothing guessed) */}
      </div>
    </div>
  );
}

function ActiveScoresBar({ onGoToSports, favTeams }) {
  // I1: scores come from the store, not props — this subscribes ActiveScoresBar alone, so
  // a score tick on Home re-renders only this bar, never App or the feed.
  const { scores } = useScores();
  // Followed/favorite teams' games sort to the FRONT and get an accent highlight;
  // then live games; then the rest. `favTeams` is a list of {match} terms built from
  // the user's favorites config AND their My Teams follow set.
  const games = useMemo(() => {
    const all = [];
    // X2: only games within ±24h of now — the strip hides entirely when there is nothing
    // current (no stale "Final" from three days ago, no game a week out).
    const now = Date.now();
    const within24h = g => { const t = new Date(g && g.date).getTime(); return Number.isFinite(t) ? Math.abs(now - t) <= 24 * 3600e3 : true; };
    Object.entries(scores || {}).forEach(([key, gs]) =>
      (gs || []).filter(g => isGameActive(g) && within24h(g)).forEach(g => all.push({ ...g, _league: key })));
    if (!all.length) return [];
    // U2: FOLLOWED TEAMS FIRST — a followed team's game always leads the Home scores bar, even over a
    // live game the user doesn't follow (matches the Sports-page strip). Within each group: live →
    // upcoming (by kickoff) → finals (newest). `_fav` is set in .map below before the sort reads it.
    const stateOrd = g => g.state === 'in' ? 0 : g.state === 'pre' ? 1 : 2;
    return all
      .map(g => ({ ...g, _fav: !!favoriteInList(g, favTeams || []), _leagueLabel: SCORE_LEAGUE_LABEL[g._league] || (g._league || '').toUpperCase() }))
      .sort((a, b) =>
        ((b._fav ? 1 : 0) - (a._fav ? 1 : 0)) ||
        (stateOrd(a) - stateOrd(b)) ||
        (new Date(a.date) - new Date(b.date)))
      .slice(0, 8); // X2: ≤8 cards
  }, [scores, favTeams]);

  const gRef = useRef(null); gRef.current = games;
  useEffect(() => registerSpeakable('module:scores', 'Live scores', 'module', () => ({ games: gRef.current, max: 8 })), []); // R62
  if (!games.length) return null;

  return (
    <div className="home-scores">
      <div className="home-scores-head">
        {/* AA1: always plain "Scores" — the scores are shown, so there is no "live" shout and no dot. */}
        <span className="home-scores-label">Scores</span>
        <ListenButton target="module:scores" icon="live scores"/>
      </div>
      <div className="score-strip-scroll home-scores-scroll" data-no-swipe>
        {games.map((g, i) => <ScoreTile key={`${g._league}-${i}`} g={g}/>)}
      </div>
      {/* AV.2 A4b: "All →" sits at the RIGHT end of the strip (was under the label). */}
      <button className="home-scores-see-all" onClick={onGoToSports}>All →</button>
    </div>
  );
}

// ─── EXPLAIN CONTENT ─────────────────────────────────────────────────────────
function ExplainContent({ text }) {
  if (!text) return null;
  const lines = text.split('\n').filter(l => l.trim());
  const sections = [];
  let cur = null;
  for (const line of lines) {
    const m = line.match(/^\*\*([^*]+)\*\*\s*[—–-]?\s*(.*)/);
    if (m) {
      if (cur) sections.push(cur);
      cur = { head: m[1].trim(), body: m[2].trim() };
    } else if (cur) {
      cur.body += (cur.body ? ' ' : '') + line;
    } else {
      sections.push({ head: null, body: line });
    }
  }
  if (cur) sections.push(cur);
  return (
    <>
      {sections.map((s, i) => (
        <div key={i} className="fc-explain-section">
          {s.head && <div className="fc-explain-head">{s.head}</div>}
          <div className="fc-explain-body">{s.body}</div>
        </div>
      ))}
    </>
  );
}


// ─── TODAY ITEM ───────────────────────────────────────────────────────────────


// ─── MORNING BRIEFING INLINE (v19 enhanced) ──────────────────────────────────
// Editorial-style briefing: single synthesized paragraph + 3–5 bullet
// takeaways + "Updated Xm ago" timestamp + visible Refresh Digest button.
// Parses AI output for bullet markers (- or • or numbered) and splits into
// paragraph vs. bullets. Ghost treatment — no card, no border, no bg.
function MorningBriefingInline({arts, excludeCats}) {
  const effectiveExclude = excludeCats || BRIEFING_EXCLUDE_CATS;
  const [body, setBody]       = useState('');   // main paragraph
  const [bullets, setBullets] = useState([]);   // array of strings
  const [ts, setTs]           = useState(null); // timestamp of last gen
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState('');
  const dateStr = new Date().toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric'});
  // AQ3: after 8s with no AI result, fall back to a DETERMINISTIC Quick digest (top 3 per category
  // from the feeds already loaded) so Briefing never sits on "Generating…".
  const [slowBrief, setSlowBrief] = useState(false);
  useEffect(() => { if (!loading) { setSlowBrief(false); return undefined; } const id = setTimeout(() => setSlowBrief(true), 8000); return () => clearTimeout(id); }, [loading]);
  // R11: the deterministic "5 things" — ONE cluster pass across categories (a story appears once),
  // ranked by importance (not first-per-category recency). Renders with no AI at all.
  const quickDigest = useMemo(() => fiveThings(arts, { exclude: excludeCats || BRIEFING_EXCLUDE_CATS }), [arts, excludeCats]);

  // Parse AI output: first non-bullet paragraph = body, bullets = takeaways
  const parseBriefing = (text) => {
    const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
    const paragraphs = [];
    const bulletLines = [];
    for (const line of lines) {
      // Match -, •, *, or numbered bullets
      const m = line.match(/^(?:[-•*]|\d+[.)])\s+(.+)$/);
      if (m) bulletLines.push(m[1].trim());
      else paragraphs.push(line);
    }
    // Body = joined non-bullet paragraphs (usually just one)
    return { body: paragraphs.join(' '), bullets: bulletLines.slice(0, 5) };
  };

  const generate = useCallback(async (trigger = 'manual') => {
    setLoading(true); setError('');
    try { // R55: whatever throws, the page ends in an honest state, never a stuck spinner
    // R21 (c): an attempt row exists the moment generation STARTS (updated when it ends) — a browser that
    // gives up mid-request still leaves a record; briefingAi was null on a stale open.
    const _startedAt = Date.now();
    if (DEBUG && typeof window !== 'undefined') { try { (window.__dbg = window.__dbg || {}).briefingAi = { ok: null, status: 'running', trigger: typeof trigger === 'string' ? trigger : 'manual', startedAt: new Date(_startedAt).toISOString(), attempts: [], skipped: null, lastRun: null }; import('./modules/briefing/last-run.js').then(m => { try { if (window.__dbg.briefingAi && window.__dbg.briefingAi.status === 'running') window.__dbg.briefingAi.lastRun = m.getLastRun(); } catch {} }).catch(() => {}); } catch {} }

    // ── TIER 1: Priority briefing sources (Axios, Morning Brew, Morning Wire, Bloomberg) ──
    // Pull the latest 1-2 articles from each priority source. These are
    // labeled as "anchor" content for the AI synthesis.
    // R17: the guard is lazy — only a Generate pays for it (keeps it out of the initial chunk)
    const { briefingInputOk, guardSentences, sentencesOf } = await import('./modules/briefing/guard.js');
    const allArts = Object.values(arts).flat().filter(a => !isPromoItem(a) && briefingInputOk(a)); // K3 · R17 (c): same filter as the 5 things
    const tier1 = [];
    const tier1Keys = new Set(); // dedup keys for Tier 2 to filter against
    briefingSourceList().forEach(srcName => {
      const matches = allArts
        .filter(a => a.source === srcName)
        .sort((a,b) => new Date(b.pubDate) - new Date(a.pubDate))
        .slice(0, 2);
      matches.forEach(a => {
        tier1.push({...a, _priority: srcName});
        const key = a.title.slice(0,60).toLowerCase().replace(/\s+/g,'');
        tier1Keys.add(key);
      });
    });

    // ── TIER 2: per-category headlines (R11: one cluster pass, importance-ranked, deduped vs Tier 1) ──
    const tier2 = {};
    const taken = new Set(tier1.map(a => a.link));
    for (const [cat, items] of Object.entries(briefingSections(arts, { exclude: effectiveExclude, taken }))) tier2[cat] = items.map(a => a.title);

    // Build the structured AI prompt
    const tier1Block = tier1.length > 0
      ? `PRIORITY BRIEFINGS (today's authoritative summaries from Axios, Morning Brew, Morning Wire, Bloomberg):\n${tier1.map(a => `• [${a.source}] ${a.title}`).join('\n')}`
      : '';
    const tier2Block = Object.entries(tier2).map(([cat, hl]) =>
      `${CATS[cat]?.label || cat.toUpperCase()}:\n${hl.map(t => `• ${t}`).join('\n')}`
    ).join('\n\n');

    const prompt = `You are synthesizing a smart professional briefing in the style of Morning Brew + Axios + Bloomberg 5 Things — punchy, specific, no fluff. A busy executive checks this multiple times a day.

${tier1Block}

FRESH HEADLINES BY CATEGORY:
${tier2Block}

OUTPUT FORMAT:
1. A punchy 3-4 sentence opening paragraph synthesizing the day's biggest story or theme. Be specific and name the actual stories. Lead with what changed today, not what's ongoing.
2. 5-7 bullet takeaways covering the most important news across the categories above. Each bullet must:
   - Start with a dash marker (-)
   - Be one specific sentence (no fluff)
   - Name the actual story/people/companies
   - Cover different categories (don't pile up bullets in one area)
   - Reference Tier 1 priority briefings where relevant
Output ONLY the paragraph followed by the bullets. No headers, no labels, no closing remarks.`;

    const _t0 = Date.now(); const _prepMs = _t0 - _startedAt; // R55: client prep (lazy guard chunk + input build)
    const {summary, error:err, attempts, totalMs: serverMs, provider: winProvider, model: winModel, retired: _retired, finishReason: _finish} = await fetchAISummary({
      type:'article',
      title:`News Briefing — ${dateStr}`,
      content: prompt,
      mode:'briefing-gen',
    });
    let droppedSentences = [];
    if (summary) {
      const parsed = parseBriefing(summary.trim());
      // R17 (d): every number / proper noun in a sentence must come from an input title, else drop it.
      const inputTitles = [...tier1.map(a => a.title), ...Object.values(tier2).flat()];
      const gb = guardSentences(sentencesOf(parsed.body), inputTitles);
      const gl = guardSentences(parsed.bullets, inputTitles);
      droppedSentences = [...gb.dropped, ...gl.dropped];
      const b = gb.kept.join(' '); const bs = gl.kept;
      if (!b && !bs.length) { setError('AI summary did not match today\'s headlines — showing the 5 things only'); }
      else {
      const now = Date.now();
      setBody(b);
      setBullets(bs);
      setTs(now);
      // F4: persist today's briefing so a remount shows it without re-spending, and
      // "Refresh" vs "Generate" reflects whether today's briefing already exists.
      try { sv('briefingCache', { date: new Date().toDateString(), body: b, bullets: bs, ts: now }); } catch {}
      }
    } else {
      // R55: honest one-line state when every provider failed — never a spinner or a blank
      setError('AI summary unavailable — showing the five things.');
      if (DEBUG && err) { try { console.warn('[briefing] all providers failed:', String(err).slice(0, 300)); } catch {} }
    }
    const _requestMs = Date.now() - _t0;
    // R11: the report says WHY the AI briefing is unavailable — per-provider reason/status/model from
    // /api/summarize's cascade (no keys: the server never echoes them). 'no-key' everywhere = env var.
    // R40: the run is KEPT (memory + sessionStorage) — lazy module, so the initial chunk doesn't carry it
    const _lr = await import('./modules/briefing/last-run.js'); const _lastRun = _lr.saveLastRun(_lr.makeLastRun({ at: _startedAt, trigger: typeof trigger === 'string' ? trigger : 'manual', ok: !!summary, totalMs: Date.now() - _startedAt, timing: { prepMs: _prepMs, requestMs: _requestMs, serverMs: Number.isFinite(serverMs) ? serverMs : null }, retired: _retired || [], winner: summary ? { provider: winProvider, model: winModel, finishReason: _finish } : null, attempts: (summary && winProvider && !(attempts || []).some(a => a && a.model === winModel && (a.ok || Number(a.status) < 300))) ? [...(attempts || []), { provider: winProvider, model: winModel, status: 200, errorClass: 'ok', path: null }] : attempts || [] }));
    if (DEBUG && typeof window !== 'undefined') { try { window.__dbg = window.__dbg || {}; window.__dbg.briefingAi = { ok: !!summary, error: summary ? null : (err || 'empty-summary'), winner: summary ? { provider: winProvider || null, model: winModel || null } : null, totalMs: Date.now() - _t0, serverMs: serverMs ?? null, attempts: (attempts || []).map(a => ({ provider: a.provider, model: a.model, reason: a.reason, status: a.status || null, ms: a.ms ?? null })), droppedSentences, lastRun: _lastRun, status: 'done', trigger: typeof trigger === 'string' ? trigger : 'manual', startedAt: new Date(_startedAt).toISOString(), skipped: null }; /* R11b: totalMs = client wall clock; serverMs = the budgeted cascade */ } catch {} }
    } catch (e) { setError('AI summary unavailable — showing the five things.'); if (DEBUG) { try { console.warn('[briefing] generate failed', e); } catch {} } }
    finally { setLoading(false); }
  }, [arts, dateStr]);

  // AI1.7(a): auto-generate ONCE on the first open of the day when no briefing exists yet. Cost guard:
  // a per-day 'briefingAutoTried' flag ensures at most ONE auto request per day even if it fails, and
  // a cached briefing for today short-circuits it. Progress shows via `loading`; on failure the manual
  // button below remains the fallback. Manual Refresh is unchanged.
  useEffect(() => {
    try {
      const today = new Date().toDateString();
      const c = ld('briefingCache', null);
      // R21 (c): the page promises "regenerates when stale (90+ min) each time you open it" — keep it.
      // An auto attempt is rate-limited to one per 90 min (a failing provider can't re-spend on every
      // open); whenever no attempt starts, briefingAi.skipped says why.
      // R61: the guard chunk is the first thing Generate awaits (part of timing.prepMs) — warm it on idle.
      try { (window.requestIdleCallback || (f => setTimeout(f, 1500)))(() => { import('./modules/briefing/guard.js').catch(() => {}); }); } catch {}
      const plan = briefingAutoPlan({ cache: c, today, now: Date.now(), lastAutoAt: Number(ld('briefingAutoAt', 0)) || 0 });
      if (c && c.date === today) { setBody(c.body || ''); setBullets(c.bullets || []); setTs(c.ts || null); }
      if (plan.run) { sv('briefingAutoAt', Date.now()); generate('auto'); }
      else if (DEBUG && typeof window !== 'undefined') { try { (window.__dbg = window.__dbg || {}).briefingAi = { ok: null, status: 'skipped', skipped: { reason: plan.reason }, attempts: [], lastRun: null }; import('./modules/briefing/last-run.js').then(m => { try { window.__dbg.briefingAi.lastRun = m.getLastRun(); } catch {} }).catch(() => {}); /* R40: the previous run stays visible (lazy) */ } catch {} }
    } catch {}
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Freshness indicator: green <30min, amber older
  const tsLabel = useMemo(() => {
    if (!ts) return null;
    const age = (Date.now() - ts) / 60000;
    if (age < 1) return { text: 'Just now', stale: false };
    if (age < 60) return { text: `${Math.floor(age)}m ago`, stale: age >= 30 };
    return { text: `${Math.floor(age/60)}h ago`, stale: true };
  }, [ts]);

  return (
    <section className="briefing-inline">
      <div className="briefing-inline-head">
        <div className="briefing-inline-label-row">
          <span className="briefing-inline-label">The Briefing</span>
          <span className="briefing-inline-date">{dateStr}</span>
          {tsLabel && (
            <span className="briefing-inline-ts">
              <span className={`briefing-inline-ts-dot ${tsLabel.stale?'stale':''}`}/>
              Briefing generated {tsLabel.text === 'Just now' ? 'just now' : tsLabel.text}
            </span>
          )}
        </div>
        {/* F4: ONE button — Generate when no briefing exists for today, Refresh otherwise.
            Disabled while running (debounces double taps); one press = one generation. */}
        <button className="briefing-inline-refresh-btn" onClick={generate} disabled={loading}>
          {loading ? 'Generating…' : body ? <><RefreshCw size={12} aria-hidden="true"/> Refresh briefing</> : "Generate today's briefing"}
        </button>
      </div>
      <div className="briefing-inline-sources">
        <span className="briefing-src-pill">{briefingSourceList().join(' · ')}</span>
        <span className="briefing-src-pill">Top headlines per category</span>
      </div>
      {body
        ? <p className="briefing-inline-body" dangerouslySetInnerHTML={{__html: body.replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>')}}/>
        : quickDigest.length
          ? (
            // R11: the deterministic "5 things" ALWAYS renders when there is no AI paragraph — it needs
            // no AI. The label is honest: "generating" while the request runs, "unavailable" only after
            // it actually failed (it used to say "unavailable" at 8 s while still generating).
            <div className="briefing-quick">
              <div className="briefing-quick-head">5 things{loading ? (slowBrief ? ' — AI summary still generating…' : '') : error ? ' — AI summary unavailable' : ''}
                {error && !loading && <button className="sport-retry-inline" onClick={generate}>Retry</button>}</div>
              <ol className="briefing-quick-list briefing-five">
                {quickDigest.map((r, i) => (
                  <li key={i}><a href={r.item.link} target="_blank" rel="noopener noreferrer">{r.item.title}</a> <span className="briefing-quick-src">{r.item.source}</span></li>
                ))}
              </ol>
            </div>
          )
          : error
            ? <p className="briefing-inline-empty">Generation failed: {error}. Press “Generate today's briefing” to try again.</p>
            : loading
              ? <p className="briefing-inline-empty">Synthesizing today's headlines…</p>
              : <p className="briefing-inline-empty">No briefing yet today — press “Generate today's briefing”.</p>}
      {bullets.length > 0 && (
        <ul className="briefing-inline-bullets">
          {bullets.map((b, i) => (
            <li key={i} dangerouslySetInnerHTML={{__html: b.replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>')}}/>
          ))}
        </ul>
      )}
    </section>
  );
}

// BRIEFING TEASER — v24a — compact preview of the morning briefing for use
// on the General homepage. Shares the same 3-tier methodology as the full
// MorningBriefingInline (Tier 1 priority sources + Tier 2 deduped per-cat),
// but renders only:
//   • The synthesized paragraph (if available)
//   • Up to 3 bullets (vs 5-7 in full)
//   • "View full briefing →" CTA that opens the dedicated BriefingPage
// Generates its own copy independently from the full briefing — they auto-
// share state via the same fetchAISummary cache when the prompt matches.
// Time-aware: regenerates if >90min stale, like the full version.
function BriefingTeaser({arts, excludeCats, onOpenFull, compact}) {
  const effectiveExclude = excludeCats || BRIEFING_EXCLUDE_CATS;
  const [body, setBody]       = useState('');
  const [bullets, setBullets] = useState([]);
  const [ts, setTs]           = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState('');
  const dateStr = new Date().toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric'});

  // F4: the Home teaser NEVER generates — it reflects the SAME cached briefing the
  // Briefing page produces on its button press (no auto-generation, no double-spend).
  // It re-reads on focus so a briefing generated in the Briefing tab shows up here.
  useEffect(() => {
    const load = () => { try { const c = ld('briefingCache', null); if (c && c.date === new Date().toDateString()) { setBody(c.body || ''); setBullets(c.bullets || []); setTs(c.ts || null); } else { setBody(''); setBullets([]); setTs(null); } } catch {} };
    load();
    window.addEventListener('focus', load);
    return () => window.removeEventListener('focus', load);
  }, []);

  const tsLabel = useMemo(() => {
    if (!ts) return null;
    const age = (Date.now() - ts) / 60000;
    if (age < 1) return 'Just now';
    if (age < 60) return `${Math.floor(age)}m ago`;
    return `${Math.floor(age/60)}h ago`;
  }, [ts]);

  if (compact) {
    // L3: "Today's Briefing (only when one exists)" — the sidebar module renders ONLY
    // when there's a cached briefing (or one is actively loading). When none exists it
    // renders nothing, instead of a standing "No briefing yet" placeholder row.
    const hasContent = bullets.length > 0 || !!body;
    if (!hasContent && !loading && !error) return null;
    return (
      <div className="sidebar-section">
        <div className="sidebar-sec-head">
          <button className="sidebar-sec-collapse" style={{cursor:'default',userSelect:'none'}}>
            <span className="sidebar-sec-label">Today's Briefing</span>
          </button>
          <button className="sidebar-sec-action" onClick={onOpenFull}>View all →</button>
        </div>
        {loading && !body && <div style={{fontSize:'var(--fs-label)',color:'var(--text3)',fontStyle:'italic',padding:'4px 0'}}>Synthesizing headlines…</div>}
        {error && <div style={{fontSize:'var(--fs-label)',color:'var(--text3)',padding:'4px 0'}}>{error}</div>}
        {bullets.length > 0
          ? bullets.slice(0, 5).map((b, i) => (
              <div key={i} className="briefing-sb-row" onClick={onOpenFull}>
                <span className="briefing-sb-num">{i + 1}</span>
                <span className="briefing-sb-text" dangerouslySetInnerHTML={{__html: b.replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>').replace(/^[A-Za-z &]+:\s*/,'<em class="briefing-sb-cat">$&</em>')}}/>
              </div>
            ))
          : body && (
              <p className="briefing-sb-body" onClick={onOpenFull}
                dangerouslySetInnerHTML={{__html: body.replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>').slice(0,220)+'…'}}/>
            )
        }
      </div>
    );
  }

  return (
    <section className="briefing-teaser">
      <div className="briefing-teaser-head">
        <div className="briefing-teaser-label-row">
          <span className="briefing-teaser-label">Today's Briefing</span>
          <span className="briefing-teaser-date">{dateStr}</span>
          {tsLabel && <span className="briefing-teaser-ts">Updated {tsLabel}</span>}
        </div>
        <button className="briefing-teaser-cta" onClick={onOpenFull}>
          View full briefing →
        </button>
      </div>
      {body
        ? <p className="briefing-teaser-body" dangerouslySetInnerHTML={{__html: body.replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>')}}/>
        : error
          ? <p className="briefing-teaser-empty">{error}</p>
          : <p className="briefing-teaser-empty">{loading ? 'Synthesizing today\'s headlines…' : 'Loading briefing…'}</p>}
      {bullets.length > 0 && (
        <ul className="briefing-teaser-bullets">
          {bullets.map((b, i) => (
            <li key={i} dangerouslySetInnerHTML={{__html: b.replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>')}}/>
          ))}
        </ul>
      )}
      <div className="briefing-teaser-footer">
        <span className="briefing-teaser-sources">
          {briefingSourceList().join(' · ')}
        </span>
        <button className="briefing-teaser-cta-link" onClick={onOpenFull}>Full briefing →</button>
      </div>
    </section>
  );
}

// ─── SCOREBOARD ───────────────────────────────────────────────────────────────
function Scoreboard({compact=false, favTeams}) {
  // I1: scores come from the store, not props — this subscribes Scoreboard alone.
  const { scores, loading } = useScores();
  const [collapsed, setCollapsed] = useState(false);
  const [expanded, setExpanded] = useState(() => {
    const init={};
    LEAGUES.forEach(L=>{init[L.key]=['nfl','nba','mlb'].includes(L.key);});
    return init;
  });
  // 4b: respect the user's customized teams. Fall back to the hardcoded DEFAULT_TEAMS
  // (via favoriteIn) only when the reader has no custom teams at all.
  const hasCustom = Array.isArray(favTeams) && favTeams.length > 0;
  const favOf = (g, lk) => hasCustom ? favoriteInList(g, favTeams, lk) : favoriteIn(g);

  const renderGame = (g, isFav) => {
    const live=g.state==='in', final=g.state==='post';
    const h=parseInt(g.homeScore)||0, aw=parseInt(g.awayScore)||0;
    const homeWin=final&&h>aw, awayWin=final&&aw>h;
    return (
      <div key={g.id} className={`sb-game ${isFav?'fav':''} ${live?'live':''}`} onClick={()=>g.link&&window.open(g.link,'_blank')}>
        <div className="sb-game-row">
          <div className="sb-side">
            {g.awayLogo&&<img className="sb-logo" src={g.awayLogo} alt="" loading="lazy" onError={e=>e.target.style.display='none'}/>}
            <span className="sb-abbr">{g.awayAbbr||g.awayName}</span>
          </div>
          <span className={`sb-num ${awayWin?'winner':final?'loser':''}`}>{g.awayScore||'—'}</span>
        </div>
        <div className="sb-game-row">
          <div className="sb-side">
            {g.homeLogo&&<img className="sb-logo" src={g.homeLogo} alt="" loading="lazy" onError={e=>e.target.style.display='none'}/>}
            <span className="sb-abbr">{g.homeAbbr||g.homeName}</span>
          </div>
          <span className={`sb-num ${homeWin?'winner':final?'loser':''}`}>{g.homeScore||'—'}</span>
        </div>
        <div className={`sb-status ${live?'live':final?'final':'pre'}`}>
          {isFav&&<Star className="sb-fav-star" size={10} fill="currentColor" aria-hidden="true"/>}
          {live ? (liveClock(g) || fmtDate(g.date)) : (final ? 'Final' : (fmtDate(g.date) || g.status || ''))}
        </div>
      </div>
    );
  };

  if (loading&&(!scores||Object.keys(scores).length===0)) {
    return <div className="sb-box"><div className="sb-box-head"><span className="sb-box-title">Scoreboard</span></div><div className="sb-empty">Loading scores…</div></div>;
  }

  // v46: Only in-season leagues with active games (live / recent final / upcoming).
  const leaguesToShow = activeLeagues(scores);
  const totalLive = leaguesToShow.reduce((n,L)=>n+(scores[L.key]||[]).filter(g=>g.state==='in').length,0);

  if (leaguesToShow.length === 0) {
    return (
      <div className="sb-box">
        <div className="sb-box-head"><span className="sb-box-title">Scoreboard</span></div>
        <div className="sb-empty">No live or upcoming games right now.</div>
      </div>
    );
  }

  return (
    <div className="sb-box">
      <button className="sb-box-head sb-box-head-btn" onClick={()=>setCollapsed(c=>!c)}>
        <span className="sb-box-title">Scoreboard</span>
        <span className="sb-box-sub">
          <span className="sb-collapse-chev"><ChevronDown size={11} aria-hidden="true" style={{transform:collapsed?'rotate(-90deg)':'none',transition:"transform .15s"}}/></span>
        </span>
      </button>
      {!collapsed && leaguesToShow.map(L => {
        const games = (scores[L.key]||[]).filter(isGameActive);
        const isFavG = g => !!favOf(g, L.key);
        const sorted = [...games].sort((a,b)=>{
          const fa=isFavG(a)?0:1, fb=isFavG(b)?0:1;
          return fa!==fb ? fa-fb : 0;
        });
        const favCount = sorted.filter(isFavG).length;
        const liveCount = sorted.filter(g=>g.state==='in').length;
        const isOpen = expanded[L.key];
        const visible = compact
          ? sorted.filter(isFavG).concat(sorted.filter(g=>!isFavG(g)).slice(0,2)).slice(0,4)
          : sorted;
        return (
          <div key={L.key} className="sb-league">
            <button className="sb-league-head" onClick={()=>setExpanded(s=>({...s,[L.key]:!s[L.key]}))}>
              <span style={{color:L.accent,fontWeight:700}}>{L.emoji} {L.label}</span>
              <span className="sb-league-meta">
                <span>{sorted.length} {sorted.length===1?'game':'games'}</span>
                {favCount>0&&<span className="sb-league-fav">★ {favCount}</span>}
              </span>
              <span className="sb-chevron"><ChevronDown size={11} aria-hidden="true" style={{transform:isOpen?'none':'rotate(-90deg)',transition:"transform .15s"}}/></span>
            </button>
            {isOpen&&sorted.length>0&&(
              <div className="sb-games">
                {visible.map(g=>renderGame(g,isFavG(g)))}
                {compact&&sorted.length>visible.length&&<div className="sb-more">+{sorted.length-visible.length} more games</div>}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ─── PREDICTION MARKETS (Pass: item 4) ────────────────────────────────────────
// Compact market-SENTIMENT snapshots (Polymarket + key-gated Kalshi), NOT reported
// news: a labeled sidebar module, clearly separated from State of Play / the feed. The
// `keywords` (followed topics + trending) steer which contracts surface. Fail-soft:
// renders NOTHING when the API returns empty (no key, blocked egress, or no markets).
async function fetchPredictionMarkets(keywords) {
  try {
    const r = await fetch('/api/prediction-markets', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ keywords: keywords || [] }),
      signal: AbortSignal.timeout(12000),
    });
    if (!r.ok) return { markets: [] };
    return await r.json();
  } catch { return { markets: [] }; }
}

// F6: module-level cache + in-flight dedupe keyed by the keyword set. The sidebar can
// remount PredictionMarkets several times while the feed loads; without this, each remount
// would re-POST. The cache collapses concurrent/rapid remounts (same keywords) to ONE
// network call, while a different category's keywords still miss and fetch fresh.
let _pmCache = { key: null, markets: null, ts: 0 };
let _pmInflight = {};
const PM_TTL = 5 * 60 * 1000;
function loadPredictionMarkets(kwKey) {
  if (_pmCache.key === kwKey && Date.now() - _pmCache.ts < PM_TTL) return Promise.resolve(_pmCache.markets);
  if (!_pmInflight[kwKey]) {
    _pmInflight[kwKey] = fetchPredictionMarkets(kwKey.split('|')).then(r => {
      const m = (r && r.markets) || [];
      _pmCache = { key: kwKey, markets: m, ts: Date.now() };
      delete _pmInflight[kwKey];
      return m;
    }).catch(() => { delete _pmInflight[kwKey]; return []; });
  }
  return _pmInflight[kwKey];
}

function PredictionMarkets({ keywords }) {
  // F6: collapsed by default and persisted; the network request fires ONLY after the
  // reader expands it (fetch-on-expand), so an idle load makes ZERO prediction-market
  // requests. markets===null means "not loaded yet".
  const [open, setOpen] = useState(() => ld('pmOpen', false));
  const [markets, setMarkets] = useState(null);
  const [loading, setLoading] = useState(false);
  const kwKey = (keywords || []).slice(0, 20).join('|');
  useEffect(() => { sv('pmOpen', open); }, [open]);
  useEffect(() => {
    if (!open) return;   // no fetch until expanded
    if (!kwKey) return;  // wait for the feed to derive at least one keyword
    let alive = true;
    setLoading(true);
    loadPredictionMarkets(kwKey).then(m => {
      if (!alive) return;
      setMarkets(m || []);
      setLoading(false);
    });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, kwKey]);
  const probClass = p => p >= 60 ? 'pm-hi' : p <= 40 ? 'pm-lo' : 'pm-mid';
  // AR4.5: when there is no data, the module is ONE line (header + "· none now"), never a big empty
  // box — the chevron/body only appear once there are markets (or while loading).
  const empty = !loading && Array.isArray(markets) && markets.length === 0;
  // U2.6: render NOTHING when there is no data (or while the first load has no markets yet) — not a
  // "none now" header or a reserved box. The module appears only once there are markets.
  if (empty || (!markets || markets.length === 0)) return null;
  return (
    <div className="sidebar-section pm-section">
      <div className="sidebar-sec-head">
        <button className="sidebar-sec-collapse" onClick={() => setOpen(o => !o)} aria-expanded={open}>
          <span className="sidebar-sec-label">Prediction Markets</span>
          <span className="gs-collapse-chevron" style={{ fontSize: 'var(--fs-label)', color: 'var(--text4)' }}><ChevronDown size={11} aria-hidden="true" style={{transform:open?'none':'rotate(-90deg)',transition:"transform .15s"}}/></span>
        </button>
      </div>
      {open && !empty && (
        <>
          <div className="pm-tagline">market sentiment · not news</div>
          {/* N7b: a fixed-height skeleton while the (expanded) module loads, so the swap to the
              real list doesn't grow the module and shove the rail sections beneath it. */}
          {loading && <div className="pm-skel" aria-hidden="true">{[0,1,2,3].map(i => <div key={i} className="pm-skel-row"/>)}</div>}
          {/* AR4.5: the empty state is the collapsed one-line header above, not a box here. */}
          {!loading && markets && markets.length > 0 && (
            <div className="pm-list">
              {markets.slice(0, 6).map((m, i) => (
                <a key={i} className="pm-row" href={m.url} target="_blank" rel="noreferrer">
                  <span className={`pm-prob ${probClass(m.probability)}`}>{m.probability}%</span>
                  <span className="pm-body">
                    <span className="pm-q">{m.question}</span>
                    <span className="pm-src">{m.source}{m.matched ? '' : ' · trending'}</span>
                  </span>
                </a>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}


// ─── GITHUB SIGNAL (Batch B item 3c) ──────────────────────────────────────────
// Click-to-load "Trending on GitHub" street signal, AI & Tech only. Mirrors XPulse:
// nothing fetches until tapped; fail-soft (empty → renders nothing); governed as an
// INFERRED signal, never mixed with the verified/reported feed. Server does the fetch
// + caching (api/github-signal.js).
function GithubSignal() {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [repos, setRepos] = useState(null);
  const [done, setDone] = useState(false);
  const load = async (e) => {
    e && e.stopPropagation();
    if (done) { setOpen(o => !o); return; }
    setOpen(true); setLoading(true);
    try {
      const r = await fetch('/api/signals?kind=github', { signal: AbortSignal.timeout(9000) });
      if (r.ok) { const d = await r.json(); setRepos(Array.isArray(d?.repos) ? d.repos : []); }
      else setRepos([]);
    } catch { setRepos([]); }
    finally { setLoading(false); setDone(true); }
  };
  if (!open) return (
    <button className="ghs-trigger" onClick={load}>
      <span className="ghs-badge">◆ GitHub</span>
      <span className="ghs-trigger-label">See what’s trending on GitHub · alternative perspective</span>
    </button>
  );
  return (
    <div className="ghs" onClick={e => e.stopPropagation()}>
      <div className="ghs-head">
        <span className="ghs-badge">◆ GitHub</span>
        <span className="ghs-note">alternative perspective · inferred, unverified street signal</span>
        <button className="ghs-close" onClick={() => setOpen(false)} aria-label="Hide GitHub signal"><XIcon size={16} aria-hidden="true"/></button>
      </div>
      {loading && <div className="ghs-loading">Checking GitHub…</div>}
      {!loading && repos && repos.length > 0 && (
        <div className="ghs-list">
          {repos.map((r, i) => (
            <a key={i} className="ghs-item" href={r.url} target="_blank" rel="noreferrer" onClick={e => e.stopPropagation()}>
              <span className="ghs-name">{r.name}</span>
              {r.language && <span className="ghs-lang">{r.language}</span>}
              <span className="ghs-stars">★ {typeof r.stars === 'number' ? r.stars.toLocaleString() : r.stars}</span>
            </a>
          ))}
        </div>
      )}
      {!loading && repos && repos.length === 0 && <div className="ghs-empty">No trending repos right now.</div>}
    </div>
  );
}

// ─── GHOST SIDEBAR ────────────────────────────────────────────────────────────
function Sidebar({cat, arts, kw, health, activeKw, setActiveKw, activeSource, setActiveSource, onRead, showScoreboard, recommended, showBriefing, onOpenBriefing, briefingExcludeCats, onTopicOpen, trendingItems, isTopicFollowed, toggleTopic, onTrendingOpen,
  formatDate, followingModule, feeds, onToggleFeed, favTeams, onAsk, voicesNode, connItems: connItemsProp, railTop}) {
  const cc = CATS[cat]||CATS.general;
  const catKws = kw[cat]||[];
  const catArts = arts[cat]||[];
  const srcCounts = {};
  catArts.forEach(a=>{srcCounts[a.source]=(srcCounts[a.source]||0)+1;});
  const sources = [...new Set(catArts.map(a=>a.source))];
  // P6: honest source status — how many of the user's sources have actually returned (green),
  // and how many are still being fetched (no health reported yet). The rest responded stale or
  // failed. The "still loading" clause disappears once everything has resolved.
  const srcLive = sources.filter(n => health[n] === 'green').length;
  const srcLoading = sources.filter(n => !health[n]).length;
  // U2.6: the rail Sources header reads the REAL down count. The old "N/M live" read "0/25 live"
  // whenever health hadn't painted green yet (a loading artefact, not a real outage), contradicting
  // sourcesSummary. Now: show the module only when ≥1 source is actually down (red) or a source
  // filter is active, and label it "Sources · N unavailable" — never "0/25 live".
  const srcDown = sources.filter(n => health[n] === 'red').length;
  const srcStatusLabel = `Sources · ${srcDown} unavailable`;

  // L3: Sources collapsed by default AND remembered (persisted), like Trending / Following
  // / Prediction Markets. Still force-opens when a source filter is active.
  const [showSources, setShowSources] = useState(() => ld('sourcesOpen', false));
  const [showAllSrcs, setShowAllSrcs] = useState(false);
  useEffect(() => { sv('sourcesOpen', showSources); }, [showSources]);
  useEffect(() => { if (activeSource) setShowSources(true); }, [activeSource]);

  // Trending list respects active filters
  const sbItems = useMemo(() => {
    let items = catArts;
    if (activeKw) items = items.filter(a => (a.title+' '+(a.desc||'')).toLowerCase().includes(activeKw.toLowerCase()));
    if (activeSource) items = items.filter(a => a.source === activeSource);
    return items.slice(0, 8).map(a => ({...a, _cat: cat}));
  }, [catArts, cat, activeKw, activeSource]);

  // Today's Topics: merge user keywords + auto-derived trending topics with counts
  const topicItems = useMemo(() => {
    const autoTopics = getTrendingTopics(catArts, 14);
    // Case-insensitive dedup so "Houston" (keyword) and "houston" (auto-topic)
    // collapse to one tag; user-keyword casing wins (listed first).
    const seen = new Set();
    const allLabels = [];
    for (const t of [...catKws, ...autoTopics]) {
      const key = String(t).toLowerCase();
      if (!seen.has(key)) { seen.add(key); allLabels.push(t); }
    }
    return allLabels.map(t => ({
      label: t,
      count: catArts.filter(a => (a.title+' '+(a.desc||'')).toLowerCase().includes(t.toLowerCase())).length,
      isSaved: catKws.includes(t),
    })).filter(t => t.count > 0).sort((a,b) => b.count - a.count).slice(0, 16);
  }, [catArts, catKws]);

  // G6: cross-category connections over all loaded articles (AI-free). Home shows the top
  // 3 overall; a category page shows bridges that involve that category. Max 3.
  // L3: FeedPage computes these with the shared one-story-once used-keys set and passes
  // them in as `connItemsProp`; other callers (Finance, entity hub) fall back to computing
  // here (no feed-column dedup needed there).
  const connItems = useMemo(() => {
    if (connItemsProp) return connItemsProp;
    const flat = Object.entries(arts).flatMap(([c, list]) => (list || []).map(a => ({ ...a, cat: a.cat || c }))).filter(a => !isPromoItem(a)); // K3
    const all = findConnections(flat, { kw: DEFAULT_KW, max: 12, catLabel: c => (CATS[c]?.label) || c });
    const scoped = cat === 'general' ? all : all.filter(c => c.categories.includes(cat));
    return scoped.slice(0, 3);
  }, [connItemsProp, arts, cat]);

  const visibleSrcs = showAllSrcs ? sources : sources.slice(0, 10);

  return (
    <div className="sidebar">
      {(activeKw||activeSource) && (
        <div className="gs-filter">
          {activeKw && <><span className="gs-filter-label">{activeKw}</span><button className="gs-filter-x" onClick={()=>setActiveKw(null)}><XIcon size={13} aria-hidden="true"/></button></>}
          {activeSource && <><span className="gs-filter-label">{activeSource}</span><button className="gs-filter-x" onClick={()=>setActiveSource(null)}><XIcon size={13} aria-hidden="true"/></button></>}
        </div>
      )}

      {showScoreboard && <Scoreboard favTeams={favTeams}/>}

      {/* T1: on Home (desktop) Developing + Trending live at the TOP of the rail, out of the main
          column. Passed in as a node (only when ≥1101px) so narrow screens render them inline. */}
      {railTop}

      {/* The default "Trending in [cat]" list duplicated the main-column State of Play
          (same data), so it's removed. This section now renders ONLY when a keyword or
          source filter is active — a useful contextual list, not a duplicate. */}
      {(activeKw || activeSource) && (
      <div className="sidebar-section">
        <div className="sidebar-sec-head">
          <span className="sidebar-sec-label">
            {activeKw ? `${activeKw}` : `${activeSource}`}
          </span>
        </div>
        {sbItems.length === 0
          ? <div style={{padding:'10px 0',fontSize:'var(--fs-label)',color:'var(--text3)'}}>No stories yet</div>
          : sbItems.map((a, i) => (
              <div key={i} data-card-tier="compact" className="trend-row" onClick={()=>onRead(a)}>
                <div className="trend-num">{i+1}</div>
                <div className="trend-body">
                  <div className="trend-title">{a.title}</div>
                  <div className="trend-src">{a.source} · {fmtDate(a.pubDate)}</div>
                </div>
              </div>
            ))
        }
      </div>
      )}

      {/* 1) STATE OF PLAY — moved into the sidebar (Pass J item 2), consistent
            sidebar-module styling, Coverage-Gap rows in a stacked (non-inline) layout. */}
      {/* X3c (V6): the sidebar State-of-Play slot is removed — the rail is Developing → Trending →
          Connections, and the feed column places every story explicitly. */}

      {/* G6: Connections — cross-category bridges. Empty => nothing. */}
      {!activeKw && !activeSource && (
        <ConnectionsStrip connections={connItems} onRead={onRead} formatDate={formatDate||fmtDate} debug={DEBUG}/>
      )}

      {/* E3: Voices strip, below State of Play in the sidebar. */}
      {voicesNode}

      {/* TRENDING moved BELOW Across MyNewsHub (Pass L item 2) — see the block after
          Following. New sidebar order: State of Play → Today's Briefing → Across
          MyNewsHub → Following → Trending → Sources. */}

      {/* 3) TODAY'S BRIEFING — its own module (Pass J item 3): pulls from followed
            morning-email/newsletter sources, distinct from State of Play. BriefingTeaser
            already renders a consistent .sidebar-section with its own label. */}
      {showBriefing && (
        <BriefingTeaser arts={arts} excludeCats={briefingExcludeCats||[]} onOpenFull={onOpenBriefing} compact={true}/>
      )}

      {/* 4) ACROSS MYNEWSHUB — cross-category recirculation, moved into the sidebar
            (Pass J item 4), General only. Text-only compact rows for the narrow column. */}
      {/* W7: Across MyNewsHub reserves a min-height FLOOR only WHILE its source categories are
          still loading (`.sb-across-loading`), so the sections streaming in (0->N) do not shove the
          rail; once the data is KNOWN the floor is dropped and it sizes to content. If it resolves
          empty it renders NOTHING (never a bordered box whose only text is its header — that is what
          the extended empty-box detector now flags). During the brief loading-empty window the slot
          is held by a BORDERLESS reserve so the first section arriving does not shove the rail. */}
      {/* AV.2 J1c: the retired "Across MyNewsHub" sidebar block (W5 — always passed null) is removed. */}

      {/* 4b) FOLLOWING — relocated out of the General-page full-width banner into the
            sidebar directly below Across MyNewsHub (Pass K item 3). Reuses the existing
            follow-chip pills + "+ Add"; General only (injected as a prop by FeedPage). */}
      {followingModule && !activeKw && !activeSource && followingModule}

      {/* X5.5h: the legacy "Today's Topics" chip cloud (getTrendingTopics → topicItems, dashed star
          pills with per-topic counts) is RETIRED on every page. TrendingV2 (the ranked, lane-split
          rows in railTop + the Trending page) is now the one and only Trending surface. topicItems is
          still computed below to seed the Prediction-Markets keyword query. */}

      {/* PREDICTION MARKETS (Pass: item 4) — compact market-sentiment snapshots near
          Trending, steered by the same topic/trending keywords. Clearly labeled and
          separated from reported news; self-hides when the API returns nothing. */}
      {!activeKw && !activeSource && (
        <PredictionMarkets keywords={topicItems.map(t => t.label)}/>
      )}

      {/* AV.2 A3: the boxed SOURCE DIRECTORY (Energy / AI & Tech) is removed — sources are managed in
          Customize; the only rail source line is "Sources · N unavailable" when one is actually down. */}

      {/* 5) SOURCES — U2.6: shown only when ≥1 source is actually down, or a source filter is active;
            otherwise it renders nothing (no tall empty box, no "0/25 live"). Collapsed by default. */}
      {(srcDown > 0 || activeSource) && (
        <div className="sidebar-section">
          <div className="sidebar-sec-head">
            <button className="sidebar-sec-collapse" onClick={()=>setShowSources(s=>!s)}>
              <span className="sidebar-sec-label">
                {activeSource ? `Source: ${activeSource}` : srcStatusLabel}
              </span>
              <span className="gs-collapse-chevron" style={{fontSize:'var(--fs-label)',color:'var(--text4)'}}><ChevronDown size={11} aria-hidden="true" style={{transform:showSources?'none':'rotate(-90deg)',transition:"transform .15s"}}/></span>
            </button>
            {activeSource && showSources && <button className="sidebar-sec-action" onClick={()=>setActiveSource(null)}>Clear</button>}
          </div>
          {showSources && (
            <>
              <div className="src-pills">
                {visibleSrcs.map((name,i)=>{
                  const h=health[name];
                  const dotCls=h==='green'?'h-green':h==='yellow'?'h-yellow':h==='red'?'h-red':'h-gray';
                  return (
                    <button key={i}
                      className={`src-pill${activeSource===name?' active':''}`}
                      onClick={()=>setActiveSource(activeSource===name?null:name)}>
                      <span className={`src-pill-dot ${dotCls}`}/>
                      {name}
                      <span className="src-pill-count">{srcCounts[name]||0}</span>
                    </button>
                  );
                })}
              </div>
              {sources.length > 10 && (
                <button className="src-show-more" onClick={()=>setShowAllSrcs(s=>!s)}>
                  {showAllSrcs ? 'Show less ▴' : `+${sources.length-10} more ▾`}
                </button>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

// ─── SOCIAL FOLLOWS ───────────────────────────────────────────────────────────
function SocialFollows({cat, social}) {
  const catSocial = social[cat];
  if (!catSocial) return null;
  const platforms = Object.keys(catSocial).filter(p=>catSocial[p]&&catSocial[p].length>0);
  if (!platforms.length) return null;
  return (
    <div className="social-block">
      <div className="social-block-head">
        <span className="social-block-title">Social Follows</span>
        <span className="social-block-sub">Tap to open</span>
      </div>
      <div className="social-platforms">
        {platforms.map(p=>{
          const meta=SOCIAL_META[p];
          const handles=catSocial[p];
          return (
            <div key={p} className="social-plat">
              <div className="social-plat-head">
                <div className="social-plat-icon" style={{background:meta.color}}>{meta.icon}</div>
                <span className="social-plat-label">{meta.label}</span>
                <span className="social-plat-count">{handles.length}</span>
              </div>
              <div className="social-handles">
                {/* W1: no inline brand colour on the handle text — the brand colour is
                    kept on the ICON badge only (.social-plat-icon). The handle pill uses
                    --text2 on --surface with the chip border, readable in dark + light. */}
                {handles.map((h,i)=>(
                  <a key={i} className="social-handle" href={socialUrl(p,h)} target="_blank" rel="noreferrer">{h}</a>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── SOURCE FOOTER ────────────────────────────────────────────────────────────
function SourceFooter({cat, feeds, arts}) {
  let sources = [];
  if (!cat) {
    const seen=new Set();
    Object.values(feeds).flat().forEach(f=>{if(f.on&&!seen.has(f.name)&&SOURCE_URLS[f.name]){seen.add(f.name);sources.push(f);}});
    const counts={}; Object.values(arts).flat().forEach(a=>{counts[a.source]=(counts[a.source]||0)+1;});
    sources.sort((a,b)=>(counts[b.name]||0)-(counts[a.name]||0)); sources=sources.slice(0,20);
  } else {
    const counts={}; (arts[cat]||[]).forEach(a=>{counts[a.source]=(counts[a.source]||0)+1;});
    sources=(feeds[cat]||[]).filter(f=>f.on&&SOURCE_URLS[f.name]).sort((a,b)=>(counts[b.name]||0)-(counts[a.name]||0));
  }
  if (!sources.length) return null;
  return (
    <div className="src-footer">
      <div className="src-footer-label">Sources</div>
      <div className="src-footer-links">
        {sources.map((f,i)=>(
          <span key={f.name} style={{display:'inline-flex',alignItems:'center'}}>
            <a className="src-footer-link" href={SOURCE_URLS[f.name]} target="_blank" rel="noreferrer">{f.name}</a>
            {i<sources.length-1&&<span className="src-footer-sep">·</span>}
          </span>
        ))}
      </div>
    </div>
  );
}

// ─── CUSTOMIZE PANEL ──────────────────────────────────────────────────────────
// I2: CAT_LABELS and PLAT_LABELS moved into src/modules/customize (their only consumer).

  // I2: CustomizePanel extracted to src/modules/customize (lazy). Rendered below via
  // <Suspense>; it was already props-driven, so only 4 data consts are now passed in.

// ─── MOBILE COMPONENTS (v16) ──────────────────────────────────────────────────

// Bottom-sheet drawer for overflow nav destinations + actions. Triggered by
// the "More" button in the bottom tab bar. Groups secondary destinations
// (Finance, Bloom, Comedy, Podcasts, Social) and actions (refresh, theme,
// customize) so the bottom tab bar can stay focused on the 3 primary
// destinations a mobile user actually uses for quick check-ins.
function MenuSheet({ tab, onTabChange, onClose, onCustomize, onRefresh, dark, setDark, search, onSearch, trendingTopics, savedCount = 0 }) {
  // M2: Sources and Saved left the bottom bar; they stay reachable here (<=2 taps).
  const items = [
    { key:'briefing',   emoji:'', label:'The Briefing' },
    { key:'podcasts',   emoji:'', label:'Podcasts' },
    { key:'sources',    emoji:'', label:'Sources' },
    { key:'saved',      emoji:'', label:savedCount>0?`Saved (${savedCount})`:'Saved' },
  ];
  return (
    <div className="menu-sheet-overlay" onClick={onClose}>
      <div className="menu-sheet" onClick={e=>e.stopPropagation()}>
        <div className="menu-sheet-grab"/>
        <div className="ms-search-wrap">
          <input
            className="ms-search-input"
            placeholder="Search news…"
            value={search}
            onChange={e=>{ onSearch(e.target.value); if(e.target.value) onClose(); }}
            onKeyDown={e=>{ if(e.key==='Enter'&&search) onClose(); }}
            autoFocus={false}
          />
        </div>
        {trendingTopics && trendingTopics.length > 0 && (
          <div className="ms-trending">
            {trendingTopics.slice(0,6).map((t,i)=>(
              <button type="button" key={i} className="ms-trending-chip" onClick={()=>{ onSearch(t); onClose(); }}>{t}</button>
            ))}
          </div>
        )}
        <div className="menu-sheet-head">More sections</div>
        {/* T3: entry into the full single-column State of Play view (no new bottom-bar tab). */}
        <button className={`menu-sheet-item ${tab==='stateofplay'?'active':''}`}
          onClick={() => { onTabChange('stateofplay'); onClose(); }}>
          <span className="menu-sheet-item-emoji">◆</span>
          <span className="menu-sheet-item-label">State of Play</span>
          <span className="menu-sheet-item-chevron">›</span>
        </button>
        {items.map(it => (
          <button key={it.key}
            className={`menu-sheet-item ${tab===it.key?'active':''}`}
            onPointerDown={() => prefetchPage(it.key)}
            onClick={() => { markInteraction('more.pick'); onTabChange(it.key); onClose(); }}>
            <span className="menu-sheet-item-emoji">{it.emoji}</span>
            <span className="menu-sheet-item-label">{it.label}</span>
            <span className="menu-sheet-item-chevron">›</span>
          </button>
        ))}
        <div className="menu-sheet-divider"/>
        <div className="menu-sheet-head">Actions</div>
        <button className="menu-sheet-item" onClick={() => { onRefresh(); onClose(); }}>
          <span className="menu-sheet-item-emoji">↺</span>
          <span className="menu-sheet-item-label">Refresh all feeds</span>
        </button>
        <button className="menu-sheet-item" onClick={() => setDark(d=>!d)}>
          <span className="menu-sheet-item-emoji">{dark
            ? <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4"/></svg>
            : <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>}</span>
          <span className="menu-sheet-item-label">{dark?'Light mode':'Dark mode'}</span>
        </button>
        <button className="menu-sheet-item" onClick={() => { onCustomize(); onClose(); }}>
          <span className="menu-sheet-item-emoji"><IconGear/></span>
          <span className="menu-sheet-item-label">Customize</span>
          <span className="menu-sheet-item-chevron">›</span>
        </button>
      </div>
    </div>
  );
}

// M2: fixed bottom tab bar, 5 thumb-reachable slots:
//   Home | Sports | Briefing | Search | More
// lucide line icons (one icon set), labels >=11px, each tab >=48px tall, a single accent
// active state, safe-area inset preserved. Feed/Saved/Sources left the bar — Saved and
// Sources stay reachable in More (same behavior). Tapping Home while already on Home
// scrolls to top; Sports goes to the Sports page; Search opens the existing search UI.
function BottomTabBar({ tab, onTabChange, onMenuOpen, onSearchOpen, onHomeReTap }) {
  const Tab = ({ active, onClick, Icon, label }) => (
    <button className={`bottom-tab ${active ? 'active' : ''}`} onClick={onClick}
      aria-label={label} aria-current={active ? 'page' : undefined}>
      <Icon className="bottom-tab-icon" size={22} strokeWidth={2} aria-hidden="true"/>
      <span className="bottom-tab-label">{label}</span>
    </button>
  );
  return (
    <nav className="bottom-tabs" aria-label="Primary">
      <div className="bottom-tabs-inner">
        <Tab active={tab === 'general'} Icon={HomeIcon} label="Home"
          onClick={() => { if (tab === 'general') onHomeReTap(); else onTabChange('general'); }}/>
        <Tab active={tab === 'sports'} Icon={Trophy} label="Sports" onClick={() => onTabChange('sports')}/>
        <Tab active={tab === 'briefing'} Icon={FileText} label="Briefing" onClick={() => onTabChange('briefing')}/>
        <Tab active={false} Icon={SearchIcon} label="Search" onClick={onSearchOpen}/>
        <Tab active={false} Icon={MenuIcon} label="More" onClick={onMenuOpen}/>
      </div>
    </nav>
  );
}

// Circular pull-to-refresh spinner. Rotates proportionally to pull distance
// (0 to threshold = 0° to 360°), then snaps to continuous spin when the
// actual refresh is in flight. `top` follows the finger so it feels attached.
function PtrIndicator({ distance, threshold, refreshing }) {
  const visible = distance > 10 || refreshing;
  const progress = Math.min(distance / threshold, 1);
  const top = refreshing ? 18 : Math.max(distance - 36, -20);
  return (
    <div className={`ptr-indicator ${!visible?'hidden':''} ${refreshing?'refreshing':''}`}
         style={{ top:`${top}px`, transform:`translateX(-50%) rotate(${progress * 360}deg)` }}>
      <span className={refreshing?'ptr-spin':''}><RefreshCw size={14} aria-hidden="true"/></span>
    </div>
  );
}

// RIGHT NOW strip — unified "what's happening this minute" row sitting
// above the hero on Today. Merges three live signals:
//   1. Urgent news headlines (from breakingItems / urgent words)
//   2. Favorite-team live games (ESPN scores, state === 'in')
//   3. Big watchlist moves (>=2% up or down)
// One glanceable row. Caps total items at 6 so it doesn't become a ticker.

// FollowingStrip removed in v21 per user — low signal, consumed above-fold space.

// TRENDING inline carousel — moved from sidebar to above-the-fold on Today.
// Uses the existing diverseTrending() function so no category dominates.
// Scrollable on both desktop and mobile. Each card shows rank + category
// badge + title + source. Tap → read article.


// SPORTS SCORE STRIP — v23 — Yahoo Sports' signature dark-navy horizontal
// score tile strip. Sits at the top of SportsPage. Each tile shows a game
// (live → recent → upcoming priority). Favorites starred + pinned first.
// Click any tile → opens ESPN game page.
function SportsScoreStrip({ sportTab = 'all', teams }) {
  // I3: the strip subscribes to the scores store ITSELF and does the per-tab filtering,
  // so a live-score tick re-renders ONLY this strip — not the whole SportsPage (feed,
  // rails, State of Play). It also hosts the 120s live poll (the single live-scores
  // interval, moved here from SportsPage — no new setInterval).
  const { scores: allScores } = useScores();
  const scores = useMemo(
    () => sportTab === 'all' ? allScores : { [sportTab]: allScores[sportTab] || [] },
    [allScores, sportTab]);
  const hasLiveGame = anyLiveGame(allScores);
  useEffect(() => {
    if (!hasLiveGame) return;
    let stopped = false;
    const tick = () => { if (typeof document !== 'undefined' && document.hidden) return; dbgPoll('live-scores'); loadScoresStore(); };
    const iv = setInterval(tick, 120000);
    const onVis = () => { if (!document.hidden && !stopped) loadScoresStore(); };
    document.addEventListener('visibilitychange', onVis);
    return () => { stopped = true; clearInterval(iv); document.removeEventListener('visibilitychange', onVis); };
  }, [hasLiveGame]);
  const tiles = useMemo(() => {
    // Keep each game's league key so the shared tile can show a consistent badge.
    const all = Object.entries(scores || {})
      .flatMap(([key, gs]) => (gs || []).map(g => ({ ...g, _league: key })))
      .filter(isGameActive);
    if (!all.length) return [];
    const isFav  = g => !!favoriteInList(g, teams);
    // Chronological: live first, upcoming by start time, finals by recency; favs float up within each group
    return [...all].sort((a, b) => {
      const favDiff = (isFav(b)?1:0) - (isFav(a)?1:0);
      if (favDiff !== 0) return favDiff;
      const stateOrd = g => g.state === 'in' ? 0 : g.state === 'pre' ? 1 : g.state === 'post' ? 2 : 3;
      const soDiff = stateOrd(a) - stateOrd(b);
      if (soDiff !== 0) return soDiff;
      const ta = a.date ? new Date(a.date).getTime() : 0;
      const tb = b.date ? new Date(b.date).getTime() : 0;
      return stateOrd(a) === 2 ? tb - ta : ta - tb; // finals newest first; live/upcoming earliest first
    }).slice(0, 14)
      .map(g => ({ ...g, _fav: isFav(g), _leagueLabel: SCORE_LEAGUE_LABEL[g._league] || (g._league || '').toUpperCase() }));
  }, [scores, teams]);

  if (tiles.length === 0) return (
    <div className="sports-score-strip empty" data-no-swipe>
      <span className="sports-score-strip-empty">No games today across selected leagues</span>
    </div>
  );

  return (
    <div className="sports-score-strip" data-no-swipe>
      <div className="score-strip-scroll sports-score-strip-inner" data-no-swipe>
        {tiles.map(g => <ScoreTile key={g.id} g={g}/>)}
      </div>
    </div>
  );
}

// HERO BAND — v19 — Yahoo News / NBC News two-column top band.
// Desktop: hero left (~60%) with gradient overlay + serif title sitting
// on the photo, vertical stack of 5 secondary headlines on right (~40%).
// Mobile: single-column, headlines below hero.
// Purpose: put 5 headlines on screen WITH the hero so user gets density
// + snapshot the moment the page opens.


// I2: G5 skeleton shown as the Suspense fallback while the lazy Podcasts chunk loads —
// the same pod-card shimmer the page shows for an empty feed, so there is no visual pop.
// J-bundle: Suspense fallback while the lazy Sports chunk loads — score-strip +
// league-pill + card shimmer, so the page does not pop in.
function SportsSkeleton() {
  return (
    <div className="page sports-page">
      <div className="sports-score-strip" aria-busy="true" data-no-swipe>
        <div className="pod-skel-line" style={{ width: '100%', height: '64px' }}/>
      </div>
      <div className="sport-tabs" data-no-swipe style={{ margin: '14px 0' }}>
        {Array.from({ length: 6 }).map((_, i) => <div key={i} className="pod-skel-line" style={{ width: '64px', height: '30px', borderRadius: '16px', flexShrink: 0 }}/>)}
      </div>
      <div className="page-grid"><div className="feed-col">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="ba-item" style={{ display: 'flex', gap: '12px', marginBottom: '16px' }}>
            <div className="pod-skel-line" style={{ width: '120px', height: '80px', flexShrink: 0 }}/>
            <div style={{ flex: 1 }}>
              <div className="pod-skel-line" style={{ width: '92%', height: '14px', marginBottom: '6px' }}/>
              <div className="pod-skel-line" style={{ width: '60%', height: '11px' }}/>
            </div>
          </div>
        ))}
      </div></div>
    </div>
  );
}

function PodPageSkeleton() {
  return (
    <div className="page"><div className="pod-page"><div className="pod-col">
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} data-card-tier="row" className="pod-card" aria-busy="true">
          <div className="pod-card-top">
            <div className="pod-skel-line" style={{ width: '22px', height: '15px', flexShrink: 0 }}/>
            <div className="pod-body">
              <div className="pod-skel-line" style={{ width: '34%', height: '10px', marginBottom: '6px' }}/>
              <div className="pod-skel-line" style={{ width: '92%', height: '14px', marginBottom: '5px' }}/>
              <div className="pod-skel-line" style={{ width: '70%', height: '14px', marginBottom: '8px' }}/>
              <div className="pod-skel-line" style={{ width: '100%', height: '11px', marginBottom: '4px' }}/>
              <div className="pod-skel-line" style={{ width: '85%', height: '11px' }}/>
            </div>
          </div>
        </div>
      ))}
    </div></div></div>
  );
}

// I2: G5 skeleton shown while the lazy Sources chunk loads — the sources hero + a few
// placeholder rows, so the directory does not pop in.
function SourcesSkeleton() {
  return (
    <div className="page">
      <div className="sources-hero">
        <div><div className="pod-skel-line" style={{ width: '160px', height: '22px', marginBottom: '8px' }}/>
          <div className="pod-skel-line" style={{ width: '220px', height: '12px' }}/></div>
      </div>
      <div className="sources-cat-grid">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="sources-cat" aria-busy="true">
            <div className="pod-skel-line" style={{ width: '40%', height: '14px', margin: '0 0 10px' }}/>
            {Array.from({ length: 4 }).map((_, j) => <div key={j} className="pod-skel-line" style={{ width: '85%', height: '11px', margin: '0 0 8px' }}/>)}
          </div>
        ))}
      </div>
    </div>
  );
}

// I2: G5 skeleton shown while the lazy Briefing chunk loads.
function BriefingSkeleton() {
  return (
    <div className="page"><div className="today-flow" style={{ maxWidth: '780px' }}>
      <div className="pod-skel-line" style={{ width: '220px', height: '28px', margin: '0 0 10px' }}/>
      <div className="pod-skel-line" style={{ width: '100%', height: '12px', margin: '0 0 6px' }}/>
      <div className="pod-skel-line" style={{ width: '80%', height: '12px', margin: '0 0 24px' }}/>
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="ba-item" aria-busy="true" style={{ display: 'flex', gap: '12px', marginBottom: '16px' }}>
          <div className="pod-skel-line" style={{ width: '120px', height: '80px', flexShrink: 0 }}/>
          <div style={{ flex: 1 }}>
            <div className="pod-skel-line" style={{ width: '92%', height: '14px', marginBottom: '6px' }}/>
            <div className="pod-skel-line" style={{ width: '60%', height: '11px' }}/>
          </div>
        </div>
      ))}
    </div></div>
  );
}

// V3.2: skeleton shell for the lazy Trending / Radar chunks — shown as the Suspense fallback so a
// pick paints structure in ≤150ms (two labelled lane headers + rows) instead of a blank, then the
// real content swaps in when the chunk resolves. Reserves height so the swap causes no layout shift.
function TrendRadarSkeleton() {
  return (
    <div className="page"><div className="today-flow trsk" aria-busy="true">
      <div className="pod-skel-line trsk-head"/>
      {Array.from({ length: 2 }).map((_, lane) => (
        <div key={lane} className="trsk-lane">
          <div className="pod-skel-line trsk-lane-h"/>
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="trsk-row">
              <div className="pod-skel-line trsk-rank"/>
              <div className="trsk-body">
                <div className="pod-skel-line trsk-title"/>
                <div className="pod-skel-line trsk-meta"/>
              </div>
            </div>
          ))}
        </div>
      ))}
    </div></div>
  );
}

// D6: per-page manual refresh control. A small "↻ Updated Nm ago" BUTTON in the
// page header (never floating). Tapping calls onRefresh for that page only and the
// stamp updates. Renders whenever onRefresh is given — even before the first stamp
// (shows "Refresh") — so every page carries the control. Green dot ≤10m, amber after.
function LastUpdated({ timestamp, onRefresh, what = null }) {
  if (!timestamp && !onRefresh) return null;
  const ageMin = timestamp ? (Date.now() - timestamp) / 60000 : null;
  const stale = ageMin != null && ageMin > 10;
  let label = 'Refresh';
  if (ageMin != null) {
    if (ageMin < 1) label = 'Updated just now';
    else if (ageMin < 60) label = `Updated ${Math.floor(ageMin)}m ago`;
    else label = `Updated ${Math.floor(ageMin/60)}h ago`;
    if (what) label = `${what} ${label.charAt(0).toLowerCase()}${label.slice(1)}`; // R21 (c): say WHAT it times
  }
  return (
    <button type="button" className="last-updated" onClick={onRefresh} disabled={!onRefresh}
      title="Refresh this page" aria-label={`Refresh this page — ${label}`}>
      <RefreshCw size={12} strokeWidth={2.4} className="last-updated-icon"/>
      {/* U5.4: the green/amber dot is dropped — "Updated just now" needs no status dot. */}
      <span className="last-updated-label">{label}</span>
    </button>
  );
}

// ─── PRIORITY-OVERFLOW NAV (D1) ───────────────────────────────────────────────
// Desktop/iPad (>640px) primary nav. Every primary tab that fits at the current
// width renders inline; the ones that don't collapse into a "More ▾" menu
// (last-first, i.e. Podcasts overflows before Briefing, etc.). Sources and Saved
// ALWAYS live in More. Fit is MEASURED with ResizeObserver against a hidden,
// never-collapsed copy of the full row (so we always use natural widths), not CSS
// overflow — guaranteeing every destination is reachable in ≤2 interactions at
// any width. Keyboard: More opens/closes on Enter/click and Esc; items are buttons.
const NAV_PRIMARY = ['general','business','bloom','tech','sports','health','popculture','briefing','podcasts'];
// AM: Trending (AL2) and Radar (C2) are destinations with no primary-nav chip, so they ALWAYS live
// in the desktop/iPad More menu (like Sources/Saved) — otherwise they were unreachable there.
const NAV_ALWAYS_MORE = ['sources','saved','trending','radar','voices'];
const NAV_MORE_RESERVE = 104; // AN1: px kept free for the "More (N) ▾" button (was 172 — too wide,
// it was forcing primary tabs into More even at 1440; the button is ~96px, so 104 covers it + a gap)

function PriorityNav({ tab, onPick, labels, classes }) {
  const wrapRef = useRef(null);
  const measureRef = useRef(null);
  const menuRef = useRef(null);
  const moreBtnRef = useRef(null);
  const [visibleCount, setVisibleCount] = useState(NAV_PRIMARY.length);
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPos, setMenuPos] = useState(null); // AQ1: fixed-position for the body-portaled menu

  const lbl = t => labels[t] || (t.charAt(0).toUpperCase() + t.slice(1));
  const isActive = t => tab === t || (t === 'business' && tab === 'finance');

  useLayoutEffect(() => {
    const wrap = wrapRef.current, measure = measureRef.current;
    if (!wrap || !measure) return;
    let lastW = -1;
    const compute = (force) => {
      const avail = wrap.clientWidth;
      // AL3: the fit depends only on WIDTH — skip recompute when width is unchanged (the
      // ResizeObserver also fires on height/sub-pixel changes), so we don't thrash setState.
      if (!force && avail === lastW) return;
      lastW = avail;
      const btns = Array.from(measure.children);
      let used = 0, fit = 0;
      for (let i = 0; i < btns.length; i++) {
        used += btns[i].offsetWidth;
        // Always reserve room for More — Sources/Saved live there unconditionally.
        if (used + NAV_MORE_RESERVE <= avail) fit = i + 1; else break;
      }
      setVisibleCount(fit);
    };
    compute(true);
    const ro = new ResizeObserver(() => compute(false));
    ro.observe(wrap);
    return () => ro.disconnect();
  }, [labels]);

  useEffect(() => {
    if (!menuOpen) return;
    // AQ1: pointerdown CAPTURE closes on an outside press (before the page can act); the toggle and
    // the menu itself are ignored. Covers mouse, trackpad and touch in one path.
    const onDown = e => {
      if (menuRef.current && menuRef.current.contains(e.target)) return;
      if (moreBtnRef.current && moreBtnRef.current.contains(e.target)) return;
      setMenuOpen(false); recordMoreTrace({ type: 'outside-close', openBefore: true, openAfter: false });
    };
    const onKey = e => {
      if (e.key === 'Escape') { setMenuOpen(false); moreBtnRef.current && moreBtnRef.current.focus(); recordMoreTrace({ type: 'esc', openBefore: true, openAfter: false }); return; }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        const items = menuRef.current ? [...menuRef.current.querySelectorAll('.nav-more-item')] : [];
        if (!items.length) return;
        e.preventDefault();
        const cur = items.indexOf(document.activeElement);
        const next = e.key === 'ArrowDown' ? (cur + 1) % items.length : (cur <= 0 ? items.length - 1 : cur - 1);
        items[next] && items[next].focus();
      }
    };
    const reposition = () => { const b = moreBtnRef.current; if (!b) return; const r = b.getBoundingClientRect(); setMenuPos({ top: Math.round(r.bottom + 2), right: Math.round(Math.max(8, window.innerWidth - r.right)) }); };
    document.addEventListener('pointerdown', onDown, true);
    document.addEventListener('keydown', onKey);
    window.addEventListener('scroll', reposition, true);
    window.addEventListener('resize', reposition);
    // AQ1 debug: snapshot the menu geometry/visibility once painted — proves whether it is on screen.
    const raf = requestAnimationFrame(() => {
      const m = menuRef.current; if (!m) return;
      try {
        const r = m.getBoundingClientRect(); const cs = getComputedStyle(m);
        const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        const at = document.elementFromPoint(cx, cy);
        recordMoreTrace({ type: 'open-geom', rect: { top: Math.round(r.top), bottom: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) }, visibility: cs.visibility, opacity: cs.opacity, zIndex: cs.zIndex, atCenter: at ? (at.className || at.tagName).toString().slice(0, 30) : null, centerInsideMenu: at ? m.contains(at) : false, inViewport: r.top >= 0 && r.bottom <= window.innerHeight + 1 && r.left >= 0 && r.right <= window.innerWidth + 1 });
      } catch {}
    });
    return () => { document.removeEventListener('pointerdown', onDown, true); document.removeEventListener('keydown', onKey); window.removeEventListener('scroll', reposition, true); window.removeEventListener('resize', reposition); cancelAnimationFrame(raf); };
  }, [menuOpen]);

  const visible = NAV_PRIMARY.slice(0, visibleCount);
  const moreItems = [...NAV_PRIMARY.slice(visibleCount), ...NAV_ALWAYS_MORE];
  const activeInMore = moreItems.some(isActive);

  return (
    <div className="nav-tabs" ref={wrapRef}>
      {/* Hidden full-width measuring row — natural widths, never collapsed. */}
      <div className="nav-measure" ref={measureRef} aria-hidden="true">
        {NAV_PRIMARY.map(t => <button key={t} className={`nav-tab ${classes[t]||''}`} tabIndex={-1}>{lbl(t)}</button>)}
      </div>
      {visible.map(t => (
        <button key={t} className={`nav-tab ${classes[t]||''} ${isActive(t)?'active':''}`} onClick={()=>onPick(t)}
          onMouseEnter={()=>prefetchPage(t)} onFocus={()=>prefetchPage(t)}>
          {lbl(t)}
        </button>
      ))}
      <div className="nav-more">
        <button ref={moreBtnRef} className={`nav-tab nav-more-btn ${activeInMore?'active':''}`}
          aria-haspopup="menu" aria-expanded={menuOpen} aria-controls="nav-more-menu"
          onPointerEnter={()=>moreItems.forEach(prefetchPage)} onFocus={()=>moreItems.forEach(prefetchPage)}
          onPointerDown={pauseEnrichForMenu}
          onClick={()=>{ pauseEnrichForMenu(); markInteraction('more.open'); setMenuOpen(o=>{
            const next = !o;
            if (next) { const b = moreBtnRef.current; if (b) { const r = b.getBoundingClientRect(); setMenuPos({ top: Math.round(r.bottom + 2), right: Math.round(Math.max(8, window.innerWidth - r.right)) }); }
              // V3.2: on OPEN, idle-prefetch the destination chunks (Trending/Radar included). Hover already
              // warms them on desktop; this covers touch, where there is no pointer-enter before the pick.
              try { const ric = window.requestIdleCallback || (fn => setTimeout(fn, 1)); ric(() => moreItems.forEach(prefetchPage)); } catch { moreItems.forEach(prefetchPage); } }
            recordMoreTrace({ type: 'click', openBefore: o, openAfter: next, items: moreItems.length });
            return next;
          }); }}>
          More <ChevronDown size={13} aria-hidden="true" style={{verticalAlign:'-2px'}}/>
        </button>
        {/* AQ1: the menu shell is ALWAYS mounted (no lazy/Suspense gate) and PORTALED to <body> so it
            escapes .nav-tabs overflow:hidden (the clip that made it invisible on iPad). Fixed position
            from the button rect, z-index above the header; [hidden] when closed. */}
        {typeof document !== 'undefined' && createPortal(
          <div id="nav-more-menu" className="nav-more-menu" role="menu" ref={menuRef} hidden={!menuOpen}
            style={menuOpen && menuPos ? { position: 'fixed', top: menuPos.top + 'px', right: menuPos.right + 'px' } : undefined}>
            {moreItems.map(t => (
              <button key={t} role="menuitem" tabIndex={menuOpen ? 0 : -1} className={`nav-more-item ${isActive(t)?'active':''}`}
                onPointerEnter={()=>prefetchPage(t)} onFocus={()=>prefetchPage(t)} onPointerDown={()=>prefetchPage(t)} onTouchStart={()=>prefetchPage(t)}
                onClick={()=>{ markInteraction('more.pick'); recordMoreTrace({ type: 'pick', item: t, openBefore: true, openAfter: false }); navigateWithChunkRetry(t, onPick); setMenuOpen(false); }}>
                {lbl(t)}
              </button>
            ))}
          </div>, document.body)}
      </div>
    </div>
  );
}

// ─── EMPTY STATE (G5) ─────────────────────────────────────────────────────────
// ONE shared honest empty/error state: a single line + (optionally) one action.
// No emoji, no illustration, no jokes — just what happened and what to do next.
// AI5.10: ONE empty-state style everywhere — a simple single-stroke line illustration (currentColor,
// one 1.6px weight, no fill, no image file/new dependency) over the message. Calm voice: callers
// pass "Nothing new in the last 2 hours", not "No results".
function EmptyGlyph() {
  return (
    <svg className="empty-glyph" width="48" height="48" viewBox="0 0 48 48" fill="none" stroke="currentColor"
      strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="9" y="13" width="30" height="22" rx="3"/>
      <path d="M9 19h30"/>
      <path d="M16 26h10"/>
      <path d="M16 30h7"/>
    </svg>
  );
}
function EmptyState({ message, actionLabel, onAction, glyph = true }) {
  return (
    <div className="empty-state" role="status">
      {glyph && <EmptyGlyph/>}
      <p className="empty-msg">{message}</p>
      {actionLabel && onAction && (
        <button className="refresh-btn" onClick={onAction}>{actionLabel}</button>
      )}
    </div>
  );
}

// ─── WORDMARK (G7e) ───────────────────────────────────────────────────────────
// Original SVG lockup: a rounded-ink tile with an accent "N" monogram (news flow) +
// the two-tone "MyNewsHub" set in Inter. Ink + accent come from tokens via currentColor
// and CSS vars, so it flips cleanly in dark mode. The app icon (G3) reuses the monogram.
function Wordmark({ height = 24 }) {
  return (
    <svg className="wordmark" viewBox="0 0 156 26" height={height} role="img" aria-label="MyNewsHub" style={{ display: 'block' }}>
      <rect x="0" y="2" width="22" height="22" rx="4" fill="var(--text)"/>
      <path d="M6 19V7l10 12V7" fill="none" stroke="var(--accent)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"/>
      <text x="30" y="19.5" fontFamily="Inter, -apple-system, sans-serif" fontSize="18" fontWeight="800" letterSpacing="-0.4">
        <tspan fill="var(--text)">My</tspan><tspan fill="var(--accent)">News</tspan><tspan fill="var(--text)">Hub</tspan>
      </text>
    </svg>
  );
}

// ─── TOP BAR ──────────────────────────────────────────────────────────────────
// Renders BOTH desktop (whisper + nav) AND mobile (compact header + chip bar)
// in DOM. CSS media queries decide which is visible. `hidden` prop drives
// the auto-hide-on-scroll-down behavior (mobile only — drives translate).
// AL3: stable (module-scope) tab label/class maps — see note at their use in TopBar.
const TAB_LABELS_M = {general:'News',business:'Business & Markets',bloom:'Energy',finance:'Markets',tech:'AI & Tech',health:'Health',popculture:'Pop Culture',podcasts:'Podcasts',sources:'Sources',saved:'Saved',briefing:'Briefing',trending:'Trending',radar:'Radar',voices:'Voices'};
const TAB_CLASS_M  = {general:'t-general',sports:'t-sports',business:'t-business',finance:'t-finance',bloom:'t-bloom',tech:'t-tech',popculture:'t-popculture',podcasts:'t-podcasts'};
function TopBar({tab, setTab, search, setSearch, dark, setDark, onAskChat, chatOpen,
                 onCustomize, onRefresh, breakingItems, onTickerClick,
                 isMobile, onOpenFullSearch, mobileSearchOpen, onMobileSearchToggle, weatherCities, hiddenIndices,
                 onAnalyze, searchHistory, trendingTopics, onAccount, signedIn,
                 favTeams, onGoToSports}) {
  dbgRender('TopBar'); // J2: confirm scroll re-renders ONLY TopBar, not App/pages
  const [searchFocused, setSearchFocused] = useState(false);
  // J2: the smart-sticky header (shrink >60px; hide on scroll-down on mobile, show on up)
  // used to live in APP state, so every scroll re-rendered App and REMOUNTED the page.
  // The state + the single rAF-throttled passive scroll listener now live HERE, so a
  // scroll re-renders only TopBar — App and the pages are untouched (no remount). The
  // React-batched class application is byte-for-byte the original behavior (same
  // thresholds, same CLS), unlike a raw ref toggle which fed back into scroll-anchoring.
  const [shrunk, setShrunk] = useState(false);
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    let raf = 0, lastY = 0, settleUntil = 0;
    // When the header shrinks/hides on mobile it collapses in height; the browser's scroll
    // anchoring then bumps scrollY to keep the view steady, which re-crosses the 60/80px
    // thresholds and re-toggles the header — a feedback loop that made the header flicker
    // ~7x per down-scroll (the phone twitch). We LATCH each change for 250ms so the single
    // anchoring bump can't re-fire it. Thresholds + behavior are otherwise unchanged.
    const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
    const apply = () => {
      raf = 0;
      const y = window.scrollY;
      if (now() < settleUntil) { lastY = y; return; } // ignore the anchoring rebound
      let changed = false;
      setShrunk(prev => { const v = y > 60; if (v !== prev) changed = true; return v; });
      if (isMobile) {
        const delta = y - lastY;
        if (Math.abs(delta) > 6) {
          if (delta > 0 && y > 80) setHidden(prev => { if (!prev) changed = true; return true; });
          else if (delta < 0) setHidden(prev => { if (prev) changed = true; return false; });
          lastY = y;
        }
      } else setHidden(prev => { if (prev) changed = true; return false; }); // desktop never hides
      if (changed) settleUntil = now() + 250;
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(apply); };
    apply();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => { window.removeEventListener('scroll', onScroll); if (raf) cancelAnimationFrame(raf); };
  }, [isMobile]);
  const [quotes, setQuotes] = useState({});
  // F7: mobile market ticker is collapsible and DEFAULT-COLLAPSED (reclaims the ~34px
  // strip at the top of a phone screen). Persisted; desktop always shows the ticker.
  const [tickerOpen, setTickerOpen] = useState(() => ld('tickerOpen', false));
  useEffect(() => { sv('tickerOpen', tickerOpen); }, [tickerOpen]);
  // AL1: fetch weather ONCE here for EVERY tab (no skip); the header chip, the Home band and
  // the ticker line all read this one dataset. Tap the chip → shared WeatherSheet.
  const weatherData = useWeatherData(weatherCities);
  const [wxSheet, setWxSheet] = useState(false);
  const wxRef = useRef(null); wxRef.current = weatherData;
  useEffect(() => registerSpeakable('module:weather', 'Weather', 'module', () => ({ wx: wxRef.current })), []); // R62
  // D1: desktop search collapses to an icon (reclaims width for the nav); mobile
  // "More" chip opens a sheet holding Briefing/Podcasts/Sources/Saved.
  const [searchOpenDesktop, setSearchOpenDesktop] = useState(false);
  const [moreSheetOpen, setMoreSheetOpen] = useState(false);
  const MORE_SHEET_TABS = ['briefing','trending','radar','voices','podcasts','sources','saved']; // AI3 Radar + AL2 Trending in More
  useEffect(() => {
    if (!moreSheetOpen) return;
    const onKey = e => { if (e.key === 'Escape') setMoreSheetOpen(false); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [moreSheetOpen]);
  // Weather moved off the global strip → Home-only "Right Now" card (RightNowWeather).

  useEffect(()=>{
    // v25: also fetch indices (S&P, DOW, Nasdaq) for the pill bar.
    // D6: fetch once on load (no 300s polling). D6: batch all symbols into ONE
    // setState per refresh instead of one per symbol (avoids N re-renders of the
    // whole app on every ticker tick).
    const allSyms = [...TICKERS.map(t=>t.sym), ...INDICES.map(i=>i.sym)];
    let live = true;
    // ADD-5.3: one batched /api/quote?syms= call (was one request per symbol).
    fetchQuotes(allSyms)
      .then(map => {
        if (!live) return;
        const next = {};
        for (const sym of allSyms) if (map[sym]) next[sym] = map[sym];
        if (Object.keys(next).length) setQuotes(prev => ({ ...prev, ...next }));
      });
    return () => { live = false; };
  },[]);
  // U4c3: publish the latest quotes to the shared cache (post-render, safe) so the importance
  // context + the market-move banner can read them without re-plumbing props through FeedPage.
  useEffect(() => { setMarketQuotes(quotes); }, [quotes]);


  // D1: desktop nav is now priority-overflow (PriorityNav). Primary order lives in
  // NAV_PRIMARY; Sources/Saved always live in the More menu (NAV_ALWAYS_MORE).
  // A6: one name for the home category — "News" (not "General") in the desktop nav, matching
  // the chips and page titles (CATS.general.label is already "News"). Internal key stays `general`.
  // AL3: TAB_LABELS/TAB_CLASS hoisted to module scope (stable identity) so PriorityNav's
  // width-measuring layout effect — keyed on `labels` — no longer re-runs every TopBar render.
  const TAB_LABELS = TAB_LABELS_M, TAB_CLASS = TAB_CLASS_M;

  // v24a Mobile chip bar per user: General · Business · Markets · Energy · Sports · Pop Culture
  // Briefing lives in the More menu; surfaced via teaser on General page.
  const MOBILE_CHIPS = [
    { key:'general',    label:'News',       color:CATS.general.color },
    { key:'business',   label:'Business',   color:CATS.business.color },
    { key:'bloom',      label:'Energy',     color:CATS.bloom.color },
    { key:'tech',       label:'AI & Tech',  color:CATS.tech.color },
    { key:'sports',     label:'Sports',     color:CATS.sports.color },
    { key:'health',     label:'Health',     color:CATS.health.color },
    { key:'popculture', label:'Pop Culture',color:CATS.popculture.color },
  ];

  // Keep the active chip scrolled into view when tab changes (swipe or tap)
  const chipBarRef = useRef(null);
  useEffect(() => {
    if (!chipBarRef.current) return;
    const active = chipBarRef.current.querySelector('.chip.active');
    if (active && active.scrollIntoView) {
      active.scrollIntoView({ behavior:'smooth', inline:'center', block:'nearest' });
    }
  }, [tab]);

  // O6: show WHOLE market-ticker items only. Any item whose right edge is clipped by the
  // container (the weather divider on iPad) is hidden, so nothing reads as cut mid-glyph
  // ("BLOOM $201.06 −("). Re-fits on container resize AND when quote text changes width
  // (ResizeObserver + MutationObserver — no timers). The fade mask stays as the "more" cue.
  const tickerRef = useRef(null);
  const [tkMore, setTkMore] = useState(0); // ADD-7.10: how many market tickers are clipped off the right edge
  useEffect(() => {
    const el = tickerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const clip = el.closest('.ss-ticker') || el;  // the overflow:hidden box (the visible edge)
    const fit = () => {
      // reveal all (so positions are the full flow), then hide the FIRST item the right edge cuts
      // and every item after it — showing only the whole items that fit.
      const items = [...el.querySelectorAll('.ss-tk')];
      items.forEach(it => it.classList.remove('ss-tk-clipped'));
      // X2: reserve the width of the "+N" overflow chip (it sits just past the ticker's right edge)
      // so the last WHOLE item ends before it — never half-hidden behind "+1". The chip lives in the
      // sibling .ss-right; measure it when present, else reserve a stable default so the fit doesn't
      // oscillate as the chip appears/disappears.
      const moreEl = clip.parentElement && clip.parentElement.querySelector('.ss-tk-more');
      // AV.2 A5 (D8): reserve the chip's width ONLY when it actually sits inside the clip box — it lives
      // in the sibling .ss-right, past the edge, so the old unconditional reserve left a dead gap (93px
      // at 820) before "+N" while a whole item could have shown.
      const clipR = clip.getBoundingClientRect().right;
      const moreR = moreEl ? moreEl.getBoundingClientRect() : null;
      const reserve = moreR ? (moreR.left < clipR - 1 ? Math.ceil(moreR.width) + 8 : 0) : 0;
      const right = clip.getBoundingClientRect().right - 6 - reserve;
      let hide = false, clipped = 0;
      for (const it of items) {
        if (hide) { it.classList.add('ss-tk-clipped'); clipped++; continue; }
        if (it.getBoundingClientRect().right > right) { it.classList.add('ss-tk-clipped'); hide = true; clipped++; }
      }
      // ADD-7.10: the strip CLIPS overflow (it doesn't scroll), so without a cue the user can't tell
      // more markets exist. Surface the hidden count as a "+N" edge cue.
      setTkMore(clipped);
    };
    fit();
    const ro = new ResizeObserver(fit); ro.observe(el); ro.observe(clip);  // weather loading narrows `clip`
    let mo; try { mo = new MutationObserver(fit); mo.observe(el, { subtree: true, characterData: true, childList: true }); } catch { /* noop */ }
    const t = setTimeout(fit, 700);  // one late pass after quotes + weather settle (not a poll)
    return () => { ro.disconnect(); mo && mo.disconnect(); clearTimeout(t); };
  }, []);

  // S2: publish the live heights of the header bands + the sticky block as CSS variables, so every
  // sticky offset / reserve reads the REAL measured height instead of a hard-coded constant that
  // drifts when touch rules change a band's height (the source of the phone-Sports "strip tucks
  // under the chip bar" defect, S5c). ResizeObserver only — no timers, no polling.
  useEffect(() => {
    if (typeof ResizeObserver === 'undefined') return;
    const root = document.documentElement;
    const set = () => {
      const h = sel => { const el = document.querySelector(sel); return el ? Math.round(el.getBoundingClientRect().height) : 0; };
      root.style.setProperty('--band-scores-h', h('.header-scroll .topbar-scores') + 'px'); // A5: the strip is in the page now → 0
      root.style.setProperty('--band-markets-h', h('.status-strip') + 'px');
      root.style.setProperty('--sticky-h', h('.topbar-wrap') + 'px');
    };
    set();
    const ro = new ResizeObserver(set);
    ['.topbar-scores', '.status-strip', '.topbar-wrap'].forEach(s => { const el = document.querySelector(s); if (el) ro.observe(el); });
    const t = setTimeout(set, 700);
    return () => { ro.disconnect(); clearTimeout(t); };
  }, [tab]);

  return (
    <>
    {/* L1: SCORES -> Markets/weather live in a NON-sticky block that scrolls away; only
        the nav below stays pinned. Scores are General-only; markets show on every page.
        The mobile ticker-collapse class rides here now (the strip moved out of the nav). */}
    <div className={`header-scroll ${tickerOpen?'':'ticker-collapsed'}`}>
      {/* AV.2 A5 (D8): the Home scores strip left the header — ONE chrome order on every page:
          ticker → sticky nav → (Home + Sports only) scores strip as the FIRST row of the page, in the
          same place the Sports page puts its strip. */}
      {/* Unified status strip — collapses the old weather + ticker + breaking bars
          into one slim row: live/breaking signal LEFT, market ticker CENTER,
          compact weather chip RIGHT. Red is a signal here, never a texture. */}
      <div className="status-strip">
        <div className="status-strip-inner">
          {/* D2: the "● Breaking" status-strip flag is removed entirely — Breaking now
              lives ONLY as tagged rows inside State of Play. The strip is markets-only. */}
          <span className="ss-flag ss-flag-markets">Markets</span>
          <div className="ss-ticker">
            <div className="ss-ticker-inner" data-no-swipe ref={tickerRef}>
              {INDICES.filter(idx=>!(hiddenIndices||[]).includes(idx.sym)).map(idx=>{
                const q=quotes[idx.sym];
                return (
                  <button key={idx.sym} className="ss-tk" title={q&&!Number.isFinite(q.pct)?'Market closed — last close':undefined} onClick={()=>q&&window.open(`https://finance.yahoo.com/quote/${encodeURIComponent(idx.sym)}`,'_blank')}>
                    <span className="ss-tk-sym">{idx.short}</span>
                    <span className="ss-tk-val tnum">{q?fmtQuotePrice(idx.sym,q.price):'—'}</span>
                    <TkChg q={q} sym={idx.sym}/>
                  </button>
                );
              })}
              {TICKERS.map(t=>{
                const q=quotes[t.sym];
                return (
                  <button key={t.sym} className="ss-tk" title={`${t.label}${q&&!Number.isFinite(q.pct)?' — market closed, last close':''}`} onClick={()=>onTickerClick&&onTickerClick(t)}>
                    <span className="ss-tk-sym">{t.short||t.sym}</span>
                    <span className="ss-tk-val tnum">{q?`$${fmtQuotePrice(t.sym,q.price)}`:'—'}</span>
                    <TkChg q={q} sym={t.sym}/>
                  </button>
                );
              })}
            </div>
          </div>
          {/* ADD-7.10: overflow cue — the ticker CLIPS whole items past the right edge (the mask fade
              alone just trails off into empty space), so show how many markets are hidden. Tapping it
              opens the full markets view. Sibling of .ss-ticker so the ticker's mask doesn't fade it. */}
          <div className="ss-right">
            {tkMore > 0 && (
              <button className="ss-tk-more" title={`${tkMore} more market${tkMore>1?'s':''}`} aria-label={`Show ${tkMore} more markets`}
                onClick={()=>onTickerClick&&onTickerClick(null)}>+{tkMore}</button>
            )}
            {/* AN1: weather sits at the RIGHT of the Markets band on desktop/iPad (≥768), freeing the
                nav row for the category tabs. Hidden <768 (phone keeps its own compact chip). */}
            <WeatherBand data={weatherData} onOpen={()=>setWxSheet(true)}/>
          </div>
        </div>
      </div>
    </div>

    {/* L1: STICKY block — only the nav (and, on mobile, the pinned chips). */}
    <div className={`topbar-wrap ${hidden?'hidden':''} ${shrunk?'shrunk':''}`}>

      {/* ━━━ DESKTOP: nav bar ━━━ */}
      <div className="nav-bar">
        <div className="nav-bar-inner">
          <div className="logo-wrap">
            <Wordmark height={24}/>
            <div className="logo-tag">Your daily briefing</div>
          </div>
          <PriorityNav tab={tab} onPick={t=>{setTab(t);setSearch('');}} labels={TAB_LABELS} classes={TAB_CLASS}/>
          <div className="nav-right">
            {/* AN1: weather moved OUT of the nav row to the Markets band (WeatherBand above) so the
                category tabs have room. The nav row is now logo · tabs · More · search · actions. */}
            <div className={`search-wrap ${searchOpenDesktop?'open':''}`}>
              {!searchOpenDesktop && (
                <button className="nav-icon-btn" title="Search" aria-label="Open search"
                  onClick={()=>{ if(onOpenFullSearch){ onOpenFullSearch(); } else { setSearchOpenDesktop(true); setSearchFocused(true); } }}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                </button>
              )}
              {searchOpenDesktop && (
              <input className="search-input" placeholder="Search…" value={search} autoFocus
                onChange={e=>setSearch(e.target.value.toLowerCase())}
                onFocus={()=>setSearchFocused(true)}
                onBlur={()=>setTimeout(()=>{ setSearchFocused(false); if(!search) setSearchOpenDesktop(false); },160)}/>
              )}
              {searchOpenDesktop && searchFocused && !search && ((searchHistory||[]).length>0||(trendingTopics||[]).length>0) && (
                <div className="search-dropdown">
                  {(searchHistory||[]).length>0 && (
                    <>
                      <div className="sd-section-label">Recent</div>
                      {searchHistory.slice(0,4).map((s,i)=>(
                        <button key={i} className="sd-item" onMouseDown={()=>setSearch(s)}>
                          {s}
                        </button>
                      ))}
                    </>
                  )}
                  {(trendingTopics||[]).length>0 && (
                    <>
                      <div className="sd-section-label">Trending</div>
                      {trendingTopics.slice(0,4).map((t,i)=>(
                        <button key={i} className="sd-item" onMouseDown={()=>setSearch(t)}>
                          {t}
                        </button>
                      ))}
                    </>
                  )}
                  {(searchHistory||[]).length>0 && (
                    <button className="sd-clear" onMouseDown={()=>{/* clear handled by parent */ setSearch('');}}>Clear recent</button>
                  )}
                </div>
              )}
            </div>
            <button className="nav-btn-brief" onClick={onAnalyze} title="Paste & Analyze" aria-label="Paste & Analyze">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{flexShrink:0}}><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect x="8" y="2" width="8" height="4" rx="1"/><line x1="9" y1="12" x2="15" y2="12"/><line x1="9" y1="16" x2="13" y2="16"/></svg>
              <span className="nav-btn-label">Analyze</span>
            </button>
            {/* X6: Ask NewsHub — the chat launcher is a quiet header icon now (never a floating
                button that can cover text). aria-expanded reflects the drawer state. */}
            <button className="nav-icon-btn" onClick={onAskChat} title="Ask NewsHub" aria-label="Ask NewsHub" aria-expanded={!!chatOpen}>
              <svg width={ICON.header} height={ICON.header} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
            </button>
            <button className="nav-icon-btn" onClick={onRefresh} title="Refresh">
              <RefreshCw size={ICON.header} strokeWidth={2}/>
            </button>
            {/* AV.2 A5 (D8): the theme toggle moved into the Account menu (User icon) — frees a nav slot. */}
            <button className="nav-icon-btn" onClick={onAccount} title={signedIn?'Account — synced':'Sign in to sync'} style={signedIn?{color:'var(--green)'}:undefined}>
              <User size={ICON.header}/>
            </button>
            <button className="nav-btn-blue" onClick={onCustomize} title="Customize" aria-label="Customize">
              <Settings size={18} strokeWidth={2} style={{flexShrink:0}}/>
              <span className="nav-btn-label">Customize</span>
            </button>
          </div>
        </div>
      </div>

      {/* ━━━ MOBILE: compact header + chip bar ━━━ */}
      <div className="mobile-top">
        <div className="mobile-header">
          <div>
            <Wordmark height={22}/>
            <div className="mobile-logo-sub">Daily briefing</div>
          </div>
          <div className="mobile-actions">
            {/* ADD-8 (4d): compact Houston weather chip beside the mobile header (temp only). */}
            {/* AL1: phone weather — both cities as two compact pills, taps to the WeatherSheet. */}
            <WeatherChip data={weatherData} mobile onOpen={()=>setWxSheet(true)}/>
            {/* F7: toggles the default-collapsed market ticker (mobile only). */}
            <button className={`mobile-icon-btn mobile-ticker-toggle${tickerOpen?' on':''}`} onClick={()=>setTickerOpen(o=>!o)}
              title={tickerOpen?'Hide markets':'Show markets'} aria-label={tickerOpen?'Hide market ticker':'Show market ticker'} aria-pressed={tickerOpen}>
              <TrendingUp size={20} strokeWidth={2}/>
            </button>
            <button className="mobile-icon-btn" onClick={onAnalyze} title="Analyze" aria-label="Paste & Analyze">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect x="8" y="2" width="8" height="4" rx="1"/><line x1="9" y1="12" x2="15" y2="12"/><line x1="9" y1="16" x2="13" y2="16"/></svg>
            </button>
            {/* X6: Ask NewsHub launcher as a quiet header icon (replaces the floating button). */}
            <button className="mobile-icon-btn" onClick={onAskChat} title="Ask NewsHub" aria-label="Ask NewsHub" aria-expanded={!!chatOpen}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
            </button>
            {/* M2: the header search icon is removed on mobile — Search now lives in the
                bottom tab bar (which opens this same .mobile-search input), so the two
                would otherwise duplicate. */}
            {/* AV.2 A5 (D8): on the narrowest phones Refresh is in the More menu, so the header never clips. */}
            <button className="mobile-icon-btn mobile-refresh-btn" onClick={onRefresh} title="Refresh" aria-label="Refresh">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/></svg>
            </button>
          </div>
        </div>

        {/* v25: mobile-strip removed — pill-bar above the nav adapts to mobile
            via responsive CSS. Single horizontal scroll source for weather +
            tickers + indices on all viewports. */}

        {mobileSearchOpen && (
          <div className="mobile-search open">
            <input
              className="mobile-search-input"
              placeholder="Search articles…"
              value={search}
              onChange={e=>setSearch(e.target.value.toLowerCase())}
              autoFocus
            />
          </div>
        )}
        <div className="chip-bar-wrap">
        <div className="chip-bar" data-no-swipe ref={chipBarRef}>
          {MOBILE_CHIPS.map(c => {
            const isActive = tab === c.key;
            return (
              <button key={c.key}
                className={`chip ${isActive?'active':''}`}
                /* F5: the active chip uses the single accent, not each category's color
                   (decorative rainbow removed). Styling lives in the .chip.active token rule. */
                onClick={()=>{ setTab(c.key); }}>
                {c.label}
              </button>
            );
          })}
          {/* D1: More chip → sheet with Briefing/Podcasts/Sources/Saved. */}
          <button className={`chip chip-more ${MORE_SHEET_TABS.includes(tab)?'active':''}`}
            aria-haspopup="menu" aria-expanded={moreSheetOpen}
            onPointerDown={()=>MORE_SHEET_TABS.forEach(prefetchPage)}
            onClick={()=>{ markInteraction('more.open'); setMoreSheetOpen(true); }}>
            More <ChevronDown size={13} aria-hidden="true" style={{verticalAlign:'-2px'}}/>
          </button>
        </div>
        </div>
        {moreSheetOpen && (
          <div className="more-sheet-overlay" onClick={()=>setMoreSheetOpen(false)}>
            <div className="more-sheet" role="menu" onClick={e=>e.stopPropagation()}>
              <div className="more-sheet-head">
                <span>More</span>
                <button className="more-sheet-close" aria-label="Close" onClick={()=>setMoreSheetOpen(false)}><XIcon size={16} aria-hidden="true"/></button>
              </div>
              {MORE_SHEET_TABS.map(t=>(
                <button key={t} role="menuitem"
                  className={`more-sheet-item ${tab===t?'active':''}`}
                  onPointerDown={()=>prefetchPage(t)}
                  onClick={()=>{ markInteraction('more.pick'); setTab(t); setMoreSheetOpen(false); }}>
                  {TAB_LABELS[t]||(t.charAt(0).toUpperCase()+t.slice(1))}
                </button>
              ))}
              {/* X6: Ask NewsHub also reachable from the More sheet. */}
              <button role="menuitem" className="more-sheet-item" onClick={()=>{ setMoreSheetOpen(false); if(onAskChat) onAskChat(); }}>
                Ask NewsHub
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
    {/* L1: scores + markets/weather now live in the non-sticky header-scroll block ABOVE
        the nav (see top of this component); the old home-subbands block is retired. */}
    {/* AL1: ONE weather detail surface, lazy — opened by either header chip. */}
    {wxSheet && <Suspense fallback={null}><WeatherSheet data={weatherData} onClose={()=>setWxSheet(false)}/></Suspense>}
    </>
  );
}

// ─── RIGHT NOW (Home-only local context card) ─────────────────────────────────
// Weather moved off the global status strip (Part B) to a compact Home card:
// one-line local conditions, tap to expand a 3-day forecast.
// H1: weather fetch lifted into a hook so the Home weather can render in TWO places
// (the >=1100px ticker line AND the <1100px stacked band) from ONE fetch — no duplication.
// AL1: fetch once after first paint via the shared 15-min cache. `skip` is only used by
// RightNowWeather when a parent already passed shared data (no duplicate fetch); the header
// hook never skips, so weather now loads on EVERY tab.
function useWeatherData(cities, skip = false) {
  const use = (cities && cities.length ? cities : DEFAULT_WEATHER_CITIES).slice(0, 2);
  const [list, setList] = useState([]);
  useEffect(() => {
    if (skip) return;
    let live = true;
    fetchAllWeather(use).then(r => { if (live) setList(r); });
    return () => { live = false; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(use.map(c => c.slug)), skip]);
  return list;
}

// AL1: the always-visible header chip. BOTH cities, responsive via CSS (full name+desc ≥1100,
// abbr+temp below). Phone shows two compact pills on one line. Tap → shared WeatherSheet.
function WeatherChip({ data, onOpen, mobile }) {
  if (!data || !data.length) return null;
  const severe = data.some(wxSevere);
  const label = data.map(w => `${w.name} ${w.temp} degrees ${w.desc}`).join(', ');
  return (
    <button className={`nav-wx-chip${mobile ? ' mobile-wx-chip' : ''}${severe ? ' wx-severe' : ''}`}
      onClick={onOpen} title="Weather" aria-label={`Weather: ${label}. Open details`}>
      {data.map((w, i) => (
        <span key={i} className="wx-city">
          {i > 0 && <span className="wx-sep" aria-hidden="true">·</span>}
          <span className="wx-nm">{w.name}</span>
          <span className="wx-ab">{w.abbr}</span>
          <span className="nav-wx-temp tnum">{w.temp}°</span>
          <span className="nav-wx-desc">{w.desc}</span>
        </span>
      ))}
    </button>
  );
}

// AN1: weather lives at the RIGHT end of the Markets band on desktop/iPad (≥768) — out of the nav
// row, where it was eating the width PriorityNav needed for the category tabs. Compact cells on the
// ticker baseline: city (small-caps --text3) · temp (tnum bold --text) · a condition GLYPH only
// (full word in the title + the sheet) · a 6px amber dot when severe. No capsule, border on
// hover/focus only. Tap opens the shared lazy WeatherSheet. Full city name ≥1440, abbr below.
function WeatherBand({ data, onOpen }) {
  if (!data || !data.length) return null;
  const severe = data.some(wxSevere);
  const label = data.map(w => `${w.name} ${w.temp} degrees ${w.desc}`).join(', ');
  return (
    <button className={`ss-wx${severe ? ' ss-wx-severe' : ''}`} onClick={onOpen}
      title={data.map(w => `${w.name} ${w.temp}° ${w.desc}`).join(' · ')}
      aria-label={`Weather: ${label}. Open details`}>
      {severe && <span className="ss-wx-dot" aria-hidden="true"/>}
      {data.map((w, i) => (
        <span key={i} className="ss-wx-city">
          {i > 0 && <span className="ss-wx-sep" aria-hidden="true"/>}
          <span className="ss-wx-nm">{w.name}</span>
          <span className="ss-wx-ab">{w.abbr}</span>
          <span className="ss-wx-temp tnum">{w.temp}°</span>
          <span className="ss-wx-gl" aria-hidden="true">{conditionGlyph(w.code)}</span>
        </span>
      ))}
    </button>
  );
}

// AL1: RightNowWeather (the old Home band card) retired — the header WeatherChip + lazy
// WeatherSheet are the single weather surface, on every tab, both cities.

// ─── HOUSTON (Home-only local news row) ───────────────────────────────────────
// Filters the already-loaded feed to local Houston sources.
const HOUSTON_SOURCES = ['KHOU Houston', 'Chron.com', 'Click2Houston', 'Houston Public Media', 'Houston Chronicle',
  // ADD-8: hyperlocal publishers for CB's neighbourhoods.
  'The Buzz Magazines', 'Community Impact'];
// AF4.1: a Houston/Harris-County LOCAL story stays in the Houston Local strip unless the Houston
// gate opens — it is covered by >=2 distinct outlets, OR its headline names a major event. ONE
// CB-editable list (whole-word / phrase matched, so "flood" doesn't fire on "floodlight").
const HOUSTON_MAJOR_EVENT = ['hurricane','tropical storm','tropical','flood','flooding','flash flood',
  'flash flooding','storm surge','tornado','explosion','refinery fire','evacuation','state of emergency',
  'mass shooting','power outage','grid emergency',
  // AI1.10: severe-weather alert terms — these surface the Houston weather story immediately.
  'severe storm','severe storms','severe weather','hail','damaging winds','winter storm','ice storm',
  // ADD-8 review: CB's flood-prone bayous/areas surface a local flood story even before the word
  // "flood" lands in the headline (a rising-bayou warning).
  'brays bayou','white oak bayou','buffalo bayou','bayou overflow','meyerland flooding',
  'river oaks flooding','memorial flooding'];
const isMajorLocalEvent = a => anyWholeWord(((a && a.title) || ''), HOUSTON_MAJOR_EVENT);
// AI1.5: geopolitics terms for the News geo-mix soft rule (whole-word; editable constant).
const GEO_KEYWORDS = ['war','ceasefire','missile','airstrike','strike','sanctions','nato','troops',
  'invasion','hostage','hostages','nuclear','militia','coup','border','israel','gaza','iran','ukraine',
  'russia','russian','china','taiwan','korea','hamas','hezbollah','netanyahu','putin','zelensky','hormuz'];
const isGeoStory = a => anyWholeWord((((a && a.title) || '') + ' ' + ((a && a.desc) || '')), GEO_KEYWORDS);
// ADD-7.7: a Google-News-served source displays as its publisher ("AP (Google News)" → "AP News") and
// inherits the primary's trust tier — a known core/specialist outlet is 'reported', never 'inferred'/
// Unverified. rankOf already maps the clean names to core (rank.js CORE).
const GNEWS_LABEL = { 'AP (Google News)': 'AP News', 'Reuters Business (Google News)': 'Reuters' }; // only where the clean name differs from the plain suffix strip
const sourceLabel = name => GNEWS_LABEL[name] || String(name || '').replace(/\s*\(Google News\)\s*$/i, '').trim() || name;
// R9: outlet quality tier — the outlets in our feed registry (and every core outlet) are "known"; an
// outlet that only reaches us through an aggregator (TIKR.com, Brief IA) needs ≥3 families for a
// Top Headlines slot.
let _knownOutlets = null;
function isKnownOutlet(name) {
  if (!_knownOutlets) { _knownOutlets = new Set(); for (const list of Object.values(DEFAULT_FEEDS)) for (const f of (Array.isArray(list) ? list : [])) { _knownOutlets.add(String(f.name).toLowerCase()); _knownOutlets.add(String(sourceLabel(f.name)).toLowerCase()); } }
  const n = String(name || '').toLowerCase();
  // R42: an outlet in our OWN configured source list (incl. its display label) is never 'obscure-outlet'
  return isCore(name) || _knownOutlets.has(n) || _knownOutlets.has(String(outletFamily(name) || '').toLowerCase()) || _knownOutlets.has(String(sourceLabel(name) || '').toLowerCase());
}
// R60: feeds REMOVED from the product. A saved list that still holds one simply stops showing it (no crash,
// no "down" entry); the saved copy is left as-is so nothing is destroyed.
export const REMOVED_FEEDS = new Set(['Watcher Guru']);
export function dropRemovedFeeds(feeds) { if (!feeds || typeof feeds !== 'object') return feeds; const out = {}; for (const [c, list] of Object.entries(feeds)) out[c] = Array.isArray(list) ? list.filter(f => !(f && REMOVED_FEEDS.has(f.name))) : list; return out; }
const feedTier = f => { const t = (f && f.tier) || 'reported'; if (t === 'inferred') { const r = rankOf((f && f.name) || ''); if (r === 'core' || r === 'specialist') return 'reported'; } return t; };
const houstonGateOpen = a => isMajorLocalEvent(a) || ((a && a._clusterSize) || 1) >= 2;
// Cross-module dedup identity: a normalized title key (same convention as dedupe()),
// so the same story is caught across modules even when different sources give it
// different URLs (e.g. a clustered State-of-Play item vs the raw Houston-source item).
const storyKey = a => (((a && a.title) || '').slice(0, 60).toLowerCase().replace(/\s+/g, ''));

// R2: hold an above-the-fold list stable once it has first rendered in full. `reconcileHeld`
// is the pure rule (unit-tested in heldList.test.mjs); this hook keeps the committed list in a
// ref, re-picks on page switch / refresh (refreshKey changes after commit), and counts
// suppressed late changes for
// ?debug. Returns the STABLE list — Top Stories, the lead and State-of-Play rows stop churning
// as slow feeds arrive, so they stop shoving the page (desktop/iPad CLS).
function useHeldList(live, { keyOf, target, done = false, refreshKey }) {
  const ref = useRef({ items: null, held: 0, lastSig: '', committedAt: undefined });
  const r = ref.current;
  // A real refresh / page switch changes refreshKey AFTER we have committed → re-pick. The
  // first load's undefined->timestamp transition is NOT a reset (committedAt is only set at
  // commit time), so the committed selection survives the initial fill instead of re-picking.
  if (r.committedAt !== undefined && refreshKey !== r.committedAt) {
    r.items = null; r.held = 0; r.lastSig = ''; r.committedAt = undefined;
  }
  // Don't commit until the page's OWN category has loaded at least once, so the lead is this
  // page's lead — not a cross-category fallback chosen before it arrived.
  const ready = refreshKey != null && refreshKey !== 0;
  if (!ready) return { items: live, held: r.held };
  const { items, committed, suppressed } = reconcileHeld(r.items, live, { keyOf, target, done });
  if (committed && !r.items) { r.items = items; r.committedAt = refreshKey; } // first commit freezes
  const sig = (live || []).map(keyOf).join('|');
  if (committed && suppressed && sig !== r.lastSig) { r.held += 1; r.lastSig = sig; }
  return { items: r.items || items, held: r.held, committed: r.items != null };
}

// R46: phone (<768) renders Houston with ZERO image elements — not a CSS-hidden <img>. Read
// synchronously on first render (no swap after paint → CLS 0); follows resizes/rotation.
const PHONE_MQ = '(max-width: 767px)';
function usePhoneWidth() {
  const get = () => { try { return typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia(PHONE_MQ).matches; } catch { return false; } };
  const [ph, setPh] = useState(get);
  useEffect(() => { try { const m = window.matchMedia(PHONE_MQ); const on = () => setPh(m.matches); m.addEventListener('change', on); return () => m.removeEventListener('change', on); } catch { return undefined; } }, []);
  return ph;
}
function HoustonRow({ items, onRead, formatDate, phoneTop = false }) {
  const phone = usePhoneWidth();
  const [more, setMore] = useState(false);
  // R62/R65: Houston Local speaks through the shared Listen contract (registered while mounted).
  const itemsRef = useRef(items); itemsRef.current = items;
  useEffect(() => registerSpeakable('module:houston', 'Houston Local', 'module', () => ({ title: 'Houston Local', max: 8,
    items: (itemsRef.current || []).slice(0, 8).map(a => ({ id: a.link || a.title, kind: 'story', text: `${a.title}.${a.source ? ` ${a.source}.` : ''}` })) })), []);
  // Items are computed by the caller (FeedPage) so they share the page's
  // cross-module dedup set (Pass I item 1).
  // R65: on phone ONE item is enough (it used to need 2 and sat at the very bottom of Home); iPad/desktop
  // keep the ≥2 rule and the 6-row strip unchanged.
  if (!items || items.length < (phone ? 1 : 2)) return null;
  const PHONE_FIRST = 5, PHONE_MAX = 8;
  const shown = phone ? items.slice(0, more ? PHONE_MAX : PHONE_FIRST) : items.slice(0, 6);
  const hiddenN = phone ? Math.min(items.length, PHONE_MAX) - shown.length : 0;
  return (
    <section className={`houston-row${phoneTop ? ' houston-row--phone-top' : ''}`} data-houston-local="1">
      {/* ADD-8 (4e): Google-style Local panel — a "Local news" eyebrow with the location. On phone the
          strip renders as a clean TEXT list (no images at all, R46), Houston Local at the top (R65). */}
      <div className="houston-head"><span className="section-label">{phone ? 'Houston Local' : 'Local news'}</span><span className="houston-loc">Houston · your areas</span>{phone && <ListenButton target="module:houston" className="houston-listen"/>}</div>
      <div className="houston-scroll" data-no-swipe>
        {shown.map((a, i) => <HoustonCard key={a.link || i} a={a} phone={phone} onRead={onRead} formatDate={formatDate}/>)}
      </div>
      {hiddenN > 0 && <button type="button" className="houston-more" onClick={() => setMore(true)}>Show more ({hiddenN})</button>}
    </section>
  );
}
// R57: the "+N related" row under Top Stories — collapsed by default (one 44px button), expands to the
// other angles of the thread. Text only.
function ThreadRelated({ threads, onRead }) {
  const [open, setOpen] = useState(null);
  const rows = threads ? [...threads.related.entries()].filter(([, v]) => v && v.length) : [];
  if (!rows.length) return null;
  return (
    <div className="thread-related" data-threads={rows.length}>
      {rows.map(([k, angles]) => (
        <div key={k} className="thread-group">
          <button type="button" className="thread-more" aria-expanded={open === k} onClick={() => setOpen(open === k ? null : k)}>+{angles.length} related {angles.length === 1 ? 'angle' : 'angles'}</button>
          {open === k && <ul className="thread-list">{angles.map(a => (
            <li key={a.link || a.title}><button type="button" className="thread-row" onClick={() => onRead(a)}><span className="thread-title">{a.title}</span><span className="thread-src">{a.source}</span></button></li>))}</ul>}
        </div>
      ))}
    </div>
  );
}
// R65: one Houston row; carries the shared C3 new-since dot (same mechanism as Top Headlines).
function HoustonCard({ a, phone, onRead, formatDate }) {
  const isNew = isNewSince(a.pubDate, getSessionLastVisit());
  const [ref, seen] = useSeenAfterView(isNew, a.link);
  const show = isNew && !seen;
  return (
    <button ref={ref} data-card-tier="row" className="houston-card" onClick={() => onRead(a)} data-newsince={show ? '1' : undefined}>
      {!phone && <SourceImage src={a.img} variant="thumb" className="houston-img" alt="" source={a.source} cat={a.cat}/>}
      <div className="houston-card-title">{show && <span className="snap-new-dot houston-new-dot" aria-hidden="true" title="New since your last visit"/>}{a.title}</div>
      <div className="houston-card-meta">
        {/* ADD-8 (4c): area chip — which CB neighbourhood this story is in. */}
        {!phone && areaOf(a) && <span className="houston-area-chip">{areaOf(a)}</span>}
        <span>{a.source}</span><span>·</span><span>{formatDate(a.pubDate)}</span>
      </div>
    </button>
  );
}

// ─── ACROSS MYNEWSHUB ─────────────────────────────────────────────────────────
// Cross-category recirculation: a few stories from each other category. Rendered
// high on the General page (right after State of Play) so it's actually reached
// (Pass H item 6). Thumbnails use the placeholder-under-<img> pattern so a broken
// image URL falls back cleanly instead of leaving a grey box.

// ─── MAIN APP ─────────────────────────────────────────────────────────────────
// ChatBot now lives in ./modules/concierge

// ─── TOP OF HOUR STRIP ────────────────────────────────────────────────────────
function TopOfHourStrip({ catLead, arts, onRead, stories: storiesProp, pageCat = null, kwFor = null, onFull = null }) {
  // X2c: hide the category label when it equals the page's own category (redundant — "ENERGY" on
  // every Energy row). X2b: on the mixed Home strip show the label only when the story's text
  // confirms the category (never a contradicting guess). Keeps it when the topic differs.
  // business + finance render the SAME nav label ("Business & Markets"), so on either page a story
  // from the other key is still redundant.
  const sameGroup = (x, y) => x === y || ((x === 'business' || x === 'finance') && (y === 'business' || y === 'finance'));
  // AV.2 B6: "N sources" = outlet families (the J1a count), from the story's real members when known.
  const srcN = (a) => countOutlets(a); // R7 → R35: the ONE registered count (falls back to storyBreadth)
  const rungOf = (a) => confirmationRung(srcN(a), expandMembers(a).concat(a._members || [])); // C2
  const showLabel = (a) => {
    if (!a || !a.cat) return false;
    if (pageCat && sameGroup(a.cat, pageCat)) return false;
    if (!pageCat && kwFor) return labelConfirmed(a, kwFor); // Home / mixed: verify
    return true;
  };
  const stories = useMemo(() => {
    // Caller (FeedPage) computes the picks for cross-module dedup and passes them
    // here so the strip shows exactly the deduped set; fall back to self-compute.
    if (storiesProp) return storiesProp;
    const picks = catLead && catLead.img ? [catLead] : (catLead ? [] : []);
    const used = new Set(catLead ? [catLead.link] : []);
    const catOrder = ['sports','business','finance','bloom','popculture','general','tech'];
    // L2: hero (image) + up to 6 more (2-3 text headlines + 3 compact rows). Two passes
    // — one image-bearing per category first (variety), then top up from any category
    // (text-only allowed) if some feeds were empty.
    for (const c of catOrder) {
      if (picks.length >= 6) break;
      const item = (arts[c]||[]).find(a => a.img && !used.has(a.link));
      if (item) { picks.push({...item, cat: item.cat||c}); used.add(item.link); }
    }
    for (const c of catOrder) {
      if (picks.length >= 6) break;
      for (const a of (arts[c]||[])) {
        if (picks.length >= 6) break;
        if (!used.has(a.link)) { picks.push({...a, cat: a.cat||c}); used.add(a.link); }
      }
    }
    return picks.slice(0,6);
  }, [catLead, arts, storiesProp]);
  if (stories.length < 1) return null;
  const hero = stories[0];
  const heroBadge = catBadge(hero);
  // AN5: stamp the REAL desktop hero's image decision so the ?debug image scanner reads THIS slot
  // as the lead (it used to find a text-only SoP .snap-card and mislabel it "lead: empty").
  const tohImgVerdict = imageVerdict(hero && hero.img);
  // R18 (c): a right column with <2 cards left a big empty column under one card (Energy) — then
  // rebalance to FULL WIDTH: hero + the rest as text rows, no side column.
  const thinSide = stories.slice(3, 6).length < 2;
  const textHeads = stories.slice(1, thinSide ? 4 : 3);   // L2 left: 2 text-only headlines under the hero
  const compact = thinSide ? [] : stories.slice(3, 6);     // L2 right: 3 compact rows (image left or text)
  return (
    <div className="toh-strip">
      <div className="toh-strip-head">
        <span className="toh-strip-label">Top Stories</span>
      </div>
      {/* L2: balanced — LEFT a 16:9 hero + text headlines, RIGHT compact rows (K6 style).
          No boxed grid; exactly one hero-weight element (.toh-card-lead). */}
      <div className={`toh-grid${compact.length ? "" : " toh-grid--full"}`}>
        <div className="toh-lead-col">
          <article data-card-tier="lead" className={`toh-card toh-card-lead${!hero.img ? ' toh-card-noimg' : ''}`} onClick={() => onRead(hero)}
            data-img-src={hero.img || ''} data-img-state={tohImgVerdict.verdict} data-img-pattern={tohImgVerdict.pattern || ''} data-img-unverified={tohImgVerdict.unverified ? '1' : ''}>
            <div className="toh-img-ph"><span className="ph-label">{hero.source}</span></div>
            <SourceImage src={hero.img} variant="lead" className="toh-img" alt="" source={hero.source} cat={hero.cat}/>
            <div className="toh-grad"/>
            <div className="toh-body">
              {/* S13: the topic moves INTO the meta line (first token, category colour) instead of a
                  separate eyebrow, so every Top Stories row shows its topic in one consistent place
                  and the element count per row does not grow. */}
              <h3 className={`toh-title${(hero.title || '').length > 90 ? ' is-long' : ''}${(hero.title || '').length > 140 ? ' is-xlong' : ''}`}>{hero.title}</h3>
              {/* W4c: the "why it matters" driver moved INTO the meta line as a small inline caps chip
                  (was a full-width accent bar above the dek). See the .toh-meta line below. */}
              {/* AP4: one-line dek from the feed description, suppressed when it just repeats the
                  headline (equals / starts-with / ≥0.8 overlap / title+publisher). The card now grows
                  to show the WHOLE headline, so the dek no longer needs a title-length guard. */}
              {(() => { const d = dekFor(hero.title, hero.desc, hero.source); return d ? <p className="toh-dek">{d}</p> : null; })()}
              <div className="toh-meta">{showLabel(hero) && <><TopicTag cat={hero.cat} onMedia={!!hero.img}/> · </>}{outletFamily(hero.source, hero.title) || hero.source} · {fmtDate(hero.pubDate)}
                {/* AI5.4: coverage pips (distinct outlets) + freshness dot on the hero. */}
                {(() => { const L = rungOf(hero); return <> · <span className={`ladder ladder-${L.rung}`} data-outlets={L.n} data-wire={L.wire ? '1' : '0'} title={`${L.n} outlet${L.n === 1 ? '' : 's'}`}>{L.label}</span></>; })()}{/* C2: the confirmation ladder replaces "N sources" (data-outlets keeps the count for the report) */}
                {(() => { const w = impWhy(hero._impParts, hero); /* R54 (7): no "Developing · DEVELOPING FAST" — the ladder already says it */ return w && !(w === 'Developing fast' && rungOf(hero).rung === 'developing') ? <> · <span className="toh-why-inline">{w}</span></> : null; })()}
              </div>
              {/* R18 (a): ONE meta line on the hero (outlet · age · count) — the coverage stack's two extra
                  lines ("NY Post · 58m ago", "2 outlets · Full coverage") are gone; Full coverage stays in the reader. */}
            </div>
          </article>
          {textHeads.length > 0 && (
            <div className="toh-textlist">
              {textHeads.map((a, i) => (
                <button key={i} data-card-tier="compact" className="toh-text-row" onClick={() => onRead(a)}>
                  <span className="toh-text-title">{a.title}</span>
                  <span className="toh-text-meta meta-split"><span className="meta-lead">{showLabel(a) && <><TopicTag cat={a.cat}/> · </>}{outletFamily(a.source, a.title) || a.source}{fmtDate(a.pubDate) ? ` · ${fmtDate(a.pubDate)}` : ''}</span>{(() => { const L = rungOf(a); return <span className="meta-count"> · <span className={`ladder ladder-${L.rung}`} data-outlets={L.n} data-wire={L.wire ? '1' : '0'}>{L.label}</span></span>; })()}</span>
                </button>
              ))}
            </div>
          )}
        </div>
        {compact.length > 0 && (
          <div className="toh-side">
            {compact.map((a, i) => (
              <button key={i} data-card-tier="compact" className="toh-compact-row" data-img-cand={hasUsableImage(a.img) ? '1' : '0'} onClick={() => onRead(a)}>
                {/* X4: a rejected/absent thumbnail collapses the row to TEXT (no reserved blank) —
                    the "Sanders bad-aspect" blank line in the Top Stories right column. */}
                {hasUsableImage(a.img) && <SourceImage src={a.img} variant="row" className="toh-compact-thumb" alt=""/>}
                <span className="toh-compact-body">
                  <span className="toh-compact-title">{a.title}</span>
                  <span className="toh-compact-meta meta-split"><span className="meta-lead">{showLabel(a) && <><TopicTag cat={a.cat}/> · </>}{outletFamily(a.source, a.title) || a.source}{fmtDate(a.pubDate) ? ` · ${fmtDate(a.pubDate)}` : ''}</span>{(() => { const L = rungOf(a); return <span className="meta-count"> · <span className={`ladder ladder-${L.rung}`} data-outlets={L.n} data-wire={L.wire ? '1' : '0'}>{L.label}</span></span>; })()}</span>{/* B6: SOURCE · time · N sources — the clipped "IN YOUR L…" why-chip left the compact rows */}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ─── PASTE & BRIEF PANEL ──────────────────────────────────────────────────────
// AnalyzePanel extracted to ./modules/analyze (H5), lazy-loaded below.

// ─── ARTICLE READER ───────────────────────────────────────────────────────────
// XPulse component now lives in ./modules/x-pulse

// ArticleReader extracted to ./modules/reader (H5), lazy-loaded below.

// ─── PERSPECTIVES PANEL ───────────────────────────────────────────────────────
// One consolidated view for a story cluster: AI Key Points, every source (reusing
// the Full Coverage CoverageList — not a duplicate), and the X Pulse. Opened from a
// card's "N sources · Perspectives" action; supersedes the old inline coverage
// disclosure. Desktop/iPad: right-hand side panel with the feed visible behind it.
// Mobile: bottom sheet.
function PerspectivesPanel({ article, onClose }) {
  const [tk, setTk] = useState('');
  const [tkErr, setTkErr] = useState('');
  const [tkLoad, setTkLoad] = useState(true);
  const cc = CATS[article.cat] || CATS.general;
  const members = article._clusterMembers?.length ? article._clusterMembers : [article];

  useEffect(() => {
    let live = true;
    setTkLoad(true); setTk(''); setTkErr('');
    fetchAISummary({ type: 'article', title: article.title, content: article.desc || article.title, mode: 'takeaways', url: article.link })
      .then(r => { if (!live) return; if (r.summary) setTk(r.summary); else setTkErr(r.error || 'Key points unavailable for this story.'); setTkLoad(false); })
      .catch(() => { if (live) { setTkErr('Key points unavailable.'); setTkLoad(false); } });
    return () => { live = false; };
  }, [article.link]);

  return (
    <div className="persp-overlay" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="persp-panel" onClick={e => e.stopPropagation()}>
        <div className="persp-head">
          <div className="persp-head-text">
            <div className="persp-kicker">Perspectives</div>
            <div className="persp-title">{article.title}</div>
          </div>
          <button className="persp-close" onClick={onClose} aria-label="Close"><XIcon size={16} aria-hidden="true"/></button>
        </div>
        <div className="persp-body">
          <section className="persp-sec">
            <div className="persp-sec-lbl">Key Points</div>
            {tkLoad ? <div className="persp-muted">Analyzing across sources…</div>
              : tkErr ? <div className="persp-muted">{tkErr}</div>
                : <TakeawaysContent text={tk}/>}
          </section>
          <section className="persp-sec">
            <div className="persp-sec-lbl">Across {members.length} source{members.length === 1 ? '' : 's'}</div>
            <CoverageList members={members}/>
          </section>
          <section className="persp-sec">
            <div className="persp-sec-lbl">On X</div>
            <XPulse topic={article.title} variant="reader"/>
          </section>
        </div>
      </div>
    </div>
  );
}

// ─── AUTH MODAL ──────────────────────────────────────────────────────────────
// v26b: minimal email magic-link sign-in. On success Supabase emails a link;
// clicking it establishes a session, which onAuthStateChange picks up in App.
function AuthModal({ onClose, onSend, status, email, setEmail, userId, onSignOut, dark, setDark }) {
  const overlay = {position:'fixed',inset:0,background:'rgba(0,0,0,.45)',display:'flex',alignItems:'center',justifyContent:'center',zIndex:9999,padding:16};
  const card = {position:'relative',background:'var(--surface,var(--on-media))',color:'var(--text,var(--black))',width:'min(94vw,380px)',borderRadius:14,padding:'26px 24px',boxShadow:'0 12px 40px rgba(0,0,0,.28)',border:'1px solid var(--border,var(--line-muted))'};
  const input = {width:'100%',padding:'11px 12px',border:'1px solid var(--border,var(--line-muted))',borderRadius:9,fontSize:15,margin:'0 0 12px',boxSizing:'border-box',background:'var(--surface2,var(--on-media))',color:'inherit'};
  const btn = {width:'100%',padding:'11px 12px',border:'none',borderRadius:9,background:'var(--accent)',color:'var(--on-media)',fontSize:15,fontWeight:600,cursor:'pointer',opacity:(status==='sending')?0.6:1};
  return (
    <div style={overlay} onClick={onClose}>
      <div style={card} onClick={e=>e.stopPropagation()}>
        <button onClick={onClose} style={{position:'absolute',top:12,right:14,border:'none',background:'none',fontSize:18,cursor:'pointer',color:'inherit',lineHeight:1}}><XIcon size={13} aria-hidden="true"/></button>
        {/* AV.2 A5 (D8): Appearance lives in the Account menu now (was a nav icon). */}
        {setDark && (
          <button type="button" className="auth-theme-btn" onClick={() => setDark(d => !d)} aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}>
            {dark ? <Sun size={18} aria-hidden="true"/> : <Moon size={18} aria-hidden="true"/>}
            <span>{dark ? 'Light mode' : 'Dark mode'}</span>
          </button>
        )}
        {userId ? (
          <>
            <h3 style={{margin:'0 0 6px',fontSize:18}}>You're signed in</h3>
            <p style={{margin:'0 0 18px',fontSize:14,opacity:.7}}>Your keywords, teams and sources sync across your devices.</p>
            <button style={{...btn,background:'var(--red)'}} onClick={onSignOut}>Sign out</button>
          </>
        ) : (
          <>
            <h3 style={{margin:'0 0 6px',fontSize:18}}>Sign in to sync</h3>
            <p style={{margin:'0 0 18px',fontSize:14,opacity:.7}}>Enter your email and we'll send a magic sign-in link. No password needed.</p>
            <input style={input} type="email" placeholder="you@example.com" value={email}
              onChange={e=>setEmail(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')onSend();}} autoFocus/>
            <button style={btn} onClick={onSend} disabled={status==='sending'||!email}>
              {status==='sending'?'Sending…':'Send magic link'}
            </button>
            {status==='sent' && <p style={{margin:'12px 0 0',fontSize:13,color:'var(--green)'}}>Check your email for the sign-in link.</p>}
            {status==='error' && <p style={{margin:'12px 0 0',fontSize:13,color:'var(--red)'}}>Couldn't send the link. Check the address and try again.</p>}
          </>
        )}
      </div>
    </div>
  );
}

// J3/J-bundle: SportsPage hoisted AND extracted to src/modules/sports (lazy). It
// receives everything via one ctx object; rendered in App under <Suspense>.

function FeedPage({ cat, ctx }) {
  // J3: hoisted to module scope (stable identity) so App re-renders re-render this
  // page instead of remounting it. App-internal values arrive via one ctx object.
  const { showAlt = true, activeKw, activeSrc, applyPending, arts, breakingItems, briefingExclude, feedHealth, feeds, followTeam, followedTeams, handleTabChange, health, isSavedFn, isTeamFollowed, isTopicFollowed, kw, kwMatch, lastUpdated, loadCat, loading, myTeams, myTopics, navigate, onRead, onSave, openCustomize, pendingNew, recommended, refreshAll, refreshVoiceSignals, search, setActiveKw, setActiveSrc, setChatContext, setFeeds, setPerspArticle, setSearch, social, sorted, sourceRecs, srcWebLoading, srcWebResults, subcat, tab, teams, toggleTopic, unfollowTeam, urgent, voicesStripFor, webLoading, webResults, trendingHas, voiceFlagFn, voiceTiles, localAreas, interests = [], onMuteInterest, signedIn } = ctx;
    dbgRender('FeedPage'); // J1: render counter
    useEffect(() => dbgMount('FeedPage'), []); // J1: remount counter
    const cc=CATS[cat];
    const [showFollowAdd, setShowFollowAdd] = useState(false);
    const [followingOpen, setFollowingOpen] = useState(() => ld('followingOpen', false)); // K5: Following collapsed by default
    const [onboardingDismissed, setOnboardingDismissed] = useState(()=>ld('onboarded',false));
    const dismissOnboarding = () => { sv('onboarded',true); setOnboardingDismissed(true); };
    // AQ10.2: "new since your last visit". Capture the PREVIOUS visit time once per session
    // (FeedPage is mounted once, App re-renders don't remount it), then stamp "now" for next time.
    const lastVisitRef = useRef(null);
    if (lastVisitRef.current === null) { setSessionLastVisit(ld('lastVisit', 0)); lastVisitRef.current = getSessionLastVisit(); } // C3: one visit clock per app open (R49: this page remounts per tab)
    useEffect(() => { const id = setTimeout(() => sv('lastVisit', Date.now()), 3000); return () => clearTimeout(id); }, []);
    // Collapsible State of Play — expanded on first visit, choice remembered per category.
    // X3c (V6): FeedPage's SoP collapse state is gone with the SoP renders.
    // AQ2: source-health sheet (the "N unavailable" pill opens it). Rows built from live feedHealth.
    const [srcSheet, setSrcSheet] = useState(false);
    const phoneW = usePhoneWidth(); // R65: phone-only placement of Houston Local
    const isWide = useIsWide(); // T1: ≥1101px → Developing+Trending render in the rail; narrow → in the main column
    // AR3: a retired (chronic-dead) feed that is failing shows as 'retired', not 'down', so the
    // "N unavailable" count (which counts only 'down') excludes it; a retired feed that is actually
    // returning items still shows 'ok'. CB clears a host from RETIRED once its feed is fixed.
    const srcRows = useMemo(() => (feeds[cat]||[]).filter(f=>f.on).map(f=>{ const h=feedHealth[f.name]||{}; const retired=isRetiredFeed(f.url)||is429Retired(f.name); const status=h.ok?(h.stale?'stale':'ok'):(retired?'retired':sourceStatus({ reason: h.reason, status: h.status })); /* R21 (b): quiet (reachable, nothing new) ≠ down */ return { name: sourceLabel(f.name), feedName: f.name, reason: status==='retired'?(is429Retired(f.name)?'rate-limited':'retired'):(h.reason||'empty'), status }; }).filter(s=>s.status!=='ok'), [feeds, cat, feedHealth]);
    const retryAll = () => { (feeds[cat]||[]).forEach(f=>negClear(f.name)); loadCat(cat); };
    const retrySource = (s) => { if (s && s.feedName) negClear(s.feedName); loadCat(cat); };
    // Business + Energy merged into one category with All / Business / Energy filter pills.
    const isMergedBiz = cat === 'business';
    // Business + Markets merged: 'all' shows business + markets NEWS combined; 'business'
    // shows business only; the 'Markets' pill navigates to the full Markets page (FinancePage).
    const bizFilter = isMergedBiz ? (subcat || 'all') : 'all';
    useEffect(() => {
      if (cat === 'business' && !(arts.finance||[]).length && !loading.finance) loadCat('finance');
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [cat]);
    // Apply story clustering before sorting so cluster metadata is available
    const rawItems = isMergedBiz
      ? (bizFilter === 'business' ? sorted('business')
         : [...sorted('business'), ...sorted('finance')].sort((a,b)=>new Date(b.pubDate)-new Date(a.pubDate)))
      : sorted(cat);
    // AF2.2: hide `alt` sources entirely when the "Show alternative perspective" switch is off.
    const items=useMemo(()=>clusterStories(showAlt ? rawItems : rawItems.filter(a => !isAltSource(a.source))),[rawItems, showAlt]);
    const isLoading = isMergedBiz ? (loading.business || loading.finance) : loading[cat];
    // AE2: importance-ranking kill switch. v2 (default) orders the feed by scoreStory so a
    // multi-outlet wire story outranks a 3-minute-old fan blog; `?rank=legacy` (or the stored
    // flag) restores pure recency so CB can compare. Read once per mount.
    const rankV2 = useMemo(() => {
      let stored = null; try { stored = localStorage.getItem('mnh_rank'); } catch { /* private mode */ }
      return rankMode(typeof window !== 'undefined' ? window.location.search : '', stored) !== 'legacy';
    }, []);

    // Phase 2: subcategory is URL-driven (never local state). Chips navigate.
    const pcSubTab = cat === 'popculture' ? (subcat || 'all') : 'all';
    const setPcSubTab = (key) => navigate('popculture', key === 'all' ? null : key);
    const enSubTab = cat === 'bloom' ? (subcat || 'all') : 'all';
    const setEnSubTab = (key) => navigate('bloom', key === 'all' ? null : key);
    const tcSubTab = cat === 'tech' ? (subcat || 'all') : 'all';
    const setTcSubTab = (key) => navigate('tech', key === 'all' ? null : key);
    const [pcWebResults, setPcWebResults] = useState([]);
    const [pcWebLoading, setPcWebLoading] = useState(false);
    const [enWebResults, setEnWebResults] = useState([]);
    const [enWebLoading, setEnWebLoading] = useState(false);
    // Coverage-Gap stories, folded into the State of Play list as tagged rows
    // (Home + merged Business/Markets only). No standalone "You may be missing this" panel.

    const PC_SUBTABS = [
      { key:'all',         label:'All',          icon:LayoutGrid },
      { key:'shows',       label:'Shows/Movies', icon:Film },
      { key:'music',       label:'Music',        icon:Music },
      { key:'books',       label:'Books',        icon:BookOpen },
      { key:'comedy',      label:'Comedy',       icon:Laugh },
    ];
    const PC_KWS = {
      shows:  ['movie','film','tv','streaming','netflix','hbo','disney','show','series','premiere','season','episode','cinema','trailer','oscar','emmy','golden globe'],
      music:  ['album','music','song','artist','chart','grammy','billboard','concert','tour','release','single','rapper','singer','playlist','spotify','pop star'],
      books:  ['book','novel','author','bestseller','fiction','reading','publisher','memoir','nonfiction','literary','penguin','bestselling','new book'],
      comedy: ['comedy','comedian','stand-up','funny','humor','joke','sketch','snl','sitcom','comic','parody','satire'],
    };

    // AF2.1: Energy chips — Oil & Gas now splits into Upstream/Midstream/Downstream, Power becomes
    // Power & Utilities, and a Data-center power chip is added. `sub` hints on feeds (AF5) plus the
    // whole-word keyword match (AE6) drive each.
    const EN_SUBTABS = [
      { key:'all',        label:'All',             icon:LayoutGrid },
      { key:'oilgas',     label:'Oil & Gas',       icon:Droplet },
      { key:'upstream',   label:'Upstream',        icon:Droplet },
      { key:'midstream',  label:'Midstream',       icon:Droplet },
      { key:'downstream', label:'Downstream',      icon:Droplet },
      { key:'power',      label:'Power & Utilities', icon:Zap },
      { key:'datacenter', label:'Data Centers',     icon:Zap },
      { key:'clean',      label:'Clean Energy',    icon:Leaf },
      { key:'markets',    label:'Markets',         icon:TrendingUp },
      { key:'policy',     label:'Policy',          icon:Scale },
    ];
    const EN_KWS = {
      upstream:   ['upstream','drilling','rig','exploration','wellhead','shale','fracking','permian','e&p','crude production','offshore drilling','wildcat'],
      midstream:  ['midstream','pipeline','terminal','ngl','gathering','lng export','compressor','storage hub','takeaway'],
      downstream: ['downstream','refinery','refining','petrochemical','gasoline','diesel','crack spread','fuel retail','refined products'],
      datacenter: ['data center','datacenter','hyperscale','ai power','load growth','grid demand'],
      power:   ['power','electric','grid','utility','electricity','megawatt','kilowatt','nuclear','coal','natural gas','transmission','substation','generation','powerplant','baseload'],
      oilgas:  ['oil','gas','petroleum','crude','refinery','pipeline','opec','brent','wti','shale','drilling','rig','barrel','lng','gasoline'],
      clean:   ['solar','wind','renewable','clean energy','battery','storage','ev','hydrogen','carbon','emissions','climate','sustainability','net zero','offshore wind'],
      markets: ['commodity','commodities','futures','spot price','energy prices','gas prices','oil prices','supply','demand','export','import'],
      policy:  ['policy','regulation','epa','federal','congress','legislation','tariff','subsidy','permit','department of energy','doe','ferc','administration','executive order','climate bill'],
    };
    // AF2.1: Tech chips. "Stay current" gathers the AF5 daily-digest feeds by source name (they carry
    // sub:'staycurrent'); the rest match whole-word on the headline (AE6). Icons reuse imports.
    const TECH_SUBTABS = [
      { key:'all',         label:'All',           icon:LayoutGrid },
      { key:'aimodels',    label:'AI & Models',   icon:Zap },
      { key:'staycurrent', label:'Stay current',  icon:TrendingUp },
      { key:'bigtech',     label:'Big Tech',      icon:Scale },
      { key:'chips',       label:'Chips & Infra', icon:Droplet },
      { key:'startups',    label:'Startups',      icon:Leaf },
    ];
    const TECH_KWS = {
      aimodels:['ai model','llm','gpt','gemini','claude','llama','mistral','benchmark','frontier model','multimodal','anthropic','openai'],
      bigtech: ['apple','google','microsoft','amazon','meta','nvidia','antitrust','alphabet'],
      chips:   ['chip','semiconductor','gpu','tsmc','foundry','wafer','data center','hbm','asml'],
      startups:['startup','seed round','series a','series b','venture','funding round','valuation','founder','raise'],
    };
    // AH3.1: the Stay-current source set is derived from the feeds' (normalized) `sub` — so every feed
    // tagged staycurrent (incl. ones that drifted to the `stay-current` spelling) lands in the chip.
    const techStaycurrentSrc = useMemo(() => sourcesForSub(feeds.tech, 'staycurrent'), [feeds]);

    // Filter items by pop culture sub-tab
    // AE6: WHOLE-WORD sub-category filtering (was substring .includes, which lit up 'ev' inside
    // every/event, 'rig' inside right, 'oil' inside boil). A `sub` hint on a feed (AE1) also
    // routes its stories into the matching chip even when the headline is terse.
    const pcFilteredItems = useMemo(() => {
      if (cat !== 'popculture' || pcSubTab === 'all') return items;
      const kws = PC_KWS[pcSubTab] || [];
      return items.filter(a => anyWholeWord((a.title + ' ' + (a.desc||'')), kws));
    }, [items, cat, pcSubTab]);

    const tcFilteredItems = useMemo(() => {
      if (cat !== 'tech' || tcSubTab === 'all') return items;
      if (tcSubTab === 'staycurrent') return items.filter(a => techStaycurrentSrc.has(a.source));
      const kws = TECH_KWS[tcSubTab] || [];
      return items.filter(a => anyWholeWord((a.title + ' ' + (a.desc||'')), kws));
    }, [items, cat, tcSubTab, techStaycurrentSrc]);

    const enFilteredItems = useMemo(() => {
      if (cat !== 'bloom' || enSubTab === 'all') return items;
      const kws = EN_KWS[enSubTab] || [];
      return items.filter(a => anyWholeWord((a.title + ' ' + (a.desc||'')), kws));
    }, [items, cat, enSubTab]);

    // ── WIDE DISCOVERY (Pass L item 2) ──────────────────────────────────────────
    // Every category/sub-category gets the SAME unrestricted "scan everything, ignore
    // my followed sources" net that Sports already uses for teams (fetchDiscover feed
    // mode). Results are merged into the feed by storyKey (same dedup as teams) and are
    // capped at 'reported' tier (_tier:'reported', _wide:true) so breadth never borrows
    // a verified source's authority — the tier-aware cluster rep keeps verified locals.
    const [catWideItems, setCatWideItems] = useState([]);
    useEffect(() => {
      let alive = true;
      const subKws = cat === 'bloom' && enSubTab !== 'all' ? (EN_KWS[enSubTab] || [])
                   : cat === 'popculture' && pcSubTab !== 'all' ? (PC_KWS[pcSubTab] || [])
                   : [];
      const base = DEFAULT_KW[cat] || [];
      const kws = (subKws.length ? [...subKws.slice(0, 3), base[0]] : base.slice(0, 4)).filter(Boolean);
      if (!kws.length) { setCatWideItems([]); return () => { alive = false; }; }
      fetchDiscover(cat, kws, [], 'feed').then(r => {
        if (!alive) return;
        const rows = ((r && r.items) || []).map(x => ({ ...x, cat, _tier: 'reported', _wide: true })).filter(a => !isPromoItem(a)); // K3
        setCatWideItems(rows);
      });
      return () => { alive = false; };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [cat, enSubTab, pcSubTab]);

    // v36: Web results for pop culture sub-tab
    useEffect(() => {
      if (cat !== 'popculture' || pcSubTab === 'all') { setPcWebResults([]); return; }
      const queries = {
        shows:'movies TV shows streaming news today', music:'music news trending albums today',
        books:'best books reading news today', comedy:'comedy entertainment news today',
      };
      const q = queries[pcSubTab] || `${pcSubTab} pop culture news today`;
      setPcWebLoading(true);
      fetchWebSearch(q).then(r => { setPcWebResults(r); setPcWebLoading(false); });
    }, [cat, pcSubTab]);

    // v40: Web results for energy sub-tab
    useEffect(() => {
      if (cat !== 'bloom' || enSubTab === 'all') { setEnWebResults([]); return; }
      const queries = {
        power:'power grid electricity utility news today', oilgas:'oil gas petroleum crude news today',
        clean:'clean energy solar wind renewable news today', markets:'energy commodity markets prices today',
        policy:'energy policy regulation government news today',
      };
      const q = queries[enSubTab] || `${enSubTab} energy news today`;
      setEnWebLoading(true);
      fetchWebSearch(q).then(r => { setEnWebResults(r); setEnWebLoading(false); });
    }, [cat, enSubTab]);

    const baseFilteredItems = cat === 'bloom' ? enFilteredItems : cat === 'tech' ? tcFilteredItems : pcFilteredItems;
    // Fold the wide-discovery rows into the active feed (deduped by storyKey, then
    // re-sorted by recency), so every category shows headlines from ANY outlet — not
    // just the reader's toggled-on feeds (Pass L item 2).
    const activeFilteredItems = useMemo(() => {
      if (!catWideItems.length) return baseFilteredItems;
      const have = new Set(baseFilteredItems.map(storyKey));
      const extra = catWideItems.filter(a => a.title && !have.has(storyKey(a)));
      if (!extra.length) return baseFilteredItems;
      return [...baseFilteredItems, ...extra].sort((a, b) => new Date(b.pubDate || 0) - new Date(a.pubDate || 0));
    }, [baseFilteredItems, catWideItems]);
    // AF2.3: an `alt` source NEVER leads (AE1 governance: alt never leads/breaks/raises a tier,
    // never counts toward coverage). It is kept out of the hero/lead pool here and out of the Top
    // Stories pool below, so it surfaces only in the feed's "Latest" with its "Alternative
    // perspective" chip (SnapshotCard) — where the Show-alternative-perspective switch can hide it.
    const heroItems=activeFilteredItems.filter(a=>a.img && !isAltSource(a.source) && laneVerdict(a, laneForPage(cat, cat === 'general'), {}).ok);
    // V2.1b: the hero is the highest-IMPORTANCE cluster ≤24h, image-independent (a text hero when the
    // winner has no usable image). An image never changes rank — so a 1-day-old photo story no longer
    // out-ranks a fresh, widely-covered text story. Falls back to the old score-based selectHero, then
    // the first image item, so the lead never disappears.
    // U4c3/V2.2: subscribe to the shared market-quote snapshot (written by the header ticker). `mkt`
    // carries the banner movers (moves), the banner trigger (moving, ≥1%/≥3%) and the DOMINANCE
    // trigger (active, ≥2%/≥4%). Declared before the hero so market-day dominance reaches it too.
    const [mkt, setMkt] = useState(() => marketMode(getMarketQuotes()));
    const mktRef = useRef(null); mktRef.current = mkt; // R47: Markets read-out reads the live payload
    useEffect(() => { const u = () => setMkt(marketMode(getMarketQuotes())); u(); return subscribeMarketQuotes(u); }, []);
    const _heroNow = Date.now();
    // AV.2 J1c (D3 + B3): who may LEAD this page (hero / Top Stories), by CONTENT — routine sports never
    // leads Home (only ★ My Team breaking or ≥8 outlet families within 2h), and game threads, ESPN auto
    // pages, listings, memes, betting and (outside Pop Culture) celebrity never lead anywhere. They
    // stay in Latest. Same rule as Top Headlines (lanes/index.js).
    // AV.2 B3: celebrity names learned from the Pop Culture feeds' recent titles (≥2 headlines).
    const celebNames = useMemo(() => celebNamesFrom((arts.popculture || []).slice(0, 200).map(a => a.title)), [arts.popculture]);
    const leadLane = laneForPage(cat, cat === 'general');
    const teamWords = (teams || []).map(t => String((t && (t.match || t.name)) || '').trim().split(/\s+/).pop().toLowerCase()).filter(w => w.length > 3);
    const leadVerdict = (a, members) => {
      const mem = members || expandMembers(a);
      const fam = familySet(mem).size;
      const t = new Date(a && a.pubDate).getTime();
      const ageMin = Number.isFinite(t) ? (_heroNow - t) / 60000 : null;
      const myTeam = isSportsContent(a) && teamWords.some(w => new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(a.title || ''));
      return laneVerdict(a, leadLane, { families: fam, ageMin, myTeam, celebNames, sportsBreaking: myTeam && hasStrongTerm(a) && fam >= 2 && ageMin != null && ageMin <= 120 });
    };
    const _leadPool = activeFilteredItems.filter(a => !isAltSource(a.source) && leadVerdict(a).ok);
    const _heroPick = pickHero(_leadPool.length ? _leadPool : activeFilteredItems.filter(a => !isAltSource(a.source)),
      { now: _heroNow, cat, keywords: Object.values(kw || {}).flat(), followedTeams: teams || [], marketTrigger: mkt.moving, marketDominant: mkt.active, marketRecap: mkt.recap },
      { storyKey, usableImage: hasUsableImage, now: _heroNow });
    const catLead = (_heroPick && _heroPick.hero)
      || selectHero(heroItems, { now: _heroNow, coverageOf, scoreOf: a => scoreStory(a, { cat, now: _heroNow, majorEvent: isMajorLocalEvent(a) }) })
      || heroItems[0] || null;
    const feedItems=catLead?activeFilteredItems.filter(a=>a.link!==catLead.link):activeFilteredItems;

    const isHome = cat === 'general';
    const catKws = kw[cat] || [];

    // ── CROSS-MODULE DEDUP (Pass I item 1) ──────────────────────────────────────
    // A story placed in a top-of-page module is excluded from every other module
    // on the SAME page — on every category, not just General. Priority order:
    // Top Stories → State of Play → Houston → main feed.
    const liveTopStoryItems = useMemo(() => {
      if (isHome) {
        // Home Top Stories = TopOfHourStrip picks (catLead + cross-category images).
        // Mirror its selection exactly so State of Play + the feed exclude what it
        // actually shows — otherwise the hero repeats as State of Play #1.
        // L2: Top Stories = hero (image) + up to 6 more (2-3 text headlines + 3 compact
        // rows). The hero needs an image; the rest may be text-only.
        const picks = catLead && catLead.img ? [catLead] : [];
        // Dedup by storyKey (title), not link: two syndicated copies of one story carry
        // different links but the same title, so a link-only guard let the hero reappear as
        // a text/compact row below it. storyKey matches what every downstream module dedupes on.
        const used = new Set(catLead ? [storyKey(catLead)] : []);
        // S7: rank the WHOLE cross-category pool by how widely the cluster is covered (distinct
        // outlets carrying the same title), then recency — and allow at most ONE non-general
        // category story (only when it is >=2 outlets or breaking). Replaces the old category
        // round-robin that let a niche single-outlet trade/sports item take a national slot. K4's
        // per-category balance still governs the SECTIONS below, not these 4-6.
        // U1: importance context — the reader's own lanes/keywords + followed teams (never hard-coded).
        // marketTrigger is false here (the live S&P quote lives in the ticker component, out of this
        // scope) — breadth+category still lift a widely-covered macro story; the +15 market boost and
        // the market banner are NEEDS-DEVICE until the quote is plumbed through.
        const impCtx = { now: Date.now(), marketTrigger: mkt.moving, marketDominant: mkt.active, marketRecap: mkt.recap, keywords: Object.values(kw || {}).flat(), followedTeams: teams || [] };
        const flat = Object.entries(arts).flatMap(([c, list]) => (list || []).map(a => ({ ...a, cat: a.cat || c })));
        // AV.2 J1b (D2): the pool is CLUSTERED across categories (clusterStories, indexed — cheap), and
        // every cluster scores importance on its REAL members. Before, members were grouped by exact
        // title key, so a story carried under 7 different headlines scored as 7 one-outlet stories
        // (every booth importance row read `breadth:11, outlets:1`).
        const toMember = a => ({ source: a.source, pubDate: a.pubDate, cat: a.cat, title: a.title, link: a.link, _opinion: excludeFromBreadth(a), _stale: a._stale || undefined });
        const membersByKey = new Map();
        for (const k of expandMembers(catLead || {}).map(m => m && m.title ? storyKey(m) : null)) if (k) used.add(k);
        const byKey = new Map();
        const impByKey = new Map(); // U4c: key → {score, parts} so the picks carry importance for the chip + __dbg
        const pool = [];
        const homeClusters = clusterStories(flat);
        const omittedTop = []; // R2 (a): agreement stories not shown, each with its reason
        const topDropped = []; // R9: stories over the 24 h freshness floor
        // R1: clusters whose members span lanes (sports / culture / hard news) — must be 0.
        if (DEBUG && typeof window !== 'undefined') { const _lm = laneMixDetail(homeClusters); const W = (window.__dbg = window.__dbg || {}); W.clusterLaneMix = _lm.length; W.clusterLaneMixDetail = _lm.slice(0, 10); } // R16
        // R41: stories about ONE person split across clusters (news + archive + look-back) share ONE lane
        // verdict — the news cluster's, judged on all their members together — so the archive piece can't
        // pass while the news is dropped (Valli). Only applies when an evergreen cluster shares the subject.
        const subjVerdict = new Map();
        { const bySubj = new Map();
          for (const c of homeClusters) { const sn = subjectName(c.title); if (sn) { if (!bySubj.has(sn)) bySubj.set(sn, []); bySubj.get(sn).push(c); } }
          for (const [sn, cs] of bySubj) {
            if (cs.length < 2 || !cs.some(c => isEvergreen(c.title))) continue;
            const news = cs.find(c => !isEvergreen(c.title)); if (!news) continue;
            subjVerdict.set(sn, leadVerdict(news, cs.flatMap(c => expandMembers(c))));
          } }
        for (const c of homeClusters) {
          const mems = expandMembers(c);
          const memKeys = mems.map(storyKey);
          // one story, one place: any member the hero already holds drops the whole cluster.
          if (memKeys.some(k => used.has(k))) continue;
          // the cluster's lead: the highest-tier NON-alt, non-promo member (AF2.3: alt never leads).
          const a = [c, ...mems].find(m => m && !isPromoItem(m) && !isAltSource(m.source));
          if (!a) continue;
          const k = storyKey(a);
          if (used.has(k) || byKey.has(k)) continue;
          // R9: freshness floor — the story's NEWEST member must be ≤24 h old (no 6-day-old Top Story).
          const newest = mems.reduce((x, m) => { const t = new Date(m && m.pubDate).getTime(); return Number.isFinite(t) && t > x ? t : x; }, 0);
          if (!freshTopStories([{ title: a.title, pubDate: newest ? new Date(newest).toISOString() : a.pubDate }], { dropped: topDropped }).length) continue;
          const members = mems.map(toMember);
          membersByKey.set(k, members);
          // AV.2 J1c (D3/B3): the shared lane rule — routine sports, game threads, auto pages, listings,
          // memes, betting, celebrity never take a Top Stories slot on Home (they stay in Latest).
          const _sn = subjectName(a.title); const lv = (_sn && subjVerdict.has(_sn)) ? subjVerdict.get(_sn) : leadVerdict(a, mems); // R41
          if (!lv.ok) { // R2 (a): an agreement story (≥4 families ≤2 h) never vanishes silently
            const fam = familySet(mems).size, t = new Date(a.pubDate).getTime();
            if (fam >= 4 && Number.isFinite(t) && Date.now() - t <= TOP_FRESH_H * 3600e3) omittedTop.push({ key: k, title: (a.title || '').slice(0, 70), families: fam, reason: `lane:${lv.reason || 'rule'}` });
            continue;
          }
          // S1.3: adopt a usable https image from any member (a wire copy often leads image-less).
          const img = hasUsableImage(a.img) ? a.img : (mems.find(m => hasUsableImage(m.img) && /^https:\/\//i.test(m.img)) || {}).img;
          byKey.set(k, img && img !== a.img ? { ...a, img } : a);
          const imp = importanceScore({ title: a.title, desc: a.desc, cat: a.cat, pubDate: a.pubDate, _clusterMembers: members, _breaking: !!(a.isAlert || a._breaking) }, impCtx); // R33: a Breaking item never takes the commerce penalty
          impByKey.set(k, { score: imp.score, parts: imp.parts });
          pool.push({ key: k, cat: a.cat, source: a.source, title: a.title, clusterSize: familySet(members).size || 1, pubDate: a.pubDate, breaking: !!(a.isAlert || a._breaking), importance: imp.score, _impParts: imp.parts, _members: members });
        }
        // R2 (c): angles of ONE event (the Lutnick Senate Banking hearing showed up as three rows) merge
        // into the highest-importance angle with the COMBINED breadth; the other angles leave Top Stories.
        const mergedEvents = [];
        for (const g of mergeSameEvent(pool.map(p => ({ key: p.key, title: p.title, pubDate: p.pubDate, members: p._members, cat: p.cat, source: p.source })))) { // R22: lanes; DF over the pool's STORIES (one row each — a story's own repeats don't count as generic)
          if (g.keys.length < 2) continue;
          const rows = pool.filter(p => g.keys.includes(p.key)).sort((x, y) => y.importance - x.importance);
          const lead = rows[0]; const seenM = new Set(); const mems = [];
          for (const m of g.members) { const id = `${m.source}|${m.title}`; if (!seenM.has(id)) { seenM.add(id); mems.push(m); } }
          const imp = importanceScore({ title: lead.title, cat: lead.cat, pubDate: lead.pubDate, _clusterMembers: mems }, impCtx);
          Object.assign(lead, { importance: imp.score, _impParts: imp.parts, _members: mems, clusterSize: familySet(mems).size || 1, _angles: rows.slice(1).map(r => r.title) });
          impByKey.set(lead.key, { score: imp.score, parts: imp.parts }); membersByKey.set(lead.key, mems);
          mergedEvents.push({ lead: lead.title, entity: (g.links[0] || {}).entity || null, topicKey: topicKeyOf(lead.title) || null, links: g.links, memberTitles: rows.map(r => r.title), members: mems.length, families: clusterBreadth(mems, { category: lead.cat, repTitle: lead.title }).n }); // R22: the ONE breadth function // R7
          for (const r of rows.slice(1)) pool.splice(pool.indexOf(r), 1);
        }
        const leadNonGen = catLead && (catLead.cat || 'general') !== 'general' ? 1 : 0;
        // AA4.5: seed the ≤2/publisher cap with the hero's publisher so lead + rows ≤ 2 per source.
        const seedSources = catLead && catLead.source ? [catLead.source] : [];
        for (const k of rankHomeTop(pool, { max: 6 - picks.length, nonGeneralUsed: leadNonGen, seedSources, seedTitles: catLead && catLead.title ? [catLead.title] : [], rankV2, omitted: omittedTop })) {
          const it = byKey.get(k);
          if (it && !used.has(k)) { picks.push({ ...it, cat: it.cat || 'general' }); used.add(k); }
        }
        if (DEBUG && typeof window !== 'undefined') { ((window.__dbg = window.__dbg || {}).__pageOf = window.__dbg.__pageOf || {}).importanceOmitted = cat; (window.__dbg = window.__dbg || {}).importanceOmitted = omittedTop; ((window.__dbg = window.__dbg || {}).__pageOf = window.__dbg.__pageOf || {}).mergedEvents = cat; window.__dbg.mergedEvents = mergedEvents; window.__dbg.topStoriesDropped = topDropped; } // R7: mergedEvents[] = every R2c same-event merge
        // U4c: carry each pick's importance score + parts onto the rendered item (the hero/catLead
        // is excluded from the pool, so compute it here) — the why-it-matters chip and the
        // window.__dbg.importance block read `_impParts` off the Top Story items.
        const _ts = picks.slice(0, 6).map(p => {
          const k = storyKey(p);
          const known = impByKey.get(k);
          const pm = membersByKey.get(k) || expandMembers(p).map(toMember); // the hero's real members (J1b)
          if (known) return { ...p, importance: known.score, _impParts: known.parts, _members: pm };
          const imp = importanceScore({ title: p.title, desc: p.desc, cat: p.cat, pubDate: p.pubDate, _clusterMembers: pm }, impCtx);
          return { ...p, importance: imp.score, _impParts: imp.parts, _members: pm };
        });
        // R14 (c): two rendered Top Stories sharing ≥3 content words or a member URL are one row.
        const _col = collapseRendered(_ts, { membersOf: p => p._members || [p] });
        if (DEBUG && typeof window !== 'undefined') (window.__dbg = window.__dbg || {}).collapsedRows = _col.collapsed;
        return _col.kept;
      }
      if (!catLead) return [];   // category Top Stories = hero + 5 secondaries (6 shown total)
      // U4c2: rank the category's secondaries by IMPORTANCE (the same scorer as Home), not raw feed
      // order, and carry importance + _impParts so the why-it-matters chip and __dbg work on category
      // pages too. Score a bounded window (the already-ranked top of the feed) to keep it cheap.
      const catMembers = new Map();
      // AV.2 J1b (D2): a feed item is a cluster REP — score its real members (nested + same-title copies).
      for (const a of [catLead, ...feedItems]) { if (!a) continue; const k = storyKey(a); if (!catMembers.has(k)) catMembers.set(k, []); for (const m of expandMembers(a)) catMembers.get(k).push({ source: m.source, pubDate: m.pubDate, cat: m.cat || a.cat || cat, title: m.title, link: m.link, _opinion: excludeFromBreadth(m) }); }
      const catImpCtx = { now: Date.now(), marketTrigger: mkt.moving, marketDominant: mkt.active, marketRecap: mkt.recap, keywords: Object.values(kw || {}).flat(), followedTeams: teams || [], cat };
      const withImp = a => { const k = storyKey(a); const imp = importanceScore({ title: a.title, desc: a.desc, cat: a.cat || cat, pubDate: a.pubDate, _clusterMembers: catMembers.get(k) }, catImpCtx); return { ...a, importance: imp.score, _impParts: imp.parts, _members: catMembers.get(k) }; };
      const lead = withImp(catLead);
      const seen = new Set([storyKey(catLead)]);
      const ranked = [];
      for (const a of feedItems.slice(0, 20)) { const k = storyKey(a); if (seen.has(k)) continue; seen.add(k); if (!leadVerdict(a).ok) continue; ranked.push(withImp(a)); } // J1c: lane rule
      ranked.sort((x, y) => (y.importance || 0) - (x.importance || 0));
      // R9: freshness floor — every Top Story (lead included) ≤24 h; fewer rows beat a 6-day-old one.
      const catDropped = [];
      const fresh = freshTopStories([lead, ...ranked], { dropped: catDropped });
      if (DEBUG && typeof window !== 'undefined') { window.__dbg = window.__dbg || {}; window.__dbg.topStoriesDropped = catDropped; }
      return fresh.slice(0, 6);
    }, [isHome, catLead, feedItems, arts, kw, teams, cat, mkt]);
    // R2: hold the chosen Top Stories + order once the first full set has rendered, so late
    // feeds don't reorder/replace what's above the fold (they flow to the sections instead, and
    // are picked up on the next refresh). Home commits once it reaches 6 cross-category picks;
    // a category commits at 6 or when its own load finishes. Resets on page switch / refresh.
    const { items: topStoryItems, held: topStoriesHeld, committed: topStoriesCommitted } = useHeldList(liveTopStoryItems, {
      keyOf: storyKey, target: 6, done: !isHome && !isLoading,
      refreshKey: lastUpdated[cat],
    });
    useEffect(() => { if (DEBUG && typeof window !== 'undefined') { window.__dbg = window.__dbg || {}; window.__dbg.heldTopStories = topStoriesHeld; window.__dbg.topStoriesCommitted = topStoriesCommitted; window.__dbg.topStoriesLive = liveTopStoryItems.length; window.__dbg.topStoriesWithImg = liveTopStoryItems.filter(a => hasUsableImage(a.img)).length;
      // V4: per-Top-Story importance the booth can audit — rank (visual slot), title, score, the full
      // component breakdown, the cluster members that earned the breadth, and rendered=true (this IS the
      // rendered Top Stories list). marketMode records the market-dominance state that fed the scores.
      const _now = Date.now();
      ((window.__dbg = window.__dbg || {}).__pageOf = window.__dbg.__pageOf || {}).importance = cat; { const h = topStoryItems[0]; window.__dbg.__pageOf.heroInfo = cat; window.__dbg.heroInfo = h ? { title: (h.title || '').slice(0, 90), source: outletFamily(h.source, h.title) || h.source, outlets: storyBreadth(h).n, myTeamsLabel: false, myTeamsTeam: null } : null; } // R31
      window.__dbg.importance = topStoryItems.map((a, i) => ({
        rank: i + 1,
        rendered: true,
        key: storyKey(a),
        title: (a.title || '').slice(0, 70),
        score: a.importance,
        why: impWhy(a._impParts, a),
        components: a._impParts || null,
        members: (a._members || []).filter((m, i, arr) => arr.findIndex(x => (outletFamily(x.source, x.title) || x.source) === (outletFamily(m.source, m.title) || m.source)) === i).map(m => ({ /* R29: a source counts once */ title: String(m.title || '').slice(0, 90), /* R53: the booth sees what is inside a cluster */ source: m.source, ageMin: m.pubDate ? Math.round((_now - new Date(m.pubDate).getTime()) / 60000) : null, cat: m.cat, opinion: !!m._opinion, stale: m._stale ? true : undefined })), // R8: last-good items from a failing source still count
      }));
      window.__dbg.marketMode = { active: !!mkt.active, moving: !!mkt.moving, session: mkt.session || null, recap: !!mkt.recap, spx: mkt.spx ?? null, dow: mkt.dow ?? null, nasdaq: mkt.nasdaq ?? null, oil: mkt.oil ?? null, gas: mkt.gas ?? null };
      // V4: imagesRendered — what the eye actually sees up top. heroKind is 'image' only when slot 1
      // rendered a real photo (pickHero/hasUsableImage), else 'text'; thumbs counts the Top Stories
      // that rendered with a usable image. Lets the booth reconcile "blank slot" reports against truth.
      ((window.__dbg = window.__dbg || {}).__pageOf = window.__dbg.__pageOf || {}).imagesRendered = cat; window.__dbg.imagesRendered = { heroKind: hasUsableImage((topStoryItems[0] || {}).img) ? 'image' : 'text', thumbs: topStoryItems.filter(a => hasUsableImage(a.img)).length, topStories: topStoryItems.length }; } }, [topStoriesHeld, topStoriesCommitted, liveTopStoryItems, topStoryItems, mkt]);
    // T1: the unfiltered Home view uses a dedicated, explicitly-ordered main column (homeMain);
    // the shared feed-column pieces below are gated off for it. Filtered Home (keyword/source/
    // search) and every category page keep the shared render untouched.
    const homeMain = isHome && !activeKw && !activeSrc && !search;
    // R35: register each Top Story's FINAL count so every surface (Breaking, cards, rows) shows the same number
    useMemo(() => { for (const a of topStoryItems) registerCount(a._members || [a], a._impParts && Number.isFinite(a._impParts.outlets) ? a._impParts.outlets : storyBreadth(a).n); }, [topStoryItems]);
    // R52: AFTER Top Stories registered — Breaking text / detail / raw all read countOutlets(cluster).
    useMemo(() => {
      const ns = unifyBreakingCounts(breakingItems || []);
      if (DEBUG && typeof window !== 'undefined' && window.__dbg) { try {
        const byTitle = new Map((breakingItems || []).map((b, k) => [b.title, ns[k]]));
        for (const r of window.__dbg.breaking || []) { const n = byTitle.get(r.title); if (n != null) { r.why = typeof r.why === 'string' ? r.why.replace(/^\d+ outlets/, `${n} outlets`) : r.why; if (r.detail) r.detail.outlets = n; } }
        for (const r of window.__dbg.breakingRaw || []) { const b = (breakingItems || []).find(x => (x.title || '').slice(0, 70) === r.title); if (b) { r.outlets = b._breakingOutlets; r.why = b._breakingWhy; } }
      } catch {} }
    }, [breakingItems, topStoryItems]);
    // R53: one story, one place by MERGED EVENT — every member of a merged Top Story is claimed, so the same
    // event (7 outlets, 7 wordings) can't reappear in Top Headlines / Also Moving / Latest under another title.
    // R57: THREADS — angles of one topic (chip-export: vote / chip-stock selloff / markets wrap / EU backlash /
    // explainer) show ONCE per page as the lead Top Story + a "+N related" row; later angles are claimed here
    // so Top Headlines / Also Moving / Top now / Latest never repeat the thread. Breaking is never hidden.
    const threadsT = useMemo(() => buildThreads(topStoryItems, activeFilteredItems, { keyOf: storyKey }), [topStoryItems, activeFilteredItems]);
    useEffect(() => { if (!DEBUG || typeof window === 'undefined') return; try { window.__dbg = window.__dbg || {}; (window.__dbg.__pageOf = window.__dbg.__pageOf || {}).threads = cat; window.__dbg.threads = threadsT.report; } catch {} }, [threadsT, cat]);
    const topStoryKeys = useMemo(() => { const k = new Set(topStoryItems.flatMap(a => [a, ...((a && a._members) || [])]).filter(x => x && x.title).map(storyKey)); for (const h of threadsT.hiddenKeys) k.add(h); return k; }, [topStoryItems, threadsT]);
    // AR4.1 / T1: cross-module dedupe. developingKeys / trendExcludeKeys moved below the breaking
    // block so they can also fold in catBreaking + the near-duplicate keys (homeDupKeys), so one
    // story appears once across every Home module (Breaking → Top Stories → Developing → Trending →
    // Top now → Also moving → Latest), even when a near-identical headline has a different title key.
    // Breaking stories for THIS category's State of Play (Pass L item 3) — the urgent
    // items relevant to the page, deduped against what Top Stories already shows. Home
    // sees cross-category breaking; a category page sees only its own.
    // D2 relevance (gate a): a story shows on a page only if it belongs to that page.
    // Category page = its own feed-category OR a DEFAULT_KW match for that category.
    // General = general/world-US top-news OR a match on ANY category's keywords.
    // AV.2 A2: TOP HEADLINES replaces the Breaking strip AND the Developing rail on every page. One
    // lane-scoped selection (selectTopHeadlines: hard news, corroborated, ≤3h unless ≥6 core, betting /
    // celebrity / game-thread / routine-sports rules) that excludes the hero + secondary Top Stories by
    // key AND cluster sibling — precedence hero → secondary → Top Headlines → … → Latest. A sub-tab with
    // fewer than 3 rows falls back to its parent category. Held (no reorder after first paint); a late
    // row that would change the held set is counted for the "↑ N new" pill instead.
    const thLane = laneForPage(cat, isHome);
    const thFollowed = useMemo(() => {
      const names = (followedTeams || []).map(t => String(t.match || t.name || '').trim().split(/\s+/).pop().toLowerCase()).filter(w => w.length > 3);
      if (!names.length) return null;
      const rx = new RegExp(`\\b(${names.map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})\\b`, 'i');
      return a => rx.test((a && a.title) || '');
    }, [followedTeams]);
    const topStoryClaim = useMemo(() => makeClusterClaim(storyKey, sameStoryStrong).claimAll(topStoryItems), [topStoryItems]);
    const liveTopHeadlines = useMemo(() => {
      const rejected = DEBUG ? [] : null;
      const opts = { lane: thLane, isCore, isKnown: isKnownOutlet, keyOf: storyKey, exclude: topStoryKeys, isClaimed: a => topStoryClaim.has(a), followedTeam: thFollowed, max: 8, rejected, fillTo: thLane === 'general' ? 0 : 3, celebNames }; // J2: thin category lanes fill to 3
      let rows = selectTopHeadlines(activeFilteredItems.filter(a => !isAltSource(a.source)), opts);
      const subActive = (cat === 'bloom' && enSubTab !== 'all') || (cat === 'tech' && tcSubTab !== 'all') || (cat === 'popculture' && pcSubTab !== 'all');
      if (subActive && rows.length < 3) rows = selectTopHeadlines((arts[cat] || []).filter(a => !isAltSource(a.source)), opts);
      { const _c = collapseRendered(rows, { membersOf: r => expandMembers(r.item || r) }); if (_c.collapsed.length) { rows = _c.kept; if (DEBUG && typeof window !== 'undefined') (window.__dbg = window.__dbg || {}).collapsedHeadlines = _c.collapsed; } } // R14 (c)
      if (rejected && typeof window !== 'undefined') { window.__dbg = window.__dbg || {}; window.__dbg.topHeadlinesDropped = rejected.slice(0, 40).map(x => ({ title: String(x.title || '').slice(0, 60), reason: x.reason })); ((window.__dbg = window.__dbg || {}).__pageOf = window.__dbg.__pageOf || {}).headlineRejects = cat; window.__dbg.headlineRejects = rejected.filter(x => /^quality:|^obscure-outlet$|^ai-model-not-energy$/.test(x.reason)).map(x => ({ title: String(x.title || '').slice(0, 90), reason: x.reason, rule: x.rule || x.reason, outlet: x.outlet || null })); /* R42: outlet + rule on every entry */ } // R9
      return rows;
    }, [activeFilteredItems, thLane, topStoryKeys, topStoryClaim, thFollowed, cat, enSubTab, tcSubTab, pcSubTab, arts, celebNames]);
    const [thBump, setThBump] = useState(0);
    // AV.2 A3: Latest never ends early — "Load more" adds 20 rows; resets when the page changes.
    const [feedLimit, setFeedLimit] = useState(20);
    useEffect(() => { setFeedLimit(20); }, [cat]);
    const { items: topHeadlines } = useHeldList(liveTopHeadlines, {
      keyOf: r => r.key, target: 5, done: !isLoading,
      refreshKey: lastUpdated[cat] ? `${lastUpdated[cat]}|${thBump}` : lastUpdated[cat],
    });
    const thPending = useMemo(() => { const held = new Set(topHeadlines.map(r => r.key)); return liveTopHeadlines.slice(0, topHeadlines.length).filter(r => !held.has(r.key)).length; }, [liveTopHeadlines, topHeadlines]);
    // The Top Headlines rows are the page's placed "breaking-class" surface: the existing dedupe
    // plumbing (catBreaking / catBreakingKeys → Houston, near-dups, composer, Connections) now reads
    // them, with EVERY cluster member's key claimed so a reworded sibling never reappears in Latest.
    const catBreaking = useMemo(() => topHeadlines.map(r => r.item), [topHeadlines]);
    // State of Play shows the breaking rows ABOVE its ranked clusters, so those breaking
    // stories are claimed too — otherwise a breaking story repeats further down in the feed.
    const catBreakingKeys = useMemo(() => new Set(topHeadlines.flatMap(r => r.memberKeys || [r.key])), [topHeadlines]);
    // AV.2 A2: Top Stories come FIRST (hero → secondary → Top Headlines); Top Headlines already excludes
    // them and their cluster siblings, so Top Stories render unfiltered.
    const topStoriesShown = threadsT.shown; // R57: later angles of a shown thread fold into "+N related"
    // V4: breakingRendered = exactly the rows this page shows in the Breaking strip (vs breakingRaw,
    // the global qualified pool). `macro` flags market stories so the booth can confirm a dominant day
    // actually surfaced one; marketActive echoes the dominance trigger that drove the V2.2 injection.
    // C1: rivalDelta — the reference feed's top 10 (by feed order) vs our Top Stories + Top Headlines,
    // matched by cluster. DEBUG-only, lazy chunk, no new fetches.
    useEffect(() => { if (!DEBUG || typeof window === 'undefined') return; let live = true;
      import('./modules/rival-delta/index.js').then(m => { if (!live) return; try { ((window.__dbg = window.__dbg || {}).__pageOf = window.__dbg.__pageOf || {}).rivalDelta = cat; (window.__dbg = window.__dbg || {}).rivalDelta = m.rivalDelta({ cat: isHome ? 'general' : cat, items: arts[isHome ? 'general' : cat] || [], ours: [...topStoryItems, ...topHeadlines.map(r => ({ ...(r.item || {}), title: r.title }))], dropped: [...(window.__dbg.topStoriesDropped || []), ...(window.__dbg.headlineRejects || window.__dbg.topHeadlinesDropped || []), ...(window.__dbg.importanceOmitted || [])], merged: window.__dbg.mergedEvents || [], laneOk: a => laneVerdict(a, laneForPage(cat, isHome), {}).ok }); } catch {} }).catch(() => {});
      return () => { live = false; }; }, [cat, isHome, arts, topStoryItems, topHeadlines]);
    useEffect(() => { if (DEBUG && typeof window !== 'undefined') { try { window.__dbg = window.__dbg || {};
      const MR = /\b(s&p|nasdaq|dow|fed|federal reserve|rate (?:hike|cut)|interest rate|inflation|cpi|tariff|oil price|gas price|recession|yields?|stocks?|wall street|jerome powell)\b/i;
      ((window.__dbg = window.__dbg || {}).__pageOf = window.__dbg.__pageOf || {}).breakingRendered = cat; window.__dbg.breakingRendered = { cat, marketActive: !!mkt.active, rows: topHeadlines.filter(r => r.breaking).map(r => ({ title: (r.title || '').slice(0, 70), source: r.source, why: r.why, macro: MR.test(r.title || '') })) };
      ((window.__dbg = window.__dbg || {}).__pageOf = window.__dbg.__pageOf || {}).topHeadlines = cat; window.__dbg.topHeadlines = { cat, lane: thLane, pending: thPending, rows: topHeadlines.map(r => ({ title: (r.title || '').slice(0, 70), source: r.source, outlets: r.outlets, core: r.core, ageMin: r.ageMin, breaking: r.breaking, developing: r.developing, myTeam: r.myTeam, why: r.why })) }; } catch {} } }, [topHeadlines, thPending, thLane, cat, mkt]);
    // T1: near-duplicate keys. The modules below dedupe by title-key (storyKey = first 60 chars);
    // a reworded headline of an already-placed story (Breaking / Top Stories) has a DIFFERENT key
    // and slips through, so the same event showed up to four times on Home (the Luigi Mangione
    // "case can proceed" vs "trial will proceed" double-list). Build a cluster-aware claim over the
    // placed items (sameStoryStrong — ≥2 shared proper nouns or ≥3 distinctive tokens within 6h) and
    // collect the keys of any page-pool item that clusters with one, so the key-sets below suppress
    // it too. Home only (category pages keep the existing behaviour until T2/T3). Bounded: reps are
    // the ~8 placed items, so claim.has() stays cheap even over the full pool.
    const homeDupKeys = useMemo(() => {
      if (!isHome) return new Set();
      const claim = makeClusterClaim(storyKey, sameStoryStrong).claimAll([...catBreaking, ...topStoryItems]);
      const s = new Set();
      // Alt-source items are never suppressed here — their governance is to flow to the feed's
      // Latest carrying the "Alternative perspective" chip (never Top Stories / Breaking), so the
      // near-dup claim must not remove them.
      for (const a of activeFilteredItems) { const k = storyKey(a); if (k && !topStoryKeys.has(k) && !catBreakingKeys.has(k) && !isAltSource(a.source) && claim.has(a)) s.add(k); }
      return s;
    }, [isHome, catBreaking, topStoryItems, activeFilteredItems, topStoryKeys, catBreakingKeys]);
    // Moved from above (AR4.1): Developing excludes Top Stories + Breaking + near-dups; Trending
    // excludes all of those plus Developing — one story in the highest-priority module only.
    // A2: the Developing rail is retired (Top Headlines replaced it). Trending excludes Top Stories +
    // Top Headlines (+ near-dups on Home) — one story in the highest-priority module only.
    const trendExcludeKeys = useMemo(() => { const s = new Set(topStoryKeys); catBreakingKeys.forEach(k => s.add(k)); if (isHome) homeDupKeys.forEach(k => s.add(k)); return s; }, [isHome, topStoryKeys, catBreakingKeys, homeDupKeys]);
    // State of Play ranks only from what Top Stories didn't already take.
    // D2: promos/sportsbook content are excluded from SoP ranking too, not just Breaking.
    // NB: breaking is NOT subtracted here — selectStateOfPlay already drops any ranked row that
    // matches a breaking row (notSameAsAny), so subtracting the HELD catBreaking keys up here only
    // coupled breaking's (later) commit into the feed/rail dedup and made them re-flow late (CLS).
    // AF2.3: alt sources never enter State of Play either (it is a promoted lead-like module; alt
    // never leads/counts coverage). Excluded here so an alt item falls through to the feed's Latest,
    // where SnapshotCard carries the "Alternative perspective" chip and the Show-alt switch hides it.
    // X3c (V6): the silent State-of-Play SELECTION (topClaim / sopSourceItems / liveSopTop /
    // sopTopItems / sopShownKeys) is DELETED. It rendered nothing (SHOW_CATEGORY_SOP was false) yet
    // withheld up to 5 clusters from the feed; now the composer places every surface explicitly, so
    // those clusters flow into the feed (Latest). The full "All top stories" page (StateOfPlayPage)
    // and the entity/team StateOfPlay hubs are separate views and keep their own selection.
    // Houston Local (General) claims its stories too.
    const houstonItems = useMemo(() => {
      if (!isHome) return [];
      const seen = new Set();
      return Object.values(arts || {}).flat()
        .filter(a => HOUSTON_SOURCES.includes(a.source))
        // ADD-8: a Houston SOURCE is not enough — a syndicated NATIONAL story it re-runs (Epstein,
        // an Alicia Keys tour) is not Houston-local. Require a real local signal (metro/county/suburb
        // or a CB neighbourhood) in the title/dek.
        .filter(a => houstonLocalSignal(a))
        // AF4.1: a local story that passes the Houston gate (>=2 outlets or a major-event term)
        // leaves the strip and flows into the main feed / Top now; the rest stay local-only.
        .filter(a => !houstonGateOpen(a))
        .filter(a => !topStoryKeys.has(storyKey(a)) && !catBreakingKeys.has(storyKey(a)))
        .filter(a => { const k = storyKey(a); if (seen.has(k)) return false; seen.add(k); return true; })
        // ADD-8: the areas CB FOLLOWS (Customize > Local) lead the strip — Bellaire/West U/River
        // Oaks/Meyerland +3, Heights/Galleria/Memorial +2 — then most-recent first.
        .sort((a, b) => (followedBoost(b, localAreas) - followedBoost(a, localAreas)) || (new Date(b.pubDate) - new Date(a.pubDate)))
        .slice(0, 8); // R65: phone shows up to 8 (5 + Show more); iPad/desktop still render 6
    }, [isHome, arts, topStoryKeys, catBreakingKeys, localAreas]);
    const houstonKeys = useMemo(() => new Set(houstonItems.map(storyKey)), [houstonItems]);
    // AV.2 A3: For Me (renamed from For You) — a RAIL module now, registered with the composer ahead of
    // Also Moving and Latest so a followed-topic story shows once. <=5 rows, fresh within 72 h.
    const forMeRows = useMemo(() => {
      // R6: the report says why For Me is hidden (it hides when empty by design, AV.2 A3).
      const diag = {};
      const rows = (activeKw || activeSrc || search) ? [] : selectForMe(activeFilteredItems, { interests, excludeKeys: trendExcludeKeys, storyKey, diag });
      if (activeKw || activeSrc || search) Object.assign(diag, { rows: 0, hiddenReason: 'filter-active' });
      if (DEBUG && typeof window !== 'undefined') { window.__dbg = window.__dbg || {}; window.__dbg.forMe = { page: cat, ...diag }; }
      return rows;
    }, [activeFilteredItems, interests, trendExcludeKeys, activeKw, activeSrc, search]); // eslint-disable-line react-hooks/exhaustive-deps
    const forMeKeys = useMemo(() => new Set(forMeRows.flatMap(r => storyKeysOf(r.item, storyKey))), [forMeRows]);
    // The main feed excludes everything already placed above it (by title key, so
    // the same story from a different source can't slip back in).
    const dedupedFeed = useMemo(
      // X2a: one story once — cluster-dedupe this category feed (not only Home/Sports) so near-
      // duplicates (identical + bigram-near titles) collapse to one row.
      // AE2: then order by IMPORTANCE (scoreStory) in v2 — multi-outlet coverage + recency beat a
      // lone fan/local post — instead of pure recency. The kill switch keeps recency order.
      // X3a: the exclusion + one-per-cluster skeleton now lives in the pure composePage(); the
      // rankV2 ordering stays here as the `rank` closure (keeps scoreStory/interleave/geo-mix in
      // scope) so the output is identical. `placed` is the feed column's precedence, highest first.
      () => composePage({
        feedItems, storyKey, onePerCluster,
        placed: [topStoryKeys, catBreakingKeys, forMeKeys, houstonKeys, homeDupKeys],
        rank: (base) => {
        if (!rankV2) return base;
        const now = Date.now();
        // AI1.10: a major local event (severe-weather alert etc.) from a local OR core outlet gets a
        // surfacing boost so it leads Top now immediately (the Houston hail/damaging-winds case).
        const majorEventOf = a => isMajorLocalEvent(a) && (() => { const c = coverageOf(a); return c.core >= 1 || c.hasLocal || HOUSTON_SOURCES.includes(a.source); })();
        // AJ3: interest boost folds into the downrank channel as a NEGATIVE (a boost), capped +2; a
        // muted interest returns -100 → downrank +100 → the story sinks (collapses), unless it's
        // Breaking-class. Never raises a tier.
        const ranked = [...base].map((a, i) => ({ a, i, s: scoreStory(a, { cat, now, majorEvent: majorEventOf(a), downrank: (DOWNRANK[contentClass(a)] || 0) + nonUsCultureDownrank(a) - interestBoost(a, interests, { hardNews: !!(a.isAlert || a._breaking || isMajorLocalEvent(a)) }).boost }) }))
          .sort((x, y) => y.s - x.s || x.i - y.i) // score desc, stable by original recency order
          .map(o => o.a);
        // AI1.3: interleave so no single publisher runs more than 3 in a row (Motley Fool ×4 → broken
        // up, nothing dropped). AI1.5: opinion/lifestyle already sink out of Top now via scoreStory
        // downrank. Then the News geo-mix soft rule promotes one geopolitics story into the top 5 when
        // >=2 core outlets carry one (logged under ?debug).
        let out = interleaveByPublisher(ranked, 3);
        if (isHome || cat === 'general') out = ensureGeoMix(out, { isGeo: isGeoStory, isCore: a => isCore(a && a.source), topN: 5, onApply: p => { if (DEBUG && typeof window !== 'undefined') console.log('[geo-mix] promoted:', (p.title || '').slice(0, 60)); } });
        return out;
        },
      }).dedupedFeed,
      [feedItems, topStoryKeys, catBreakingKeys, forMeKeys, houstonKeys, homeDupKeys, rankV2, cat]);
    // R47: this page's toSpeech() — the rows it SHOWS, in order (Top Stories first, then the feed).
    // Each item: headline + "N outlets" + C2 ladder label + one-line why. Digest = top 5 (engine).
    const speakRowsRef = useRef([]);
    speakRowsRef.current = [...(topStoriesShown || []), ...(dedupedFeed || [])];
    useEffect(() => registerSpeakable('page:' + cat, (CATS[cat] || CATS.general).label, 'page', () => {
      if (cat === 'finance') { // Markets read-out: indexes + 3 movers, then ONE "Not financial advice."
        const m = mktRef.current || {}; const items = [];
        const pct = (x) => (typeof x === 'number' ? `${x >= 0 ? '+' : ''}${x.toFixed(2)}%` : '');
        for (const ix of (m.indices || []).slice(0, 4)) if (ix && ix.name) items.push({ id: 'ix:' + ix.symbol, kind: 'index', text: `${ix.name} ${typeof ix.price === 'number' ? ix.price.toLocaleString('en-US', { maximumFractionDigits: 2 }) : ''} ${pct(ix.pct)}.` });
        for (const mv of [...(m.gainers || []), ...(m.losers || [])].sort((a, b) => Math.abs(b.pct || 0) - Math.abs(a.pct || 0)).slice(0, 3)) items.push({ id: 'mv:' + mv.symbol, kind: 'mover', text: `${mv.name || mv.symbol} ${pct(mv.pct)}.` });
        return { title: 'Markets', items, max: items.length, nfa: true };
      }
      const seen = new Set(); const items = [];
      for (const a of speakRowsRef.current) {
        if (!a || !a.title) continue; const k = storyKey(a); if (seen.has(k)) continue; seen.add(k);
        const n = countOutlets(a); const L = confirmationRung(n, a._members || a._clusterMembers || []);
        const why = a._impParts ? impWhy(a._impParts, a) : '';
        items.push({ id: k, kind: 'story', text: `${a.title}.${n > 1 ? ` ${n} outlets.` : ''}${L && L.rung && L.rung !== 'single' ? ` ${L.rung[0].toUpperCase() + L.rung.slice(1)}.` : ''}${why ? ` ${why}.` : ''}` });
        if (items.length >= 5) break;
      }
      return { title: (CATS[cat] || CATS.general).label, items };
    }), [cat]);
    // X3c (V6): the silent State-of-Play claim is GONE. The composer places every surface
    // explicitly, so the ≤5 clusters SoP used to withhold now flow into the feed (Latest). The
    // report marks SoP removed so the booth can confirm no hidden claim remains.
    useEffect(() => { if (DEBUG && typeof window !== 'undefined') { window.__dbg = window.__dbg || {}; window.__dbg.sop = { removed: true }; } }, []);

    // AF3: split the (score-ordered) feed into "Top now" and "Latest". Top now = the leading
    // eligible stories within 24h, max 2 per publisher, cap 6 — a multi-outlet story, never a lone
    // fan/alt/local post (coverage>=1). Latest = the rest, kept in order. News adds the AF4 rule
    // (a single non-core source can't enter Top now). Pure recency (legacy) shows no split.
    const topNowSet = useMemo(() => {
      const set = new Set();
      if (!rankV2) return set;
      const now = Date.now(); const perPub = {};
      let _staleDropped = 0;
      for (const a of dedupedFeed) {
        // ADD-7.4: a time-sensitive band must trust its dates. freshMs drops a missing/epoch-0/
        // misparsed date (the "3y ago" items) AND a future-dated item (its negative age used to
        // slip past the >24h check). Only a plausible date within 24h enters Top now.
        const t = freshMs(a.pubDate, { now });
        if (!Number.isFinite(t) || (now - t) > 24 * 3_600_000) { _staleDropped++; continue; }
        const cov = coverageOf(a);
        const realCoverage = cov.core + cov.specialist;
        // AF4.1: a local story is eligible only when the Houston gate is open (>=2 outlets or a
        // major event); otherwise a lone fan/alt/local never enters Top now.
        const localGateOpen = cov.hasLocal && houstonGateOpen(a);
        if (realCoverage < 1 && !localGateOpen) continue;
        // AF4.3 NEWS gate: a single non-core source can't enter News Top now (the Houston gate overrides).
        if (isHome && !localGateOpen && cov.core < 1 && realCoverage < 2) continue;
        const pub = a.source || '?'; const c = perPub[pub] || 0;
        if (c >= 2) continue;
        perPub[pub] = c + 1; set.add(a.link || a);
        if (set.size >= 5) break; // AV.2 A3: Top now is Latest's first bucket, <=5
      }
      // ADD-7.4: surface how many items the freshness guard dropped from Top now, for the ?debug report.
      if (DEBUG && typeof window !== 'undefined') { try { window.__freshness = { topNowStaleDropped: _staleDropped }; } catch {} }
      return set;
    }, [dedupedFeed, rankV2, isHome]);
    const orderedFeed = useMemo(() => {
      if (!rankV2 || !topNowSet.size) return dedupedFeed;
      const inTop = a => topNowSet.has(a.link || a);
      return [...dedupedFeed.filter(inTop), ...dedupedFeed.filter(a => !inTop(a))];
    }, [dedupedFeed, topNowSet, rankV2]);
    const topNowN = rankV2 ? topNowSet.size : 0;
    // AQ10.2: which rendered rows are new since the last visit (keys for the per-row dot) + the count
    // and the "since HH:MM" label for the header chip. Skipped on keyword/source/search views.
    const newSince = useMemo(() => {
      const lv = lastVisitRef.current;
      if (!lv || activeKw || activeSrc || search) return { keys: new Set(appliedLinks), count: 0, label: '' };
      const base = (orderedFeed && orderedFeed.length) ? orderedFeed : (feedItems || []);
      const keys = new Set();
      for (const a of base) { const t = freshMs(a.pubDate); if (Number.isFinite(t) && t > lv) keys.add(a.link || a); }
      const count = keys.size; for (const l of appliedLinks) keys.add(l); // H3: just-applied rows are marked and are the scroll target
      return { keys, count, label: new Date(lv).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) };
    }, [orderedFeed, feedItems, activeKw, activeSrc, search]);
    // R49 H1 / R62: the same rows, newest first, for the Today card and Listen.
    const newPill = <NewStoriesPill n={(pendingNew[cat]||[]).length} onTap={()=>applyPending(cat)}/>;
    const sinceInfo = useMemo(() => (newSince.count ? { count: newSince.count, label: newSince.label, items: (orderedFeed || []).filter(a => newSince.keys.has(a.link || a)).sort((x, y) => new Date(y.pubDate) - new Date(x.pubDate)).slice(0, 5) } : null), [newSince, orderedFeed]);
    const sinceRef = useRef(null); sinceRef.current = sinceInfo;
    useEffect(() => { registerSpeakable('module:since', 'Since you last looked', 'module', () => ({ items: ((sinceRef.current || {}).items || []).map(a => ({ id: a.link, kind: 'story', text: `${a.title}.` })) })); hook({ lastSeenSource: getSessionLastVisit() ? 'localStorage:lastVisit' : 'none' }); }, []);
    // R54 (1): ONE pill — the "↑ N new stories" pill wins while it is up.
    const sinceChip = (short) => (newSince.count > 0 && !(pendingNew[cat] || []).length ? <><button className="new-since-chip" title="Jump to the newest stories since your last visit" onClick={scrollToFirstNew}>{short ? `↑ ${newSince.count} new` : pillLabel(newSince.count, newSince.label)}</button>{!phoneW && <ListenButton target="module:since" icon="what's new"/>}</> : null);
    // AG3: "Also moving" — behind-the-scenes stories that aren't in Top now or any outlet's glance
    // lead. Computed here (not in the component) so its keys can be excluded from Latest. Pool is the
    // score-ordered feed (already minus Top Stories / Breaking / SoP / Houston); we further exclude
    // the Top-now rows and the glance's pinned leads. Keyword/team qualify now; trending (AG4) and
    // voice flags (AG5) feed in later via trendingHas/voiceFlag.
    const alsoMovingRows = useMemo(() => {
      if (activeKw || activeSrc || search || !rankV2) return [];
      // Pool = the score-ordered feed minus the Top-now rows (dedupedFeed already excludes Top Stories
      // / Breaking / State of Play / Houston); Also-moving's own keys are excluded from Latest below.
      const pool = dedupedFeed.filter(a => !topNowSet.has(a.link || a));
      // AG5.3: bind the lazy voice-flag matcher to this category's voice-signal tiles.
      const voiceFlag = (voiceFlagFn && voiceTiles && voiceTiles.length) ? (a => voiceFlagFn(a, voiceTiles)) : null;
      const amRej = []; // R19 (a): off-lane keyword items that did not qualify
      const rows = selectAlsoMoving(pool, { storyKey, kwMatch, cat, followedTeams, trendingHas, voiceFlag, rejected: amRej });
      if (DEBUG && typeof window !== 'undefined') ((window.__dbg = window.__dbg || {}).__pageOf = window.__dbg.__pageOf || {}).alsoMovingRejected = cat; (window.__dbg = window.__dbg || {}).alsoMovingRejected = amRej.slice(0, 20);
      return rows;
    }, [dedupedFeed, topNowSet, cat, activeKw, activeSrc, search, rankV2, followedTeams, kwMatch, trendingHas, voiceFlagFn, voiceTiles]);
    const alsoMovingKeys = useMemo(() => new Set(alsoMovingRows.map(r => storyKey(r.item))), [alsoMovingRows]);
    // AV.2 A3: the final ASSEMBLY — main column and rail in ONE explicit precedence pass (composeLayout):
    // Top Stories → Top Headlines → For Me → Also Moving → Latest (Top now is Latest's first bucket).
    // Any row whose story (rep, cluster member or same-title copy) an earlier surface placed is dropped,
    // so a story appears once across main + rail. Filter/search views skip it (a filtered list is a list).
    const filteredView = !!(activeKw || activeSrc || search);
    const layout = useMemo(() => {
      const ks = a => storyKeysOf(a, storyKey);
      if (filteredView) return { slots: { forMe: [], alsoMoving: [], latest: feedItems }, dropped: [] };
      return composeLayout([
        { id: 'topStories', rows: topStoriesShown, keysOf: ks, keep: true },
        { id: 'topHeadlines', rows: topHeadlines, keysOf: r => r.memberKeys || [r.key], keep: true },
        { id: 'forMe', rows: forMeRows, keysOf: r => ks(r.item) },
        { id: 'alsoMoving', rows: alsoMovingRows, keysOf: r => ks(r.item) },
        { id: 'latest', rows: orderedFeed, keysOf: ks },
      ]);
    }, [filteredView, feedItems, topStoriesShown, topHeadlines, forMeRows, alsoMovingRows, orderedFeed]);
    const forMeShown = layout.slots.forMe;
    const alsoMovingShown = layout.slots.alsoMoving;
    const latestAll = layout.slots.latest;
    const latestList = latestAll.slice(0, feedLimit);
    const topNowShownN = filteredView ? 0 : latestList.filter(a => topNowSet.has(a.link || a)).length;
    useEffect(() => { if (DEBUG && typeof window !== 'undefined') { window.__dbg = window.__dbg || {}; window.__dbg.layout = { cat, forMe: forMeShown.length, alsoMoving: alsoMovingShown.length, latest: latestAll.length, topNow: topNowShownN, dropped: layout.dropped.length }; } }, [layout, cat]);
    // R49 H2 (phone category pages): rows older than the last visit wait under one "Earlier" row.
    const [showOlder, setShowOlder] = useState(false);
    const cut = phoneW && !homeMain && !filteredView ? splitSeen(latestList.slice(topNowShownN)) : null;
    const loadMoreNode = latestAll.length > feedLimit
      ? <button className="feed-load-more" onClick={() => setFeedLimit(n => n + 20)}>Load more</button>
      : null;
    const forMeNode = forMeShown.length ? <Suspense fallback={null}><ForYouLane rows={forMeShown} onRead={onRead} formatDate={fmtDate}/></Suspense> : null;
    // C4: Energy-only "Prices" tiles, placed between Top Headlines and For Me (lazy chunk, no new fetch)
    const pricesNode = cat === 'bloom' && !activeKw && !activeSrc && !search ? <Suspense fallback={null}><EnergyPrices/></Suspense> : null;
    const alsoMovingNode = alsoMovingShown.length ? <Suspense fallback={null}><AlsoMoving rows={alsoMovingShown} onRead={onRead} formatDate={fmtDate}/></Suspense> : null;

    // X3c (V6): the COVERAGE-GAP fetch is removed — it only fed State of Play's gap rows, which no
    // longer render. (The "All top stories" page keeps its own gap logic.)

    // L3: cross-category Connections bridges for the rail, computed HERE (not inside the
    // Sidebar) so the one-story-once used-keys set is built ONCE and shared across every
    // module. Home shows the top bridges overall; a category page shows bridges involving
    // that category. Promo-filtered (K3).
    const railConnCandidates = useMemo(() => {
      const flat = Object.entries(arts).flatMap(([c, list]) => (list || []).map(a => ({ ...a, cat: a.cat || c }))).filter(a => !isPromoItem(a));
      const all = findConnections(flat, { kw: DEFAULT_KW, max: 12, catLabel: c => (CATS[c]?.label) || c });
      return isHome ? all : all.filter(x => x.categories.includes(cat));
    }, [arts, cat, isHome]);
    // L3 one-story-once: fill ONE shared used-keys set in priority order — the feed column
    // (Top Stories → State of Play → Houston → the numbered feed) first, then the rail
    // (Connections → Across). A story that qualifies for several lands in the top-priority
    // one and is suppressed below it. (railDedup.js is unit-tested in railDedup.test.mjs.)
    const { railConnections } = useMemo(() => {
      // X3a: the shared used-key set is built by the pure composeUsedSet() — the feed column's
      // placed surfaces + the deduped feed — so the rail excludes everything the column placed.
      const used = composeUsedSet({ placed: [topStoryKeys, catBreakingKeys, forMeKeys, houstonKeys], dedupedFeed, storyKey });
      // W5: Connections is the single cross-category surface (Across MyNewsHub retired).
      const railConnections = claimConnections(railConnCandidates, used, storyKey).slice(0, 3);
      return { railConnections };
    }, [topStoryKeys, catBreakingKeys, forMeKeys, houstonKeys, dedupedFeed, railConnCandidates]);
    // W7: "Across MyNewsHub" is still LOADING while any of its source categories is fetching. While
    // loading we reserve a floor so the streaming sections (0->N) do not shove the rail; once this is
    // false the module is KNOWN and sizes to content (and renders nothing if it resolved empty).
    // AV.2 J1c: acrossLoading removed with the retired Across MyNewsHub block.

    // K5: Following — sidebar module on General. It now shows FOLLOWED TOPICS only;
    // followed TEAMS live as pinned chips on the Sports page (the my-teams ribbon) and
    // are no longer duplicated here. Collapsed by default to "Following · N" (state
    // remembered), and the whole module is HIDDEN when N = 0. Add still adds teams or
    // topics (teams route to Sports). Topic follow also works from Customize.
    const followingCount = myTopics.length;
    const followingModule = (isHome && followingCount > 0) ? (
      <div className="sidebar-section sb-following">
        <button className="sidebar-sec-collapse" onClick={()=>setFollowingOpen(o=>{const n=!o;sv('followingOpen',n);return n;})} aria-expanded={followingOpen}>
          <span className="sidebar-sec-label">Following · {followingCount}</span>
          <ChevronDown size={13} aria-hidden="true" style={{transform:followingOpen?'none':'rotate(-90deg)',transition:'transform .15s',color:'var(--text4)'}}/>
        </button>
        {followingOpen && (
          <div className="following-chips">
            {myTopics.map((t, i) => (
              <span key={`tp-${i}`} className="following-chip">
                <button type="button" className="following-chip-main" onClick={()=>navigate('general','topic',teamSlug(t))}>
                  <span className="following-chip-name">{t}</span>
                </button>
                <button type="button" className="following-chip-x" onClick={()=>toggleTopic(t)} aria-label={`Unfollow ${t}`}><XIcon size={16} aria-hidden="true"/></button>
              </span>
            ))}
            <div className="follow-add-wrap">
              <button className="following-add-btn" onClick={()=>setShowFollowAdd(v=>!v)} aria-expanded={showFollowAdd}>+ Add</button>
              {showFollowAdd && (
                <FollowAdd
                  isFollowingTeam={t => isTeamFollowed(t.name, t.league)}
                  isTopicFollowed={isTopicFollowed}
                  onAddTeam={t => followTeam(t.name, t.league)}
                  onAddTopic={topic => toggleTopic(topic)}
                  onClose={() => setShowFollowAdd(false)}/>
              )}
            </div>
          </div>
        )}
      </div>
    ) : null;

    return (
      <div className="page">
        {/* AV.2 A5 (D8): Home's scores strip is the first row under the nav — same place as Sports. */}
        {isHome && !activeKw && !activeSrc && !search && (
          <div className="topbar-scores home-scores-band">
            <ActiveScoresBar favTeams={[...teams, ...myTeams.map(t=>({match:t.name, league:t.league}))]} onGoToSports={() => navigate('sports')}/>
          </div>
        )}
        {/* R63-1: zero-height anchor. On Home it sits under the page header row — below the scores strip and the Today rings. */}
        {!homeMain && newPill}
        {homeMain && phoneW && <TodayStrip cats={CATS} onRead={onRead} onJumpNew={scrollToFirstNew} input={{ arts, cats: CATS, breaking: breakingItems, exclude: briefingExclude || BRIEFING_EXCLUDE_CATS, since: sinceInfo, nextAt: (lastUpdated[cat] || Date.now()) + RETURN_REFRESH_MS }}/>}
        {/* Following row relocated into the sidebar (Pass K item 3) — see
            `followingModule` passed to <Sidebar/> below. */}
        {/* Welcome/onboarding banner removed (Pass H item 1): it wasn't driving
            meaningful onboarding value and kept reappearing. */}

        {/* Desktop: main column + sidebar run together from the very top of the
            content (68/32), so Top Stories sits inside the 68% column, not full-width. */}
        <div className="page-grid has-sop-hoist">
          <div className={`feed-col${homeMain ? ' home-feed' : ''}`}>

        {/* ══ T1 HOME MAIN COLUMN ══ Explicit DOM order == visual order (no CSS `order`).
            Desktop (≥1101): Breaking → Top Stories → Top now → For you → Also moving → Latest
            (Developing + Trending live in the rail). Narrow (<1101): Breaking → Top Stories →
            Developing(3) → Trending(3) → For you → Top now → Also moving → Latest. */}
        {homeMain && (() => {
          const header = (<>
            <div className="page-header-row phr-desktop home-util">
              <span className="page-header" data-cat={cat}>
                {cc.label}
                <span className="home-util-upd"><LastUpdated timestamp={lastUpdated[cat]} onRefresh={() => { loadCat(cat); refreshVoiceSignals(cat); }}/></span>
              </span>
              <div className="home-util-actions">
                {sinceChip(phoneW)}
                <ListenButton target={'page:' + cat}/>
                <button className="page-customize-btn" aria-label="Customize" title="Customize" onClick={()=>openCustomize('sources',cat)}><IconGear/></button>
              </div>
            </div>{newPill}</>
          );
          /* X3b: the in-column "Markets moving" banner is removed — the status-strip ticker already
             shows the move, and the hero keeps its inline market chip. Breaking is just the strip. */
          // A2: the main-column Breaking strip is gone — Top Headlines (rail on wide, after Top Stories on narrow).
          const topHeadlinesNarrow = <TopHeadlines rows={topHeadlines} onRead={onRead} compact pendingCount={thPending} onShowPending={() => setThBump(b => b + 1)}/>;
          const threadRelated = <ThreadRelated threads={threadsT} onRead={onRead}/>; // R57
          const topStories = (topStoriesCommitted || !isLoading) && topStoriesShown.length
            ? <TopOfHourStrip catLead={catLead} arts={arts} onRead={onRead} stories={topStoriesShown} pageCat={null} kwFor={kwMatch} onFull={setPerspArticle}/>
            : (isLoading ? <div className="toh-reserve" aria-hidden="true"/> : null);
          const trending = <Suspense fallback={null}><TrendingV2Section onOpenTopic={(t) => { try { setSearch && setSearch(t.term); window.scrollTo({ top: 0 }); } catch {} }} articles={activeFilteredItems} interests={interests} onFollow={(t) => toggleTopic && toggleTopic(t.term)} onMute={onMuteInterest} onSeeAll={() => handleTabChange('trending')} onSetInterests={() => openCustomize && openCustomize('interests')} variant="strip" exclude={layout.used} keyOf={storyKey} laneCat={isHome ? null : cat}/></Suspense>;
          // AV.2 A3: For Me + Also Moving are RAIL modules (precomputed + composed above). On wide they
          // sit in railTop; on narrow they follow Latest in the stacked order.
          const forMe = forMeNode;
          const alsoMovingBlock = alsoMovingNode;
          const feedList = latestList;
          const split = rankV2 && topNowShownN > 0;
          const topNowCards = split ? feedList.slice(0, topNowShownN) : [];
          const latestCards = split ? feedList.slice(topNowShownN) : feedList;
          const card = (a, i, inLatest) => (
            <SnapshotCard key={a.link||i} a={a} meta={CATS[cat]||CATS.general} isSaved={isSavedFn(a)} onSave={onSave} onRead={onRead} onPerspectives={setPerspArticle} onAsk={setChatContext} formatDate={fmtDate} opinionLabel={opinionLabel(a)} hideImage={inLatest ? i>=3 : i>=3} lead={false} newSince={newSince.keys.has(a.link||a)} local={houstonLocalSignal(a) || /\b(louisville|kentucky)\b/i.test(a.title||'')}/>
          );
          const topNowBlock = topNowCards.length
            ? <div className="snap-feed home-topnow" data-no-swipe><span className="eyebrow feed-rank-eyebrow">Top now</span>{topNowCards.map((a,i)=>card(a,i,false))}</div>
            : null;
          let _grp = null;
          const latestBlock = latestCards.length
            ? <div className="snap-feed home-latest" data-no-swipe>{latestCards.map((a,i)=>{ const g=timeGroup(a.pubDate); const show=g&&g!==_grp; if(g)_grp=g; return <Fragment key={a.link||i}>{show&&<span className="eyebrow feed-rank-eyebrow feed-time-group">{g}</span>}{card(a,i,true)}{i===2 && <XPulse topic={cc?.label||cat} variant="feed"/>}</Fragment>; })}</div>
            : null;
          // W5: AcrossOutlets ("Across MyNewsHub") retired — Connections (the locked cross-category
          // component, in the rail) is the single cross-category surface now.
          // R65: on phone, Houston Local sits directly under Top Stories / Top Headlines (it used to be the
          // last thing on Home, after Load more, so on a phone it was never reached). iPad/desktop unchanged.
          const houston = <HoustonRow items={houstonItems} onRead={onRead} onAsk={setChatContext} formatDate={fmtDate} phoneTop={phoneW}/>;
          const tail = <>{latestBlock}{loadMoreNode}{phoneW ? null : houston}</>;
          const loadingFeed = isLoading && !feedItems.length;
          const emptyFeed = !loadingFeed && feedItems.length === 0;
          const feedCore = loadingFeed
            ? <div className="snap-feed hs-skel" data-no-swipe aria-busy="true" aria-label={`Loading ${cc.label}`}>{Array.from({length: Math.min(10, Math.max(4, Math.ceil((typeof window!=='undefined'?window.innerHeight:800)/160)))}).map((_,i)=>(<div key={i} className="snap-card snap-skel" data-card-tier="row" aria-hidden="true"><div className="snap-accent"/><div className="snap-skel-main"><div className="snap-skel-line l1"/><div className="snap-skel-line l2"/><div className="snap-skel-line l3"/></div><div className="snap-skel-thumb"/></div>))}</div>
            : emptyFeed
              ? <EmptyState message={lastUpdated&&lastUpdated[cat]?'Nothing new in the last 2 hours.':`Couldn't load ${cc.label}. Try refresh.`} actionLabel="Retry" onAction={()=>loadCat(cat)}/>
              : null;
          // DOM order below IS the visual order at each width (no CSS order tricks). Desktop puts
          // Top now before For you; narrow puts For you first (after the inlined Developing/Trending).
          if (feedCore) return isWide
            ? <>{header}{topStories}{threadRelated}{feedCore}</>
            : <>{header}{topStories}{threadRelated}{topHeadlinesNarrow}{feedCore}</>;
          // AV.2 A3: main column = header → Top Stories → Latest (Top now bucket first, then time
          // groups) → Load more. Narrow appends the stacked rail order: For Me → Also Moving → Trending
          // (Connections follows in the stacked sidebar).
          return isWide
            ? <>{header}{topStories}{threadRelated}{topNowBlock}{tail}</>
            : <>{header}{topStories}{threadRelated}{topHeadlinesNarrow}{phoneW ? houston : null}{topNowBlock}{tail}<div className="rail-stack">{pricesNode}{forMe}{alsoMovingBlock}{trending}</div></>;
        })()}


        {/* ── T2: ONE shared sub-topic chip row (Energy / AI & Tech / Pop Culture / Business &
            Markets), directly under the header and above Top Stories — the same ChipRow component
            on every category page. Markets routes to the full Markets page (FinancePage). ── */}
        {!homeMain && !activeKw && !activeSrc && !search && (() => {
          let cfg = null;
          if (isMergedBiz) cfg = { items: [{ key: 'all', label: 'All' }, { key: 'business', label: 'Business' }, { key: 'markets', label: 'Markets' }], active: bizFilter, onSelect: (k) => { if (k === 'markets') navigate('finance'); else if (k === 'business') navigate('business', 'business'); else navigate('business'); } };
          else if (cat === 'bloom') cfg = { items: EN_SUBTABS, active: enSubTab, onSelect: (k) => { setEnSubTab(k); window.scrollTo({ top: 0, behavior: 'instant' }); }, showIcons: SHOW_CHIP_ICONS };
          else if (cat === 'tech') cfg = { items: TECH_SUBTABS, active: tcSubTab, onSelect: (k) => { setTcSubTab(k); window.scrollTo({ top: 0, behavior: 'instant' }); }, showIcons: SHOW_CHIP_ICONS };
          else if (cat === 'popculture') cfg = { items: PC_SUBTABS, active: pcSubTab, onSelect: (k) => { setPcSubTab(k); window.scrollTo({ top: 0, behavior: 'instant' }); }, showIcons: SHOW_CHIP_ICONS };
          if (!cfg) return null;
          return <ChipRow items={cfg.items} active={cfg.active} onSelect={cfg.onSelect} showIcons={!!cfg.showIcons} ariaLabel={`${cc.label} sub-topics`} variant="tabs" />;
        })()}

        {/* AO5: SmartBrief "From your inbox" card on Energy (newsletter headlines link out; empty
            state is owner-only). Lazy; reads /api/discover mode=newsletters (server key only). */}
        {cat === 'bloom' && !activeKw && !activeSrc && !search && (
          <Suspense fallback={null}>
            <SmartBriefCard fetchNewsletters={fetchNewsletters} isOwner={!!signedIn} max={8}/>
          </Suspense>
        )}

        {/* U1: the dead Home Top Stories / Trending / For You / Houston shared paths (T1 moved Home
            into the home-main block; `isHome && !homeMain && !filters` can never be true) are removed
            here to offset the importance module's bytes. Category Top Stories follows. */}
        {/* Category pages: Top Stories — same TopOfHourStrip treatment as General
            (category tag overlaid on the image), so every category's hero is identical
            instead of the old headline-floating-below-a-plain-image grid (Pass: card
            consistency). Business, Energy, AI & Tech, Health, Pop Culture all route
            through here, so they unify together. */}
        {!activeKw && !activeSrc && !isHome && (
          catLead && (topStoriesCommitted || !isLoading)
            ? <TopOfHourStrip stories={topStoryItems} catLead={catLead} arts={arts} onRead={onRead} pageCat={cat} kwFor={kwMatch} onFull={setPerspArticle}/>
            : (isLoading && <div className="toh-reserve" aria-hidden="true"/>)
        )}
        {/* A2: narrow (<1101) — Top Headlines directly after Top Stories (≤5, Show more). Wide = rail top. */}
        {!homeMain && !isWide && !activeKw && !activeSrc && !search && (
          <TopHeadlines rows={topHeadlines} onRead={onRead} compact pendingCount={thPending} onShowPending={() => setThBump(b => b + 1)}/>
        )}

        {/* X3c (V6): the hoisted State-of-Play copy is removed — category pages no longer render it. */}

        {/* Pop Culture sub-tabs → shared ChipRow (T2). Home Trending / For You / Houston render in the
            home-main block; their dead shared paths were removed (U1). */}

            {!homeMain && <div className="page-header-row phr-desktop">
              <span className="page-header" data-cat={cat} style={{fontFamily:'var(--font-sans)'}}>
                {cc.label}
                {/* D6: per-page refresh — always present (shows "Refresh" before the first stamp). */}
                <span style={{marginLeft:'10px'}}><LastUpdated timestamp={lastUpdated[cat]} onRefresh={() => { loadCat(cat); refreshVoiceSignals(cat); }}/></span>
              </span>
              <div style={{display:'flex',alignItems:'center',gap:'10px'}}>
                {sinceChip()}
                {(() => {
                  // R21 (b): "unavailable" counts DOWN + STALE only — a quiet source (Watcher Guru) is not down.
                  const down = unavailableCount(srcRows);
                  return down>0 ? <button className="feed-degraded" title="Some sources failed to load — tap for details" onClick={()=>setSrcSheet(true)}>{down} source{down===1?'':'s'} unavailable</button> : null;
                })()}
                <ListenButton target={'page:' + cat}/>
                <button className="page-customize-btn" aria-label="Customize" title="Customize" onClick={()=>openCustomize('sources',cat)}><IconGear/></button>
              </div>
            </div>}
            {/* AQ2: source-health sheet (lazy) — opened by the "N unavailable" pill. */}
            {srcSheet && <Suspense fallback={null}><SourceHealthSheet sources={srcRows} onClose={()=>setSrcSheet(false)} onRetryAll={()=>{ retryAll(); setSrcSheet(false); }} onRetrySource={(s)=>{ retrySource(s); }}/></Suspense>}
            {/* Energy sub-category pills moved to the top of the page (Pass J item 8) —
                see the block at the start of the feed column. */}
            {cat === 'bloom' && enSubTab !== 'all' && !activeKw && !activeSrc && !search && (
              <div className="sport-hub-banner" style={{background:'linear-gradient(135deg,var(--accent) 0%,var(--accent) 100%)'}}>
                <div className="sport-hub-inner">
                  <div>
                    <div className="team-hub-title">{EN_SUBTABS.find(t=>t.key===enSubTab)?.label || enSubTab}</div>
                    <div className="team-hub-count">Energy</div>
                  </div>
                  <button className="team-hub-back" onClick={()=>setEnSubTab('all')}>← All Energy</button>
                </div>
              </div>
            )}
            {/* Active search banner — shows result count + clear button */}
            {search && (
              <div className="search-results-banner">
                <span className="search-results-text">
                  {feedItems.length > 0
                    ? <>Matching <em style={{fontStyle:'normal',fontWeight:700}}>"{search}"</em> — including web sources below</>
                    : <>No results for "<strong>{search}</strong>" — showing web results below</>}
                </span>
                <button className="search-results-clear" onClick={()=>setSearch('')}><XIcon size={12} aria-hidden="true"/> Clear</button>
              </div>
            )}
            {(activeKw||activeSrc)&&(
              <div className="sticky-filter active-filter-row">
                {activeKw&&<span className="active-filter-chip">{activeKw}<button className="active-filter-x" onClick={()=>setActiveKw(null)} aria-label="Clear keyword filter"><XIcon size={13} aria-hidden="true"/></button></span>}
                {activeSrc&&<span className="active-filter-chip">{activeSrc}<button className="active-filter-x" onClick={()=>setActiveSrc(null)} aria-label="Clear source filter"><XIcon size={13} aria-hidden="true"/></button></span>}
              </div>
            )}
            {!homeMain && (isLoading&&!feedItems.length
              ?<div className="snap-feed" data-no-swipe aria-busy="true" aria-label={`Loading ${cc.label}`}>
                  {/* Q4: skeleton count = the rows expected to fill the viewport (~160px each),
                      not a fixed 6, so the loading state covers the first screen and the
                      skeleton->content swap shifts nothing above the fold. */}
                  {Array.from({length: Math.min(12, Math.max(4, Math.ceil((typeof window!=='undefined'?window.innerHeight:800)/160)))}).map((_,i)=>(
                    <div key={i} className="snap-card snap-skel" data-card-tier="row" aria-hidden="true">
                      <div className="snap-accent"/>
                      <div className="snap-skel-main">
                        <div className="snap-skel-line" style={{width:'30%',height:'11px'}}/>
                        <div className="snap-skel-line" style={{width:'96%',height:'17px',marginTop:'10px'}}/>
                        <div className="snap-skel-line" style={{width:'78%',height:'17px'}}/>
                        <div className="snap-skel-line" style={{width:'100%',height:'12px',marginTop:'12px'}}/>
                        <div className="snap-skel-line" style={{width:'55%',height:'12px'}}/>
                      </div>
                      <div className="snap-skel-thumb"/>
                    </div>
                  ))}
                 </div>
              :feedItems.length===0
                ?<EmptyState
                   message={activeKw||activeSrc?'No stories match this filter.':search?`No results for "${search}".`:(lastUpdated&&lastUpdated[cat]?'Nothing new in the last 2 hours.':`Couldn't load ${cc.label}. Try refresh.`)}
                   actionLabel={activeKw?'Clear filter':activeSrc?'Clear filter':search?null:'Retry'}
                   onAction={activeKw?()=>setActiveKw(null):activeSrc?()=>setActiveSrc(null):search?null:()=>loadCat(cat)}/>
                :<div className={`snap-feed${['business','bloom','tech','popculture'].includes(cat)?' snap-feed-divided':''}`} data-no-swipe>
                  {/* D5 fix 3: Business/Energy/AI&Tech/Pop Culture carry the divided-list
                      treatment on desktop secondary rows; the lead stays a prominent card. */}
                  {/* AI & Tech only: optional GitHub street signal, click-to-load (3c). */}
                  {cat==='tech' && !activeKw && !activeSrc && !search && <GithubSignal/>}
                  {/* K2: the mobile category header + State of Play are DECOUPLED from the
                      feed lead — rendered once here, before the rows, so they appear with or
                      without a lead (and even when the feed is empty). The feed itself has NO
                      lead card now: Top Stories (above) is the single hero per page, and the
                      article that used to be the feed lead is simply the first normal row. */}
                  {!activeKw && !activeSrc && !search && (
                    <div className="page-header-row phr-mobile">
                      <span className="page-header" data-cat={cat} style={{fontFamily:'var(--font-sans)'}}>
                        {cc.label}
                        <span style={{marginLeft:'10px'}}><LastUpdated timestamp={lastUpdated[cat]} onRefresh={() => loadCat(cat)}/></span>
                      </span>
                      <div className="phr-actions">
                      {sinceChip(1)}
                      <ListenButton target={'page:' + cat}/>
                      <button className="page-customize-btn" aria-label="Customize" title="Customize" onClick={()=>openCustomize('sources',cat)}><IconGear/></button>
                      </div>
                    </div>
                  )}
                  {/* X3c (V6): the phone State-of-Play copy is removed too. */}
                  {/* AG2: "Right now across outlets" glance — at a glance, what each top outlet leads
                      with. Lazy; only on the main category view (not keyword/source/search). */}
                  {/* W5: AcrossOutlets retired here too — see Connections in the rail. */}
                  {(()=>{ const topNowN = topNowShownN; const feedList = cut ? [...latestList.slice(0, topNowN), ...cut[0], ...(showOlder ? cut[1] : [])] : latestList; let _lastGrp=null; return feedList.map((a,i)=>{
                    const showSplit = !activeKw && !activeSrc && !search && rankV2 && topNowN > 0;
                    // AQ10.3: break the Latest wall with coarse time-group dividers. Only within the
                    // Latest flow (after Top now); the first Latest row sits under the "Latest" label,
                    // so a divider shows only when the group CHANGES below it.
                    const inLatest = !showSplit || i>=topNowN;
                    const grp = inLatest ? timeGroup(a.pubDate) : null;
                    const showGrp = grp && grp!==_lastGrp;
                    if (inLatest && grp) _lastGrp = grp;
                    return (
                    <Fragment key={a.link||i}>
                      {showSplit && i===0 && <span className="eyebrow feed-rank-eyebrow">Top now</span>}
                      {cut && showOlder && i===topNowN+cut[0].length && <CaughtUp label={newSince.label || sinceLabel()} n={cut[1].length} open/>}
                      {/* AV.2 A3: Also Moving moved to the rail; after the Top now bucket the time groups
                          ("Last hour" / "Earlier today" / "Yesterday") label the Latest stream. */}
                      {showGrp && <span className="eyebrow feed-rank-eyebrow feed-time-group">{grp}</span>}
                      <SnapshotCard a={a} meta={CATS[cat]||CATS.general} isSaved={isSavedFn(a)} onSave={onSave} onRead={onRead} onPerspectives={setPerspArticle} onAsk={setChatContext} formatDate={fmtDate} opinionLabel={opinionLabel(a)} hideImage={i>=3} lead={false} newSince={newSince.keys.has(a.link||a)} local={houstonLocalSignal(a) || /\b(louisville|kentucky)\b/i.test(a.title||'')}/>
                      {i===2 && <XPulse topic={cc?.label||cat} variant="feed"/>}
                    </Fragment>
                    );
                  }); })()}
                  {cut && !showOlder && <CaughtUp label={newSince.label || sinceLabel()} n={cut[1].length + latestAll.length - latestList.length} onOpen={()=>setShowOlder(true)}/>}
                  {!activeKw && !activeSrc && !search && (!cut || showOlder) && loadMoreNode}
                 </div>
            )}
            {/* AV.2 A3: NARROW (<1101) stacked rail order after Latest: For Me → Also Moving → Trending
                (Connections follows in the stacked sidebar). On wide these live in railTop. */}
            {!homeMain && !isWide && !activeKw && !activeSrc && !search && (
              <div className="rail-stack">
                {pricesNode}
                {forMeNode}
                {alsoMovingNode}
            <Suspense fallback={null}>
              <TrendingV2Section onOpenTopic={(t) => { try { setSearch && setSearch(t.term); window.scrollTo({ top: 0 }); } catch {} }} articles={activeFilteredItems} interests={interests} onFollow={(t)=>toggleTopic&&toggleTopic(t.term)} onMute={onMuteInterest} onSeeAll={()=>handleTabChange('trending')} onSetInterests={()=>openCustomize&&openCustomize('interests')} variant="strip" exclude={layout.used} keyOf={storyKey} laneCat={isHome ? null : cat}/>
            </Suspense>
              </div>
            )}

            {/* Pop culture sub-tab web results */}
            {cat === 'popculture' && pcSubTab !== 'all' && (pcWebResults.length > 0 || pcWebLoading) && (
              <div className="web-fallback">
                <div className="rail-label" style={{margin:'24px 0 12px'}}>From the Web</div>
                {pcWebLoading && <div style={{fontSize:'var(--fs-meta)',color:'var(--text3)',fontStyle:'italic',padding:'10px 0'}}>Searching the web…</div>}
                {pcWebResults.map((r,i) => (
                  <a key={i} data-card-tier="row" className="web-result" href={r.link} target="_blank" rel="noreferrer">
                    <div className="web-result-title">{cleanTitle(r.title, r.source)}</div>
                    {r.desc && <div className="web-result-desc">{r.desc.slice(0,160)}</div>}
                    <div className="web-result-src">{r.source}{r.pubDate && <span className="web-result-date"> · {fmtDate(r.pubDate)}</span>}</div>
                  </a>
                ))}
              </div>
            )}

            {/* Energy sub-tab web results */}
            {cat === 'bloom' && enSubTab !== 'all' && (enWebResults.length > 0 || enWebLoading) && (
              <div className="web-fallback">
                <div className="rail-label" style={{margin:'24px 0 12px'}}>From the Web</div>
                {enWebLoading && <div style={{fontSize:'var(--fs-meta)',color:'var(--text3)',fontStyle:'italic',padding:'10px 0'}}>Searching the web…</div>}
                {enWebResults.map((r,i) => (
                  <a key={i} data-card-tier="row" className="web-result" href={r.link} target="_blank" rel="noreferrer">
                    <div className="web-result-title">{cleanTitle(r.title, r.source)}</div>
                    {r.desc && <div className="web-result-desc">{r.desc.slice(0,160)}</div>}
                    <div className="web-result-src">{r.source}{r.pubDate && <span className="web-result-date"> · {fmtDate(r.pubDate)}</span>}</div>
                  </a>
                ))}
              </div>
            )}

            {/* v26: Web search fallback when searching with thin internal results */}
            {search && (webResults.length > 0 || webLoading) && (
              <div className="web-fallback">
                <div className="rail-label" style={{margin:'24px 0 12px'}}>From the Web</div>
                {webLoading && <div style={{fontSize:'var(--fs-meta)',color:'var(--text3)',fontStyle:'italic',padding:'10px 0'}}>Searching the web…</div>}
                {webResults.filter(r => !isPromoItem(r)).map((r,i) => ( /* K3 */
                  <a key={i} data-card-tier="row" className="web-result" href={r.link} target="_blank" rel="noreferrer">
                    <div className="web-result-title">{cleanTitle(r.title, r.source)}</div>
                    {r.desc && <div className="web-result-desc">{r.desc.slice(0, 160)}</div>}
                    <div className="web-result-src">
                      {r.source}
                      {r.pubDate && <span className="web-result-date"> · {fmtDate(r.pubDate)}</span>}
                    </div>
                  </a>
                ))}
              </div>
            )}

            {/* v26: Source recommendations when searching */}
            {search && sourceRecs.length > 0 && (
              <div className="source-recs">
                <div className="rail-label" style={{margin:'20px 0 10px'}}>Add a source for "{search}"</div>
                <div className="source-rec-list">
                  {sourceRecs.map((s,i) => (
                    <button key={i} className="source-rec-btn" onClick={()=>{
                      setFeeds(prev => {
                        const next = JSON.parse(JSON.stringify(prev));
                        if (!next[s.cat]) next[s.cat] = [];
                        if (!next[s.cat].some(f => f.url === s.url)) {
                          next[s.cat].push({name: s.name, url: s.url, on: true});
                        }
                        sv('feeds', next);
                        return next;
                      });
                    }}>
                      + Add {s.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* v38: More from this source — web results when source filter is active */}
            {activeSrc && (srcWebResults.length > 0 || srcWebLoading) && (
              <div className="web-fallback">
                <div className="rail-label" style={{margin:'24px 0 12px'}}>More from {activeSrc}</div>
                {srcWebLoading && <div style={{fontSize:'var(--fs-meta)',color:'var(--text3)',fontStyle:'italic',padding:'10px 0'}}>Searching the web…</div>}
                {srcWebResults.map((r,i) => (
                  <a key={i} data-card-tier="row" className="web-result" href={r.link} target="_blank" rel="noreferrer">
                    <div className="web-result-title">{cleanTitle(r.title, r.source)}</div>
                    {r.desc && <div className="web-result-desc">{r.desc.slice(0,160)}</div>}
                    <div className="web-result-src">{r.source}{r.pubDate && <span className="web-result-date"> · {fmtDate(r.pubDate)}</span>}</div>
                  </a>
                ))}
              </div>
            )}

            {/* v20: Topics chips mirrored at bottom of feed — mid-scroll filter access.
                N7a: render only AFTER the feed has committed (not during the skeleton→content
                swap). The loading skeleton is sized for a full first screen but the first real
                batch is often shorter, so the feed column shrinks on swap; rendering the chips
                before that settles let them ride the shrink and shift. (They sit at the feed
                tail, so waiting costs nothing the reader sees.) */}
            {catKws.length > 0 && !activeKw && !isLoading && (
              <div className="bottom-topics">
                <div className="bottom-topics-label">Filter by topic</div>
                <div className="bottom-topics-chips">
                  {catKws.map((k, i) => (
                    <span key={i}
                      className="kw-chip"
                      onClick={()=>{setActiveKw(k); window.scrollTo({top:0, behavior:'smooth'});}}>
                      {k}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Across MyNewsHub moved up — it now renders right after State of Play
                (Pass H item 6, see <AcrossHub> above), not at the page bottom. */}

            <SocialFollows cat={cat} social={social}/>
            <SourceFooter cat={cat} feeds={feeds} arts={arts}/>
          </div>{/* /feed-col */}
          <Sidebar cat={cat} hideSopMobile voicesNode={voicesStripFor(cat)} arts={arts} kw={kw} health={health} onAsk={setChatContext}
            activeKw={activeKw} setActiveKw={k=>{setActiveKw(k);setActiveSrc(null);}}
            activeSource={activeSrc} setActiveSource={s=>{setActiveSrc(s);setActiveKw(null);}}
            onRead={onRead}
            showScoreboard={cat==='sports'} recommended={recommended}
            favTeams={[...teams, ...myTeams.map(t=>({match:t.name, league:t.league}))]}
            onTopicOpen={label => navigate(cat, 'topic', teamSlug(label))}
            isTopicFollowed={isTopicFollowed} toggleTopic={toggleTopic}
            railTop={isWide && !activeKw && !activeSrc && !search ? (
              /* AV.2 A3: the right rail on Home AND every category page reads Top Headlines → For Me →
                 Also Moving → Trending → Connections (empty modules render nothing). Narrow screens
                 stack the same modules after Latest instead. */
              <>
                <TopHeadlines rows={topHeadlines} onRead={onRead} pendingCount={thPending} onShowPending={() => setThBump(b => b + 1)}/>
                {pricesNode}
                {forMeNode}
                {alsoMovingNode}
                <Suspense fallback={null}><TrendingV2Section onOpenTopic={(t) => { try { setSearch && setSearch(t.term); window.scrollTo({ top: 0 }); } catch {} }} articles={activeFilteredItems} interests={interests} onFollow={(t)=>toggleTopic&&toggleTopic(t.term)} onMute={onMuteInterest} onSeeAll={()=>handleTabChange('trending')} onSetInterests={()=>openCustomize&&openCustomize('interests')} variant="strip" exclude={layout.used} keyOf={storyKey} laneCat={isHome ? null : cat}/></Suspense>
              </>
            ) : null}
            formatDate={fmtDate}
            connItems={!activeKw && !activeSrc && !search ? railConnections : null}
            followingModule={followingModule}
            feeds={feeds} onToggleFeed={(c,name)=>setFeeds(prev=>{const next=JSON.parse(JSON.stringify(prev));const f=(next[c]||[]).find(x=>x.name===name);if(f){f.on=!f.on;sv('feeds',next);}return next;})}
            showBriefing={isHome} onOpenBriefing={() => handleTabChange('briefing')} briefingExcludeCats={briefingExclude}/>
        </div>{/* /page-grid */}
      </div>
    );
}

export default function App() {
  dbgRender('App'); // D8: ?debug=1 render counter (no-op when the flag is off)
  const [tab, setTab]           = useState(()=>parseRoute().category);
  useEffect(() => { if (DEBUG && typeof window !== 'undefined') (window.__dbg = window.__dbg || {}).activePage = tab; }, [tab]); // R31: the report's page
  const activeTabRef = useRef(tab); activeTabRef.current = tab; // AV.2 B7: allocate-by-need reads the CURRENT page inside loadCat
  const [subcat, setSubcat]     = useState(()=>parseRoute().subcategory); // URL-driven subcategory
  const [tertiary, setTertiary] = useState(()=>parseRoute().tertiary);    // URL-driven team (Tier 3)
  const [myTeams, setMyTeams]   = useState(()=>normalizeMyTeams(ld('myTeams', [])));  // followed teams {name,league,slug}
  // Persist the one-time normalization (migration) of any pre-existing duplicates.
  useEffect(() => { sv('myTeams', normalizeMyTeams(ld('myTeams', []))); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const toggleMyTeam = (t) => setMyTeams(prev => {
    // Key on teamSlug(name)+league, recomputed from the name — never a passed-in slug.
    const slug = teamSlug(t.name || ''); const league = t.league || '';
    const exists = prev.some(x => x.slug === slug && x.league === league);
    const next = exists
      ? prev.filter(x => !(x.slug === slug && x.league === league))
      : [...prev, { ...t, slug }];
    sv('myTeams', next); return next;
  });
  // My Topics — the same follow pattern generalized to ANY entity (ticker, company,
  // topic, trending pill). Stored as lowercase-keyed labels in localStorage.
  const [myTopics, setMyTopics] = useState(()=>ld('myTopics', []));       // ['nvidia','fed rate cuts', …]
  const isTopicFollowed = (label) => myTopics.some(x => x.toLowerCase() === String(label).toLowerCase());
  const toggleTopic = (label) => setMyTopics(prev => {
    const l = String(label).trim(); if (!l) return prev;
    const exists = prev.some(x => x.toLowerCase() === l.toLowerCase());
    const next = exists ? prev.filter(x => x.toLowerCase() !== l.toLowerCase()) : [...prev, l];
    sv('myTopics', next); return next;
  });
  const [search, setSearch]     = useState('');
  const [searchV2, setSearchV2] = useState(false); // AJ1: the elite full-search overlay
  const [dark, setDark]         = useState(()=>{
    // Respect the OS preference on first load (no saved choice yet); once the user
    // toggles, the saved value persists and overrides system (Pass L item 6).
    const saved = ld('dark', null);
    if (saved === true || saved === false) return saved;
    try { return !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches); } catch { return false; }
  });
  const [saved, setSaved]       = useState(()=>ld('saved',[]));
  const savedRef = useRef(saved); savedRef.current = saved;
  // R47: "Play saved" — every saved story in order (queue cap 20 applies in the engine's digest of 20).
  useEffect(() => registerSpeakable('page:saved', 'Saved', 'page', () => ({ title: 'Saved', max: 20,
    items: (savedRef.current || []).filter(a => a && a.title).map(a => ({ id: a.link || a.title, kind: 'story', text: `${a.title}.${a.source ? ` From ${a.source}.` : ''}` })) })), []);
  const [clicks, setClicks]     = useState(()=>ld('clicks',{}));
  const [readLinks, setReadLinks] = useState(()=>new Set(ld('readLinks',[])));
  const [readerArticle, setReaderArticle] = useState(null);
  const [chatContext, setChatContext] = useState(null);
  const [chatOpen, setChatOpen] = useState(false); // X6: launcher state lifted out of the FAB into the header icon / More sheet
  const [perspArticle, setPerspArticle] = useState(null);
  const [showAnalyze, setShowAnalyze] = useState(false);
  const [webResults, setWebResults] = useState([]);
  const [webLoading, setWebLoading] = useState(false);
  const [sourceRecs, setSourceRecs] = useState([]);
  const [kw, setKw]             = useState(()=>ld('kw',DEFAULT_KW));
  const [alerts, setAlerts]     = useState(()=>ld('alerts',['Texans','Astros','Kentucky','Clemson','ERCOT','Bloom Energy','fuel cell','hurricane','earthquake','breaking']));
  const [feeds, setFeeds]       = useState(()=>{
    const saved = ld('feeds', null);
    if (saved == null) return DEFAULT_FEEDS;              // fresh browser — already Z2-tagged
    if (ld('feedsMigV', 0) >= FEEDS_MIG_V) return dropRemovedFeeds(saved);  // migrated already; respect later user edits (R60: minus removed feeds)
    // AF1: Z2 (category moves) then AE (add-only new defaults + de-dup) — chained, both idempotent.
    const z2 = migrateFeedsZ2(saved);
    const ae = migrateFeedsAE(z2.feeds, DEFAULT_FEEDS);
    try { sv('feeds', ae.feeds); sv('feedsMigV', FEEDS_MIG_V); sv('feedsAEAdded', ae.added); } catch {}
    if (DEBUG && typeof console !== 'undefined') console.log('[feedsMigrationAE] applied; added:', ae.added, 'z2 moved:', z2.changed);
    return dropRemovedFeeds(ae.feeds);
  });
  // AH2: after first paint, lazily patch saved feeds with the dead-feed fallbacks (idempotent; the
  // patch module is in its own lazy chunk, out of the initial bundle). Applies the next refresh.
  useEffect(() => {
    import('./modules/feeds-migrate/ah').then(m => setFeeds(prev => {
      const r = m.migrateFeedsAH(prev, DEFAULT_FEEDS);
      if (r.changed) { try { sv('feeds', r.feeds); } catch {} return r.feeds; }
      return prev;
    })).catch(() => {});
    // R26: booth-verified feed URL changes + Axios Markets removal, patched onto SAVED feeds by name
    import('./modules/feeds-migrate/r26').then(m => setFeeds(prev => {
      const r = m.migrateFeedsR26(prev, DEFAULT_FEEDS);
      if (r.changed) { try { sv('feeds', r.feeds); } catch {} return r.feeds; }
      return prev;
    })).catch(() => {});
  }, []);
  // AF2.2: "Show alternative perspective" — default ON. When off, items from `alt` sources
  // (Daily Wire / ZeroHedge / Watcher Guru) are hidden on every page/band. Stored with prefs.
  const [showAlt, setShowAlt] = useState(() => ld('showAlt', true));
  const toggleShowAlt = useCallback(() => setShowAlt(v => { const n = !v; try { sv('showAlt', n); } catch {} return n; }), []);
  // ── FOLLOW-A-SOURCE-FROM-FEED (Pass G item 7) ───────────────────────────────
  // "Followed" = present and enabled in any category's feed list (the same list
  // Customize manages). followSource enables an existing entry or, if the source
  // is new (e.g. a Coverage Gap outlet), appends it to the active tab's list.
  const isSourceFollowed = useCallback((name) => {
    if (!name) return true;
    const n = name.trim().toLowerCase();
    return Object.values(feeds || {}).some(list =>
      (list || []).some(f => f.on && (f.name || '').trim().toLowerCase() === n));
  }, [feeds]);
  const followSource = useCallback((name, url = '') => {
    if (!name) return;
    const n = name.trim().toLowerCase();
    setFeeds(prev => {
      const next = JSON.parse(JSON.stringify(prev || {}));
      let found = false;
      for (const c of Object.keys(next)) {
        for (const f of (next[c] || [])) {
          if ((f.name || '').trim().toLowerCase() === n) { f.on = true; found = true; }
        }
      }
      if (!found) {
        const cat = tab || 'general';
        if (!next[cat]) next[cat] = [];
        next[cat].push({ name, url: url || SOURCE_URLS[name] || '', on: true, tier: 'reported' });
      }
      sv('feeds', next);
      return next;
    });
  }, [tab]);
  // AQ9.5: de-duplicate the "+ Follow" chip. Each source shows a persistent chip on its
  // FIRST row on screen; later rows reveal it on hover. A chip claims "first" by its useId
  // (register-in-render, release-on-unmount) so re-renders of one row never move the claim,
  // and a source that scrolls off frees it for the next first row.
  const _followClaims = useRef(new Map());
  const claimFollowFirst = useCallback((name, id) => {
    if (!name || !id) return false;
    const k = name.trim().toLowerCase(); const m = _followClaims.current;
    const cur = m.get(k); if (cur === undefined) { m.set(k, id); return true; }
    return cur === id;
  }, []);
  const releaseFollowFirst = useCallback((name, id) => {
    if (!name || !id) return;
    const k = name.trim().toLowerCase(); const m = _followClaims.current;
    if (m.get(k) === id) m.delete(k);
  }, []);
  const [urgent, setUrgent]     = useState(()=>ld('urgent',DEFAULT_URGENT));
  const [watchlist, setWatchlist]= useState(()=>ld('watchlist',DEFAULT_WATCHLIST));
  // v23: customizable favorite teams. Defaults to DEFAULT_TEAMS; user can add/remove via Customize.
  const [teams, setTeams]       = useState(()=>ld('teams', DEFAULT_TEAMS));
  // Removal tombstones: canonical keys (slug|league) of teams the user explicitly
  // unfollowed. They persist AND sync, and are subtracted from any pulled cloud
  // profile, so an old cloud copy that still holds a removed default can never
  // resurrect it on sign-in. Re-following a team clears its tombstone.
  const [removedTeams, setRemovedTeams] = useState(()=>ld('removedTeams', []));
  const tombstone = useMemo(() => new Set(removedTeams || []), [removedTeams]);
  // ONE source of truth for "followed teams" (the pill ribbon + Home Following row):
  // union of the seeded favorites (teams) and explicit follows (myTeams), deduped on
  // teamSlug(name)+leagueKey, seeded-defaults first then myTeams-only appended, minus
  // any tombstoned (removed) teams. The 7 seeded defaults read as "followed".
  const followedTeams = useMemo(() => {
    const seen = new Set(), out = [];
    const push = (name, lg, extra) => {
      if (!name) return;
      const lk = leagueKey(lg), slug = teamSlug(name), key = `${slug}|${lk}`;
      if (seen.has(key) || tombstone.has(key)) return; seen.add(key);
      out.push({ name, team: name, league: lk, slug, match: (extra && extra.match) || name, emoji: (extra && extra.emoji) || '', espnUrl: extra && extra.espnUrl, teamUrl: extra && extra.teamUrl });
    };
    (teams || []).forEach(t => push(t.team || t.name, t.league, t));
    (myTeams || []).forEach(t => push(t.name, t.league));
    return out;
  }, [teams, myTeams, tombstone]);
  const isTeamFollowed = (name, lg) => { const lk = leagueKey(lg), s = teamSlug(name || ''); return followedTeams.some(t => t.slug === s && t.league === lk); };
  // Follow adds to the explicit myTeams store and clears any tombstone; unfollow removes
  // from BOTH stores and ADDS a tombstone so it cannot re-appear (local seed or cloud).
  const followTeam = (name, lg) => {
    const key = teamKeyOf(name, lg);
    setRemovedTeams(prev => { const n = prev.filter(k => k !== key); sv('removedTeams', n); return n; });
    toggleMyTeam({ name, league: leagueKey(lg) });
  };
  const unfollowTeam = (entry) => {
    const lk = leagueKey(entry.league), slug = teamSlug(entry.name || entry.team || ''), key = `${slug}|${lk}`;
    setRemovedTeams(prev => prev.includes(key) ? prev : (() => { const n = [...prev, key]; sv('removedTeams', n); return n; })());
    setMyTeams(prev => { const n = prev.filter(x => !(teamSlug(x.name) === slug && leagueKey(x.league) === lk)); sv('myTeams', n); return n; });
    setTeams(prev => { const n = prev.filter(x => !(teamSlug(x.team || x.name) === slug && leagueKey(x.league) === lk)); sv('teams', n); return n; });
  };
  // E1: Voices — people/orgs/teams whose cross-platform posts we flag. Persisted +
  // synced; voiceTombstones mirror removedTeams so a removed voice can't be resurrected
  // by an older cloud profile. A voice of type 'team' LINKS to the followedTeams entity
  // (by name/slug) — we never keep a second team list here.
  const [voices, setVoices] = useState(() => ld('voices', []));
  const [voiceTombstones, setVoiceTombstones] = useState(() => ld('voiceTombstones', []));
  const addOrUpdateVoice = useCallback((partial) => {
    const v = partial.id && partial.handles !== undefined && partial.name ? partial : makeVoice(partial);
    setVoiceTombstones(prev => { const n = clearTombstone(prev, v.id); sv('voiceTombstones', n); return n; });
    setVoices(prev => { const n = upsertVoice(prev, v); sv('voices', n); return n; });
  }, []);
  // AG5.2: Import from AetherHub — create CONFIRMED voices (handles set, confirmedBy:'aetherhub-import')
  // from the roster rows CB confirms. Batched so "Confirm all" is one update. Clears any tombstone.
  const importAetherVoices = useCallback((people) => {
    if (!people || !people.length) return;
    setVoices(prev => {
      let out = prev;
      for (const p of people) {
        const handles = p.platform === 'youtube' ? { youtube: p.handle } : { x: p.handle };
        const v = makeVoice({ type: p.type, name: p.name, category: p.category, handles, status: 'confirmed', confirmedAt: Date.now() });
        v.confirmedBy = 'aetherhub-import';
        out = upsertVoice(out, v);
      }
      sv('voices', out); return out;
    });
    setVoiceTombstones(prev => { let n = prev; for (const p of people) n = clearTombstone(n, voiceId(p.name, p.type)); sv('voiceTombstones', n); return n; });
  }, []);
  const removeVoiceById = useCallback((id) => {
    setVoices(prev => { const n = prev.filter(v => v.id !== id); sv('voices', n); return n; });
    setVoiceTombstones(prev => prev.includes(id) ? prev : (() => { const n = [...prev, id]; sv('voiceTombstones', n); return n; })());
  }, []);
  const reorderVoice = useCallback((id, dir) => {
    setVoices(prev => {
      const i = prev.findIndex(v => v.id === id); if (i < 0) return prev;
      const j = i + dir; if (j < 0 || j >= prev.length) return prev;
      const n = prev.slice(); const [m] = n.splice(i, 1); n.splice(j, 0, m);
      sv('voices', n); return n;
    });
  }, []);
  // E2: add+confirm discovery. resolveVoice ensures the voice exists (as unconfirmed) and
  // opens the modal; the server /api/voices-resolve returns per-platform candidates; the
  // user accepts per platform — only then is a handle stored (never a guess).
  const [voiceResolve, setVoiceResolve] = useState(null); // { voice, loading, data }
  const resolveVoiceFlow = useCallback(async (partial) => {
    const v = partial.id ? partial : makeVoice({ ...partial, status: partial.status || 'unconfirmed' });
    addOrUpdateVoice(v);
    setVoiceResolve({ voice: v, loading: true, data: null });
    try {
      const r = await fetchWithTimeout(`/api/signals?kind=voice-resolve&name=${encodeURIComponent(v.name)}&type=${encodeURIComponent(v.type)}`, 9000);
      const data = r.ok ? await r.json() : { enabled: false, note: `Discovery unavailable (HTTP ${r.status}).`, platforms: {} };
      setVoiceResolve(cur => cur && cur.voice.id === v.id ? { ...cur, loading: false, data } : cur);
    } catch (e) {
      setVoiceResolve(cur => cur && cur.voice.id === v.id ? { ...cur, loading: false, data: { enabled: false, note: 'Discovery unreachable — add handles manually.', platforms: {} } } : cur);
    }
  }, [addOrUpdateVoice]);
  // AC2: Voices SOURCE FINDER (Firecrawl). On-demand only (a tap — never on load/scroll). A
  // 7-day localStorage cache per (category, focus) and a 60s cooldown keep paid Firecrawl calls
  // rare; the server also caps calls and edge-caches. Candidates are unverified and never
  // auto-followed — "Add" hands one to the E2 confirm flow as a status:'seed' voice.
  const [voiceFinder, setVoiceFinder] = useState(null); // { category, focus, loading, data }
  const finderCooldownRef = useRef({}); // `${cat}|${focus}` -> last fetch ms
  // Thin shim — the cache/cooldown/fetch logic lives in the lazy ./modules/voices/finder module,
  // so it costs the initial bundle nothing and loads on the first tap.
  const findVoices = useCallback(async (opts = {}) => {
    const { runFinder } = await import('./modules/voices/finder');
    return runFinder({ ...opts, defaultCat: tab, voices, tombstones: voiceTombstones,
      ld, sv, fetchWithTimeout, cooldownRef: finderCooldownRef, setState: setVoiceFinder });
  }, [voices, voiceTombstones, tab]);
  // Add a finder candidate: close the sheet and open the E2 confirm flow on a NEW seed voice.
  const addFinderCandidate = useCallback((c) => {
    if (!c || !c.name) return;
    setVoiceFinder(null);
    resolveVoiceFlow({ name: c.name, type: c.type || 'person', category: c.category || tab, status: 'seed' });
  }, [resolveVoiceFlow, tab]);
  // E3: per-category Voices signals (tiles). Loads ONCE per category open (cached), and
  // only reloads when the page refresh runs (loadCat clears the cache entry). No polling.
  const [voiceSignals, setVoiceSignals] = useState({}); // { [cat]: {tiles,failures,loading,loaded} }
  const loadVoiceSignals = useCallback(async (cat, opts = {}) => {
    // Top-3 cap (E5 cost): only the first 3 confirmed voices per category (user's order)
    // drive the lanes. E3/E6: server lanes (search/YouTube/RSSHub) + the EXISTING Reddit
    // lane (/api/signals?kind=discussions) are auto; the EXISTING X lane (x-pulse) is
    // click-to-load only (opts.includeX). All tiles are ranked together and promo-filtered
    // (reusing isPromoItem from the breaking module). No AI, no polling.
    const relevant = (voices || [])
      .filter(v => v.category === cat && v.status === 'confirmed' && v.handles && Object.keys(v.handles).length)
      .slice(0, 3);
    if (!relevant.length) { setVoiceSignals(s => ({ ...s, [cat]: { tiles: [], failures: [], loading: false, loaded: true } })); return; }
    setVoiceSignals(s => ({ ...s, [cat]: { ...(s[cat] || {}), loading: true, loaded: true, xLoaded: opts.includeX || (s[cat] && s[cat].xLoaded) } }));
    const failures = [];
    const tiles = [];
    // Free server lanes (YouTube + RSSHub). Lane 1 search is a separate GET below.
    try {
      const r = await fetchWithTimeout('/api/signals?kind=voice-signals', 10000, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ voices: relevant, category: cat, limit: 8 }) });
      const d = r.ok ? await r.json() : { tiles: [], failures: [{ source: 'voices', reason: `HTTP ${r.status}` }] };
      (d.tiles || []).forEach(t => tiles.push(t));
      (d.failures || []).forEach(f => failures.push(f));
    } catch { failures.push({ source: 'voices', reason: 'unreachable' }); }
    // item 1: Lane 1 (search) via the edge-cacheable GET /api/voice-search, with a 24h
    // per-voice localStorage cache — a repeat load within 24h makes ZERO search calls.
    await Promise.all(relevant.map(async v => {
      const ck = `vsearch_${v.id}`;
      const cached = ld(ck, null);
      if (cached && cached.t && (Date.now() - cached.t) < 86400000) { if (cached.tile) tiles.push(cached.tile); return; }
      try {
        const pk = Object.keys(v.handles)[0] || 'x';
        const r = await fetchWithTimeout(`/api/signals?kind=voice-search&q=${encodeURIComponent(v.name)}&handle=${encodeURIComponent(v.handles[pk] || '')}&platform=${encodeURIComponent(pk)}`, 9000);
        if (r.ok) { const d = await r.json(); if (d.tile) tiles.push(d.tile); sv(ck, { t: Date.now(), tile: d.tile || null }); }
        else failures.push({ source: `${v.name} · search`, reason: `HTTP ${r.status}` });
      } catch { failures.push({ source: `${v.name} · search`, reason: 'unreachable' }); }
    }));
    // E6 Reddit lane (auto, free) — the EXISTING /api/signals?kind=discussions endpoint.
    await Promise.all(relevant.filter(v => v.handles.reddit || true).map(async v => {
      try {
        const r = await fetchWithTimeout(`/api/signals?kind=discussions&q=${encodeURIComponent(v.name)}`, 8000);
        if (r.ok) { const d = await r.json(); (d.reddit || []).slice(0, 2).forEach(p => tiles.push({ platform: 'reddit', who: v.name, url: p.url || p.link, title: p.title, ageHours: p.ageHours ?? 18, tier: 'inferred', source_class: 'social' })); }
        else failures.push({ source: `${v.name} · reddit`, reason: `HTTP ${r.status}` });
      } catch { failures.push({ source: `${v.name} · reddit`, reason: 'unreachable' }); }
    }));
    // E6 X lane — click-to-load ONLY (x-pulse costs money). Fetched only when requested.
    if (opts.includeX) {
      await Promise.all(relevant.filter(v => v.handles.x).map(async v => {
        try {
          const r = await fetchWithTimeout(`/api/signals?kind=xpulse&topic=${encodeURIComponent(v.name)}`, 9000);
          if (r.ok) { const d = await r.json(); const arr = Array.isArray(d) ? d : (d.posts || d.items || []); arr.slice(0, 2).forEach(p => tiles.push({ platform: 'x', who: v.name, url: p.url || p.link, title: p.text || p.title || '', ageHours: p.ageHours ?? 12, tier: 'inferred', source_class: 'social' })); }
          else failures.push({ source: `${v.name} · x`, reason: `HTTP ${r.status}` });
        } catch { failures.push({ source: `${v.name} · x`, reason: 'unreachable' }); }
      }));
    }
    // Item 8: strip promos/sportsbook; rank all lanes together; cap 4.
    const clean = tiles.filter(t => t && t.title && !isPromoItem({ title: t.title, source: t.who, link: t.url }));
    const ranked = rankByVelocity(clean.map(t => ({ ...t, signal: t.signal || signalFor(t) })), { limit: 4 });
    setVoiceSignals(s => ({ ...s, [cat]: { tiles: ranked, failures, loading: false, loaded: true, xLoaded: opts.includeX || (s[cat] && s[cat].xLoaded), hasX: relevant.some(v => v.handles.x) } }));
  }, [voices]);
  // Load-once per category open (no polling). A ref guards against re-firing when the
  // voices list changes identity; the page refresh button clears the entry to reload.
  const voicesLoadedRef = useRef(new Set());
  useEffect(() => {
    if (voicesLoadedRef.current.has(tab)) return;
    voicesLoadedRef.current.add(tab);
    loadVoiceSignals(tab);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);
  const refreshVoiceSignals = useCallback((cat) => { voicesLoadedRef.current.delete(cat); loadVoiceSignals(cat); }, [loadVoiceSignals]);
  const voicesStripFor = (cat) => { const s = voiceSignals[cat] || {}; return <VoicesStrip tiles={s.tiles || []} failures={s.failures || []} loading={!!s.loading} hasX={!!s.hasX} xLoaded={!!s.xLoaded} onLoadX={() => loadVoiceSignals(cat, { includeX: true })}/>; };
  // E4: migrate existing DEFAULT_SOCIAL handles into seed voices (status 'seed'), not
  // silently dropped — they surface in the seed review queue carrying their known handle.
  const SOCIAL_PLAT = { twitter: 'x', linkedin: 'linkedin', instagram: 'instagram', youtube: 'youtube' };
  const migratedSocialSeeds = useMemo(() => {
    const out = [], byId = new Map();
    for (const [cat, plats] of Object.entries(DEFAULT_SOCIAL || {})) {
      for (const [plat, list] of Object.entries(plats || {})) {
        const pk = SOCIAL_PLAT[plat]; if (!pk) continue;
        for (const h of (list || [])) {
          const v = makeVoice({ type: 'org', name: String(h).replace(/^@/, ''), category: cat, handles: { [pk]: h }, status: 'seed' });
          if (byId.has(v.id)) { byId.get(v.id).handles[pk] = h; continue; }
          byId.set(v.id, v); out.push(v);
        }
      }
    }
    return out;
  }, []);
  // The review queue: name-only suggestions (E4 list) + migrated social, minus anything
  // already added or tombstoned (Skip tombstones so it won't re-suggest).
  // AG5: SEED_VOICES is lazy-loaded into seedBase (below) so it is not in the initial chunk.
  const [seedBase, setSeedBase] = useState([]);
  const seedQueue = useMemo(() => {
    const added = new Set((voices || []).map(v => v.id));
    const tomb = new Set(voiceTombstones || []);
    const all = [...seedBase.map(s => ({ ...makeVoice(s), _parkedFrom: s._parkedFrom })), ...migratedSocialSeeds];
    const seen = new Set(), out = [];
    for (const v of all) { if (seen.has(v.id) || added.has(v.id) || tomb.has(v.id)) continue; seen.add(v.id); out.push(v); }
    return out;
  }, [voices, voiceTombstones, migratedSocialSeeds, seedBase]);
  const skipSeed = useCallback((id) => {
    setVoiceTombstones(prev => prev.includes(id) ? prev : (() => { const n = [...prev, id]; sv('voiceTombstones', n); return n; })());
  }, []);
  // AH1: bulk "Accept all" — add many seeds at once as status:'unconfirmed', confirmedBy:'accept-all'.
  // NO per-person handle prompt (handles resolve lazily later via Lane 1). Tombstoned ids are never
  // re-added; existing ids are skipped and counted. Returns { added, skipped, prevVoices, addedIds }
  // so the panel can offer Undo (restore) / "Remove added". Only persists prefs — no network.
  // E5: "Test voices" — per voice/platform reachability (makes NO search-API calls).
  const [voicesTest, setVoicesTest] = useState(null); // { loading, summary, results }
  const testVoices = useCallback(async () => {
    const confirmed = (voices || []).filter(v => v.status === 'confirmed' && v.handles && Object.keys(v.handles).length);
    if (!confirmed.length) { setVoicesTest({ loading: false, summary: 'No confirmed voices to test.', results: [] }); return; }
    setVoicesTest({ loading: true, summary: 'Testing…', results: [] });
    try {
      const r = await fetchWithTimeout('/api/signals?kind=voice-test', 20000, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ voices: confirmed }) });
      const d = r.ok ? await r.json() : { results: [], summary: { total: 0, ok: 0, failed: 0 } };
      const s = d.summary || {};
      setVoicesTest({ loading: false, summary: `${s.ok || 0} ok · ${s.failed || 0} failed · ${s.unverifiable || 0} unverifiable`, results: d.results || [] });
    } catch {
      setVoicesTest({ loading: false, summary: 'Test unreachable from here.', results: [] });
    }
  }, [voices]);
  const acceptCandidate = useCallback((pk, cand) => {
    setVoiceResolve(cur => {
      if (!cur) return cur;
      const v = cur.voice;
      const handles = { ...(v.handles || {}), [pk]: cand.handle };
      const updated = { ...v, handles, status: 'confirmed', confirmedAt: Date.now() };
      addOrUpdateVoice(updated);
      return { ...cur, voice: updated };
    });
  }, [addOrUpdateVoice]);
  const [weatherCities, setWeatherCities] = useState(()=>ld('weatherCities', DEFAULT_WEATHER_CITIES));
  const [hiddenIndices, setHiddenIndices] = useState(()=>ld('hiddenIndices',[]));
  // ADD-8 (4b): Customize > Local "Your areas" — the Houston neighbourhoods CB follows. Default = all
  // (so the strip is unchanged until edited). Followed areas float to the top of the Local strip.
  const [localAreas, setLocalAreas] = useState(()=>ld('localAreas', ALL_AREAS));
  const toggleLocalArea = (name) => setLocalAreas(prev => { const cur = Array.isArray(prev)?prev:ALL_AREAS; const next = cur.includes(name) ? cur.filter(a=>a!==name) : [...cur, name]; sv('localAreas', next); return next; });
  // AJ3: Interests — a small meta map (weight/muted/alert) layered over the EXISTING stores. The
  // unified list is derived (getInterests); writes go to meta + the existing stores, never a migration.
  const [interestMeta, setInterestMeta] = useState(()=>ld('interestMeta', {}));
  const interests = useMemo(() => getInterests({ myTopics, teams: myTeams, voices, places: localAreas, meta: interestMeta }), [myTopics, myTeams, voices, localAreas, interestMeta]);
  const muteTopic = (term) => setInterestFlag(interestId('topic', term), { muted: true, adhoc: true });
  const cycleInterest = (id) => setInterestMeta(prev => { const next = cycleMeta(prev, id); sv('interestMeta', next); return next; });
  const setInterestFlag = (id, patch) => setInterestMeta(prev => { const next = setMeta(prev, id, patch); sv('interestMeta', next); return next; });
  const [briefingExclude, setBriefingExclude] = useState(()=>ld('briefingExclude',['comedy']));
  const [briefingSources, setBriefingSources] = useState(()=>ld('briefingSources',[]));
  const [marketData, setMarketData] = useState({});
  const [marketLoading, setMarketLoading] = useState(false);
  const [social, setSocial]     = useState(()=>ld('social',DEFAULT_SOCIAL));
  const [arts, setArts]         = useState({general:[],sports:[],business:[],finance:[],bloom:[],tech:[],popculture:[],comedy:[]});
  const artsRef = useRef(arts); artsRef.current = arts;               // live mirror for background poll
  const [pendingNew, setPendingNew] = useState({});                    // v46: staged fresh articles for "N new stories" pill
  const [loading, setLoading]   = useState({general:false,sports:false,business:false,finance:false,bloom:false,tech:false,popculture:false,comedy:false});
  const [health, setHealth]     = useState({});
  const [feedHealth, setFeedHealth] = useState({}); // source -> { code, ok, reason } for the degradation indicator/report
  const [podEps, setPodEps]     = useState({});
  const [podLoading, setPodLoading] = useState({});
  const [activePod, setActivePod]   = useState(null);
  const [podLimit, setPodLimit]     = useState(20); // episodes shown; "Load more" adds 20. App-level so it survives PodcastsPage remounts.
  const [showPanel, setShowPanel]   = useState(false);
  // AG5: load the seed roster lazily (SEED_VOICES + AetherHub) the first time the Customize panel is
  // opened — keeps both out of the initial chunk. Idempotent; the seed queue fills in once loaded.
  useEffect(() => {
    if ((!showPanel && tab !== 'voices') || seedBase.length) return;
    let alive = true;
    import('./modules/voices/seeds').then(m => { if (alive) setSeedBase(m.SEED_VOICES || []); }).catch(() => {});
    return () => { alive = false; };
  }, [showPanel, tab, seedBase.length]);
  // R48: Voices data loads once, 3 s after the feeds go quiet — never ahead of a news feed.
  useEffect(() => {
    if (!voices.length) return;
    const id = setTimeout(() => import('./modules/voices-page/store').then(m => m.sync({ voices, arts: Object.values(arts).flat(), isTracked: isTopicFollowed })).catch(() => {}), 3000);
    return () => clearTimeout(id);
  }, [voices, arts]); // eslint-disable-line react-hooks/exhaustive-deps
  // AV.2 B7 (D12): More-menu content time (~430–450ms for Trending / Radar) was the LAZY page CHUNK being
  // fetched + parsed on the tap, before the view could paint. Prefetch those chunks once the app is idle
  // after first paint — the tap then only waits for the view's own data. No initial-bundle cost (the
  // import() calls are the same chunks the lazy() wrappers load; they are cached by the module system).
  useEffect(() => {
    const go = () => { import('./modules/trending-v2/TrendingV2Section'); import('./modules/radar/RadarPage'); import('./modules/podcasts/PodcastsPage'); import('./modules/sources/SourcesPage'); import('./modules/briefing/BriefingPage'); };
    const id = typeof requestIdleCallback === 'function' ? requestIdleCallback(go, { timeout: 4000 }) : setTimeout(go, 2500);
    return () => { if (typeof cancelIdleCallback === 'function') cancelIdleCallback(id); else clearTimeout(id); };
  }, []);
  // AG4: load trending tokens ONCE, AFTER first paint (idle), via the existing /api/feed proxy. Stored
  // as a bound predicate so the (lazy) trending module stays out of the initial chunk. Fail-soft.
  const [trendingHas, setTrendingHas] = useState(null);
  useEffect(() => {
    let alive = true;
    const run = () => import('./modules/trending').then(async m => {
      const toks = m.trendTokens(await m.fetchTrending(fetchRSS));
      if (alive && toks.size) setTrendingHas(() => (a) => m.isTrending(a, toks));
    }).catch(() => {});
    const idle = typeof requestIdleCallback === 'function' ? requestIdleCallback(run) : setTimeout(run, 1500);
    return () => { alive = false; if (typeof cancelIdleCallback === 'function') cancelIdleCallback(idle); };
  }, []);
  // AG5.3: load the voice-flag matcher lazily (kept out of the initial chunk). Stored as the fn so
  // FeedPage can bind it to each category's voice-signal tiles for "Also moving".
  const [voiceFlagFn, setVoiceFlagFn] = useState(null);
  useEffect(() => {
    let alive = true;
    import('./modules/voice-flag').then(m => { if (alive) setVoiceFlagFn(() => m.voiceFlagFor); }).catch(() => {});
    return () => { alive = false; };
  }, []);
  const [panelInitial, setPanelInitial] = useState({tab:'keywords',cat:'general'});
  const [activeKw, setActiveKw]     = useState(null);
  const [activeSrc, setActiveSrc]   = useState(null);
  // I1: live scores moved OUT of App into the external scores store (src/state). App no
  // longer holds them, so a score tick does not re-render App or the feed pages — only
  // the components that call useScores() (ActiveScoresBar, Scoreboard, SportsPage).
  // Sports team-hub filter. Lifted to App (from inside SportsPage) so it survives
  // SportsPage remounts — SportsPage is defined inline in App and remounts on any
  // App re-render (scroll/header/poll), which previously wiped a locally-held value.
  const [activeTeam, setActiveTeam] = useState(null);
  const [searchHistory, setSearchHistory] = useState(()=>ld('searchHistory',[]));
  const [srcWebResults, setSrcWebResults] = useState([]);
  const [srcWebLoading, setSrcWebLoading] = useState(false);

  // ── v16 mobile + editorial state ──
  const [menuOpen, setMenuOpen]         = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [refreshing, setRefreshing]     = useState(false);
  const [lastUpdated, setLastUpdated]   = useState({}); // per-cat timestamp
  const [lastFeedTab, setLastFeedTab]   = useState('general');
  const isMobile                        = useIsMobile();
  const ipadSections                    = useIpadPortraitSections();  // N5: flag-gated, default false
  // J2: the smart-sticky header (shrink >60px / hide on mobile scroll-down) moved INTO
  // TopBar, where it toggles classes on the header element via a ref — no App state, so
  // scrolling no longer re-renders App (and so no longer remounts the page).

  useEffect(()=>{sv('dark',dark);document.body.className=dark?'dark':'';},[dark]);
  useEffect(()=>{sv('saved',saved);},[saved]);
  useEffect(()=>{sv('clicks',clicks);},[clicks]);
  useEffect(()=>{sv('readLinks',[...readLinks]);},[readLinks]);

  // v36: Interest profile derived from reading history + saves + searches
  const interestProfile = useMemo(() => {
    const freq = {};
    const STOP = new Set(['the','and','for','a','an','to','in','of','on','is','it','at','by','or','be','as','with','this','that','from','are','was','were','has','have','had','but','not','can','will','their','they','we','you','all','said']);
    const addWords = (text, weight=1) => {
      if (!text) return;
      text.toLowerCase().replace(/[^a-z0-9\s]/g,'').split(/\s+/).forEach(w => {
        if (w.length > 3 && !STOP.has(w)) freq[w] = (freq[w] || 0) + weight;
      });
    };
    saved.forEach(a => { addWords(a.title, 3); addWords(a.desc, 1); });
    [...readLinks].forEach(link => {
      const all = Object.values(arts).flat();
      const a = all.find(x => x.link === link);
      if (a) { addWords(a.title, 2); addWords(a.desc, 1); }
    });
    searchHistory.forEach(q => addWords(q, 4));
    return Object.entries(freq).sort((a,b)=>b[1]-a[1]).slice(0,30).map(([w])=>w);
  }, [saved, readLinks, searchHistory, arts]);

  // v36: Recommended articles — score all unread/unsaved articles by interest profile
  const recommended = useMemo(() => {
    if (interestProfile.length === 0) return [];
    const all = Object.values(arts).flat();
    const scored = all.map(a => {
      if ((a.link && readLinks.has(a.link)) || saved.some(s=>s.link===a.link)) return null;
      const text = (a.title + ' ' + (a.desc||'')).toLowerCase();
      const score = interestProfile.reduce((s,w) => text.includes(w) ? s+1 : s, 0);
      return score > 0 ? { ...a, _recScore: score } : null;
    }).filter(Boolean);
    scored.sort((a,b) => b._recScore - a._recScore || new Date(b.pubDate) - new Date(a.pubDate));
    return scored.slice(0, 8);
  }, [arts, interestProfile, readLinks, saved]);

  // v20: whole-word urgent match + 6h recency window + cap 8.
  // Whole-word prevents "killed" matching "killed it" or "killing" substrings.
  // 6h window keeps breaking feeling live (was: any time).
  // D2: Breaking is now a SIGNIFICANCE test, not a bare keyword match — a story
  // qualifies only via >=3 distinct outlets within 2h (clusters) or a strong event
  // term in the TITLE. Promos are excluded. This global pool is filtered to each
  // page by relevance (see catBreaking) and capped at 3. Previews/interviews/promos
  // never qualify because they are neither multi-outlet nor title-strong.
  const breakingItems = useMemo(
    () => {
      // I0.8: strip satire (The Onion, Babylon Bee, …) BEFORE breaking qualification, by
      // rule, so a joke "Hurricane…" headline can never surface as Breaking. Under
      // ?debug=1, log the before/after and name each held-back source — this is how we
      // tell which source a flagged headline (e.g. the hurricane one) came from.
      const all = Object.values(arts).flat();
      const { satire, rest } = partitionSatire(all);
      if (DEBUG && satire.length) {
        // eslint-disable-next-line no-console
        console.log(`[satire] before ${all.length} → after ${rest.length} (held back ${satire.length}):`);
        for (const s of satire) console.log(`[satire]   "${s.title}" — source: ${s.source || 'unknown'} (${s.link || ''})`);
      }
      const _rej = [];
      const q = qualifyBreaking(rest, { now: Date.now(), rejected: _rej });
      unifyBreakingCounts(q); // R58: ONE count on every page (Briefing/Sports never mount FeedPage, which re-unifies after registering Top Stories)
      // AP6/S4 debug: the WHY behind every Breaking label, plus breaking.rejected (why each candidate
      // was NOT breaking) so the ?debug report can show the list is ≤5 and single-outlet-clean.
      if (DEBUG && typeof window !== 'undefined') { try { window.__dbg = window.__dbg || {}; window.__dbg.breaking = q.map(b => ({ title: b.title, source: b.source, why: b._breakingWhy, detail: b._breakingWhyDetail ? { ...b._breakingWhyDetail, outlets: countOutlets({ ...b, _members: b._clusterMembers }) } : null, /* R35: the ONE registered count */ sources: b._clusterSources || [] })); window.__dbg.breakingRejected = _rej.slice(0, 40);
        // V4: breakingRaw = the full qualified global pool before per-page relevance/dedupe filtering,
        // so the booth can see what was available vs. what each page actually rendered (breakingRendered).
        window.__dbg.breakingRaw = q.map(b => ({ title: (b.title || '').slice(0, 70), source: b.source, why: b._breakingWhy, outlets: Number.isFinite(b._breakingOutlets) ? b._breakingOutlets : countOutlets({ ...b, _members: b._clusterMembers }) })); /* R58: same authority as the row */ } catch {} }
      return q;
    },
    [arts]
  );

  // D7: the page the chat is grounded on. ChatBot answers from THIS page's headlines
  // first, names the page in the model prompt, and shows a context chip. Category-level
  // headlines (<=25) + State of Play (<=8) — the sizes are capped to hold the
  // per-turn prompt growth within budget.
  const pageContext = useMemo(() => {
    const category = tab;
    const cc = CATS[category] || CATS.general;
    const subcategory = activeKw || activeSrc || null;
    const entity = (activeTeam && (activeTeam.team || activeTeam.match)) || null;
    const pool = arts[category] || [];
    const ageOf = d => { const m = d ? Math.round((Date.now() - new Date(d)) / 60000) : null; return m == null ? '' : m < 60 ? `${m}m` : `${Math.round(m / 60)}h`; };
    const visibleHeadlines = pool.slice(0, 25).map(a => ({ title: a.title, source: a.source, age: ageOf(a.pubDate) }));
    const stateOfPlay = rankClusters(pool, { max: 2, limit: 8 }).map(a => a.title);
    const label = entity ? `${cc.label} › ${entity}` : subcategory ? `${cc.label} › ${subcategory}` : cc.label;
    return { tab, category, subcategory, entity, label, visibleHeadlines, stateOfPlay };
  }, [tab, activeKw, activeSrc, activeTeam, arts]);

  // ADD-7.6: whole-word keyword match (no substring). Acronym keys (AI, A.I., EV) match CASE-
  // SENSITIVELY on the TITLE only, so "Your keyword: AI" never lights up "rain"/"Russia"/"Dominion"
  // or a lowercase "ai"; normal keys match case-insensitively on title + dek.
  const kwMatch = useCallback(
    (a, cat) => (kw[cat] || []).filter(k => k && (isAcronymKey(k)
      ? caseSensitiveWholeWord(a.title || '', k)
      : wholeWordMatch((a.title || '') + ' ' + (a.desc || ''), k))),
    [kw]
  );
  // S1: collapse a cluster to its FIRST member, but let that representative ADOPT a usable https
  // image from a later member — a wire copy often leads the cluster with no image while a sibling
  // carries the photo, which is why the deduped feed + the hero showed no images though the feed
  // carried hundreds. Push a COPY so the shared arts item is never mutated.
  const dedupe = arr=>{const seen=new Map();const out=[];for(const a of arr){const k=a.title.slice(0,60).toLowerCase().replace(/\s+/g,'');const rep=seen.get(k);if(rep===undefined){const c={...a};seen.set(k,c);out.push(c);}else{if(a.source&&a.source!==rep.source)(rep._dups||(rep._dups=[])).push(a);if(!hasUsableImage(rep.img)&&hasUsableImage(a.img)&&/^https:\/\//i.test(a.img))rep.img=a.img;}}return out;}; // A2: identical-title copies from OTHER outlets are kept as _dups (breadth), not dropped

  const specificCatKeys = useMemo(()=>{
    const keys=new Set();
    ['sports','business','finance','bloom','popculture','comedy'].forEach(c=>{
      (arts[c]||[]).forEach(a=>{if(a.link)keys.add(a.link);if(a.title)keys.add(a.title.slice(0,60).toLowerCase().replace(/\s+/g,''));});
    });
    return keys;
  },[arts]);

  const sorted = useCallback((cat)=>{
    let arr=arts[cat]||[];
    if(search) arr=arr.filter(a=>(a.title+' '+(a.desc||'')+' '+(a.source||'')).toLowerCase().includes(search));
    if(activeKw) arr=arr.filter(a=>(a.title+(a.desc||'')).toLowerCase().includes(activeKw.toLowerCase()));
    if(activeSrc) arr=arr.filter(a=>a.source===activeSrc);
    arr=dedupe(arr);
    arr = arr.filter(a => !isPromoItem(a)); // K3 defense-in-depth (arts is already promo-clean at load)
    if(cat==='general') {
      arr=arr.filter(a=>{
        if(a.link&&specificCatKeys.has(a.link))return false;
        const k=a.title.slice(0,60).toLowerCase().replace(/\s+/g,'');
        return !specificCatKeys.has(k);
      });
    }
    arr.sort((a,b)=>{const ka=kwMatch(a,cat).length,kb=kwMatch(b,cat).length;if(kb!==ka)return kb-ka;return new Date(b.pubDate)-new Date(a.pubDate);});
    return arr.map(a=>({...a,matchedKw:kwMatch(a,cat)}));
  // D8: dropped the stale `urgent` dep — after D2 `sorted` no longer reads it, so
  // keeping it only forced needless recomputes (new array identity) whenever urgent changed.
  },[arts,search,activeKw,activeSrc,kwMatch,specificCatKeys]);

  const loadCat = useCallback(async (cat)=>{
    setLoading(l=>({...l,[cat]:true}));
    const results=[],hUpdates={},fhUpdates={},srcDbg=[];
    // AN6: batch the category's feeds (≤12 primary URLs per /api/feed POST) instead of one GET each.
    // AQ2: skip sources in negative-cache backoff (keep their last-good cache); fetch the rest.
    const onAll=(feeds[cat]||[]).filter(f=>f.on);
    // R8: a news.google.com feed fetched <5 min ago is served from its last-good copy (paced, not stale).
    const paced=new Map(); for (const f of onAll) { const c=_lgc.paced(f.name, f.url); if (c) paced.set(f, c); }
    const on=onAll.filter(f=>!negSkip(f.name)&&!paced.has(f));
    const t0=Date.now();
    // R3: slow-lane feeds (hnrss + hosts observed >2 s) merge in AFTER first paint as staged "↑ N new"
    // items (no reorder). If they land before this load commits, they wait for the commit.
    let committed=false, lateBuf=null, have=new Set();
    const applyLate=(m)=>{
      const lateItems=[], slowRep=[];
      for (const [f,r] of m) { const name=sourceLabel(f.name); slowRep.push({ name, cat, fetchMs: r.ms||0, ok: !!(r.items&&r.items.length), via: r.via||'' });
        if (r.items&&r.items.length) { lgcSet(f.name, r.items.map(i=>({...i,source:name}))); for (const i of r.items) if (i.title&&i.link) lateItems.push({...i,title:cleanTitle(i.title,name,i.link),source:name,cat,_tier:feedTier(f)}); } }
      const fresh=dropBadScript(lateItems.filter(a=>!isPromoItem(a)&&!isJunkTitle(a)), scriptLog()); // R12
      const add=fresh.filter(x=>!have.has(x.link)); for (const x of add) have.add(x.link);
      if (add.length) setPendingNew(p=>({...p,[cat]:[...(p[cat]||[]),...add]}));
      if (DEBUG && typeof window !== 'undefined') { try { window.__dbg = window.__dbg || {}; window.__dbg.slowFeeds = [...(window.__dbg.slowFeeds||[]).filter(x=>x.cat!==cat), ...slowRep]; } catch {} }
    };
    const byFeed=await fetchFeedsBatched(on, cat, (m)=>{ if (committed) applyLate(m); else lateBuf=m; });
    const ms=Date.now()-t0;
    onAll.forEach(f=>{
      const name=sourceLabel(f.name);
      const pc=paced.get(f);
      if (pc) { srcDbg.push({ id:f.url, name, category:cat, status:'ok', reason:`paced(${Math.round((Date.now()-pc.at)/60000)}m)`, httpStatus:0, queueMs:0, fetchMs:0, fallbackUsed:false }); hUpdates[f.name]='green'; fhUpdates[f.name]={code:0, ok:true, reason:'paced', usedFallback:false, stale:false}; pc.v.forEach((i,ix)=>{if(i.title&&i.link)results.push({...i,title:cleanTitle(i.title,name,i.link),source:name,cat,_tier:feedTier(f),_feedName:f.name,_feedPos:ix,_lastGoodAt:pc.at});}); return; } // R36: a paced feed's last-good copy keeps its feed ORDER (rivalDelta's reference was blind on Home)
      const skipped=!on.includes(f);
      const {items=[],status,reason,usedFallback,pending,ms:fetchMs=0}=skipped?{}:(byFeed.get(f)||{});
      const okFresh=items.length>0;
      // AQ2: a transient empty reuses the last-good cache so the source is not blanked.
      let used=items, stale=false, lgcAge=null;
      if (okFresh) { lgcSet(f.name, items.map(i=>({...i,source:name}))); negClear(f.name); note429(f.name, false); }
      else { const c=lgcGet(f.name); if (c) { used=c.v; stale=true; lgcAge=Math.round((Date.now()-c.at)/60000); } if (!skipped && !pending) { const is429 = status===429 || reason==='http-429'; note429(f.name, is429); negBump(f.name, is429 ? (hostBackoffMs(f.url)||15*60e3) : 0); } }
      const ok=used.length>0;
      hUpdates[f.name]=okFresh?(ms<4000?'green':'yellow'):(stale?'yellow':'red');
      const rc=skipped?'skipped':(reason||(okFresh?'':'empty'));
      fhUpdates[f.name]={code:status||0, ok, reason:rc, usedFallback:!!usedFallback, stale};
      // V5b: QUIET vs DOWN. A source that fetched cleanly (no transport error, HTTP <400) but returned
      // 0 fresh items is QUIET (reachable, nothing new) — not down. Watcher Guru goes quiet for long
      // stretches; conflating that with "down" made the health table cry wolf. Session quiet-tracking
      // accumulates the names so the report shows which sources were persistently quiet this session.
      const st = sourceStatus({ okFresh, stale, skipped, reason, status });
      noteSourceLoad(f.name, st); // R60: consecutive-failure streak for the header chip
      srcDbg.push({ id:f.url, name, note:f.note||undefined, primarySkipped: (byFeed.get(f)||{}).primarySkipped||undefined, blockedReason: (byFeed.get(f)||{}).blockedReason||undefined, category:cat, status: st, reason: typeof (byFeed.get(f)||{}).primarySkipped === 'string' ? (byFeed.get(f)||{}).primarySkipped : (byFeed.get(f)||{}).primarySkipped ? `blocked-by-publisher: ${(byFeed.get(f)||{}).blockedReason}${okFresh?'':' (fallback failed)'}` : (stale?`stale(${lgcAge}m)`:rc), primaryError: (byFeed.get(f)||{}).primaryError || (usedFallback ? (status ? `http-${status}` : (reason || 'empty')) : undefined) /* R43 (c) */, httpStatus: status||0, queueMs: Math.max(0, ms-fetchMs), fetchMs, fallbackUsed: !!usedFallback });
      if (DEBUG && typeof window !== 'undefined' && (st === 'quiet' || st === 'down')) { try { window.__dbg = window.__dbg || {}; const q = (window.__dbg.quietSources = window.__dbg.quietSources || {}); const e = q[name] || { quiet: 0, down: 0, cat }; e[st]++; q[name] = e; } catch {} }
      used.forEach((i,ix)=>{if(i.title&&i.link)results.push({...i,title:cleanTitle(i.title,name,i.link),source:name,cat,_tier:feedTier(f),_stale:stale||undefined,_feedName:f.name,_feedPos:ix,_lastGoodAt:stale&&lgcAge!=null?Date.now()-lgcAge*60000:undefined});}); // C1: feed ORDER (rivalDelta's reference top-10)
    });
    // AQ5: a trailing " - X" / " | X" that repeats on ≥3 items in this set is a publisher/section tag
    // the per-item rule missed (host blocked, GNews <source> differs) — strip it across the board.
    const repSfx = repeatedSuffixes(results.map(r=>r.title));
    if (repSfx.size) results.forEach(r=>{ r.title = stripSuffixes(r.title, repSfx); });
    setHealth(h=>({...h,...hUpdates}));
    setFeedHealth(h=>({...h,...fhUpdates}));
    // AQ2: publish the per-source table + reason histogram to the ?debug report (failing first).
    if (DEBUG && typeof window !== 'undefined') { try { window.__dbg = window.__dbg || {}; const s = window.__dbg.sources = window.__dbg.sources || {}; s[cat] = srcDbg.slice().sort((a,b)=>(a.status==='ok'?1:0)-(b.status==='ok'?1:0)); } catch {} }
    results.sort((a,b)=>new Date(b.pubDate)-new Date(a.pubDate));
    // K3: strip promo/sponsored at the SOURCE so no surface (Top Stories, feed, Houston,
    // State of Play, Across, Briefing, Connections) can ever show them. ?debug=1 tallies.
    const clean = dropBadScript(results.filter(a=>!isPromoItem(a) && !isJunkTitle(a)), scriptLog()); // R12: mixed-script titles
    if (DEBUG && typeof window !== 'undefined' && window.__dbg) window.__dbg.promo = (window.__dbg.promo||0) + (results.length - clean.length);
    // ADD-3.3: an image reused across >=3 items is a shared stock/placeholder → treat as missing.
    const rep = repeatedImageUrls(clean); if (rep.size) clean.forEach(a=>{ if(a.img && rep.has(a.img)) a.img=''; });
    // AP3: record how many of THIS category's loaded items carry a usable image (after the
    // stock-image blanking above), so the ?debug report can compare feed-images vs rendered slots
    // and prove images are not being dropped. hasUsableImage already imported for the image path.
    if (DEBUG && typeof window !== 'undefined') { try { window.__dbg = window.__dbg || {}; (window.__dbg.imagesInFeed = window.__dbg.imagesInFeed || {})[cat] = { total: clean.length, withImage: clean.filter(a => hasUsableImage(a.img)).length }; } catch {} }
    setArts(a=>({...a,[cat]:clean}));
    setPendingNew(p=>({...p,[cat]:[]}));   // fresh load supersedes any staged items
    setLastUpdated(prev => ({...prev, [cat]: Date.now()}));
    have=new Set(clean.map(x=>x.link)); committed=true; if (lateBuf) applyLate(lateBuf);
    // R3: first paint of this category = when its fast feeds landed (slow lane excluded).
    if (DEBUG && typeof window !== 'undefined') { try { window.__dbg = window.__dbg || {}; (window.__dbg.categoryFirstPaintMs = window.__dbg.categoryFirstPaintMs || {})[cat] = Date.now()-t0;
      // R64: where that time went. startMs = page load → this category's turn; queueMs = the slowest source's wait for a fetch slot; fetchMs = the slowest single fetch; parseMs = client work; renderMs = commit → next frame.
      const done=Date.now(), live=srcDbg.filter(x=>x.fetchMs>0), T=(window.__dbg.categoryTiming = window.__dbg.categoryTiming || {}), row=T[cat]={ startMs: Math.round(performance.now()-(done-t0)), queueMs: live.length?Math.max(...live.map(x=>x.queueMs)):0, fetchMs: live.length?Math.max(...live.map(x=>x.fetchMs)):0, batchMs: ms, parseMs: done-t0-ms, renderMs: null, totalMs: done-t0, sources: on.length };
      requestAnimationFrame(()=>setTimeout(()=>{ row.renderMs=Date.now()-done; },0)); } catch {} }
    setLoading(l=>({...l,[cat]:false}));
    // AQ4: AFTER paint, enrich up to 10 image-less items with og:image (skip gnews redirect links).
    // Split the image-less items into "gnews-fallback" vs "feed had no image" for the ?debug report.
    const imgless = clean.filter(a => !hasUsableImage(a.img) && a.link);
    const fromGnews = imgless.filter(a => /news\.google\.com/i.test(a.link)).length;
    if (DEBUG && typeof window !== 'undefined') { try { window.__dbg = window.__dbg || {}; const sp = window.__dbg.imagelessSplit = window.__dbg.imagelessSplit || {}; sp[cat] = { imageless: imgless.length, fromGnewsFallback: fromGnews, feedNoImage: imgless.length - fromGnews }; } catch {} }
    // S2: enrich only the TOP 24 image-less items, and NEVER attempt a known-bad/aggregator host or a
    // link that already failed this session (so wasted attempts = 0). The rest are counted as skipped.
    // T5: take from the GLOBAL ≤24/page-load budget (highest-priority rows first), not 24 per category.
    // W7: a CACHED og result does not count against the cap (it makes no /api/extract call). Split the
    // eligible rows into already-cached (enriched for free) and uncached (the only ones that consume
    // the ≤24 global / ≤8 per-category budget). A category whose Top candidates are all imaged/cached
    // therefore spends 0.
    // AV.2 B7 (D12): ALLOCATE BY NEED — the page CB is looking at claims the og:image budget first (its
    // freshest image-less rows, i.e. the ones near the top of the view); a background category waits
    // 2.5s so it can't spend the shared ≤24 budget before the active page does.
    const enrichNow = () => {
      const eligible = imgless.filter(a => !ogKnownBad(a.link));
      const cachedRows = eligible.filter(a => ogCached(a.link));
      const uncachedRows = eligible.filter(a => !ogCached(a.link)).sort((x, y) => new Date(y.pubDate || 0) - new Date(x.pubDate || 0)); // B7: freshest (top of the view) first
      const budgeted = ogBudgetTake(uncachedRows.length, cat); // V3.3: per-category ≤8; W7: uncached only
      if (DEBUG && typeof window !== 'undefined') { try { window.__dbg = window.__dbg || {}; window.__dbg.ogBudget = ogBudgetState(); } catch {} }
      const toEnrich = [...cachedRows, ...uncachedRows.slice(0, budgeted)];
      if (DEBUG && typeof window !== 'undefined') { try { window.__dbg = window.__dbg || {}; const IMG = (window.__dbg.images = window.__dbg.images || {}); IMG[cat] = { attempted: toEnrich.length, enriched: 0, failed: 0, skipped: imgless.length - toEnrich.length, reasonHistogram: {} }; IMG._total = (IMG._total || { attempted: 0, max: OG_BUDGET_MAX }); IMG._total.attempted += toEnrich.length; } catch {} }
      const enrichPaused = typeof window !== 'undefined' && window.__pauseEnrich > Date.now(); // S3.3
      if (toEnrich.length && !enrichPaused) {
        // S2: a small lowest-priority concurrency pool (max 4) so enrichment never delays first paint
        // or the More menu; each result carries a reason for the histogram.
        const POOL = 4; let idx = 0; const out = [];
        const _qStart = (typeof performance !== 'undefined' ? performance.now() : Date.now()); // V4: enrich-queue timing
        const worker = async () => { while (idx < toEnrich.length) { await waitEnrichUnpaused(); const a = toEnrich[idx++]; const r = await enrichImage(a.link); out.push({ link: a.link, ...r }); } }; // R39: yield to an opening menu
        Promise.all(Array.from({ length: Math.min(POOL, toEnrich.length) }, worker)).then(waitEnrichUnpaused).then(() => {
          const map = {}; let got = 0; const hist = {};
          for (const r of out) { hist[r.reason] = (hist[r.reason] || 0) + 1; if (r.img) { map[r.link] = r.img; got++; } }
          if (got) startTransition(() => setArts(prev => ({ ...prev, [cat]: (prev[cat] || []).map(x => (map[x.link] && !hasUsableImage(x.img)) ? { ...x, img: map[x.link] } : x) }))); // R39: non-urgent
          if (DEBUG && typeof window !== 'undefined' && window.__dbg && window.__dbg.images && window.__dbg.images[cat]) {
            const im = window.__dbg.images[cat]; im.enriched = got; im.failed = out.length - got; im.reasonHistogram = hist;
            // AR4.4: enriched images now exist in the feed — reflect them in the imagesInFeed total.
            if (window.__dbg.imagesInFeed && window.__dbg.imagesInFeed[cat]) window.__dbg.imagesInFeed[cat].withImage += got;
            // V4: queueMsByCategory — wall time this category's og-enrichment pool took, with how many
            // links it drained, so the booth can see which category's enrichment is slow (not just that
            // images are missing). Guarded by DEBUG; zero cost in production.
            const qm = (window.__dbg.queueMsByCategory = window.__dbg.queueMsByCategory || {});
            qm[cat] = { ms: Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - _qStart), drained: out.length };
          }
        }).catch(() => {});
      }
    };
    if (cat === activeTabRef.current) enrichNow(); else setTimeout(enrichNow, 2500);
  },[feeds]);

  // v46: Lean read-only fetch used by the background poll — same feed logic as
  // loadCat but does NOT touch arts/health; returns a sorted article array.
  const fetchCatArticles = useCallback(async (cat)=>{
    const results=[];
    await Promise.allSettled((feeds[cat]||[]).filter(f=>f.on).map(async f=>{
      const {items}=await fetchRSS(f.url,f.fallbackUrl,f.mergeFallbackUrl,f); // R28: blocked → fallback only
      items.forEach(i=>{if(i.title&&i.link)results.push({...i,title:cleanTitle(i.title,sourceLabel(f.name)),source:sourceLabel(f.name),cat,_tier:feedTier(f)});});
    }));
    results.sort((a,b)=>new Date(b.pubDate)-new Date(a.pubDate));
    const clean = dropBadScript(results.filter(a=>!isPromoItem(a)), scriptLog()); // K3: background poll is promo-clean too; R12 script
    const rep = repeatedImageUrls(clean); if (rep.size) clean.forEach(a=>{ if(a.img && rep.has(a.img)) a.img=''; }); // ADD-3.3
    return clean;
  },[feeds]);

  // v46: "N new stories" — prepend staged articles for a category and jump to top.
  const applyPending = useCallback((cat)=>{
    setArts(a=>{
      const add=pendingNew[cat]||[];
      if(!add.length) return a;
      const existing=new Set((a[cat]||[]).map(x=>x.link));
      const merged=[...add.filter(x=>!existing.has(x.link)),...(a[cat]||[])];
      merged.sort((x,y)=>new Date(y.pubDate)-new Date(x.pubDate));
      return {...a,[cat]:merged};
    });
    setPendingNew(p=>({...p,[cat]:[]}));
    // Z4: applying is user-initiated, so a visible update is correct — bump lastUpdated so the phone
    // Home's frozen head re-picks to surface the newly-applied stories (no-op cost on FeedPage).
    setLastUpdated(prev => ({...prev, [cat]: Date.now()}));
    for (const x of pendingNew[cat]||[]) if (x.link) appliedLinks.add(x.link);
    setTimeout(() => { if (!scrollToFirstNew()) window.scrollTo({top:0,behavior:'smooth'}); }, 400); // R49 H3: land on the first new row
  },[pendingNew]);

  const loadPod = useCallback(async (pod)=>{
    setPodLoading(l=>({...l,[pod.name]:true}));
    const{items}=await fetchRSS(pod.url);
    setPodEps(p=>({...p,[pod.name]:items.map(e=>({...e,show:pod.name,host:pod.host,emoji:pod.emoji}))}));
    setPodLoading(l=>({...l,[pod.name]:false}));
  },[]);

  // I1: loadScores now drives the external store (configured with fetchAllScores at mount).
  const loadScores = loadScoresStore;
  // I1 measurement hook: under ?debug=1 only, expose a way to trigger a scores update so
  // the App/feed-page render count on a "score tick" can be measured headlessly (no 120s
  // wait). Zero cost when the flag is off.
  useEffect(() => { if (DEBUG && typeof window !== 'undefined') window.__loadScores = loadScoresStore; }, []);
  useEffect(() => { if (DEBUG && typeof window !== 'undefined') window.__loadCat = loadCat; }, [loadCat]); // AQ2: drive a reload headlessly

  const loadMarketData = useCallback(async ()=>{
    setMarketLoading(true);
    const allSyms=[...INDICES.map(i=>i.sym),...watchlist.map(w=>w.sym)];
    const results = await fetchQuotes(allSyms); // ADD-5.3: one batched call
    setMarketData(prev=>({...prev,...results}));
    setMarketLoading(false);
  },[watchlist]);

  const refreshAll = useCallback(async ()=>{
    setPendingNew({});
    setArts({general:[],sports:[],business:[],finance:[],bloom:[],popculture:[],comedy:[]});
    setLoading({general:false,sports:false,business:false,finance:false,bloom:false,popculture:false,comedy:false});
    setHealth({});setPodEps({});setPodLoading({});
    // Small delay to let the UI render the cleared state, then fan out
    await new Promise(r => setTimeout(r, 80));
    await Promise.allSettled([
      ...Object.keys(DEFAULT_FEEDS).map(c=>loadCat(c)),
      ...PODCAST_FEEDS.map(p=>loadPod(p)),
      loadScores(),
      loadMarketData(),
    ]);
  }, [loadCat, loadPod, loadScores, loadMarketData]);

  // Z4: STAGED refresh for the phone Home — re-fetch general read-only and stow only the stories we
  // are not already showing into pendingNew.general, so the view does not jump. The "N new stories"
  // pill (rendered in <MobileHome/>) applies them on tap. 0 shifts during refresh. (Defined after
  // refreshAll so loadPod/loadScores/loadMarketData are already in scope — avoids a TDZ in the deps.)
  // AA5.2: generalized to any category so the "N new" pill works on the phone Home AND on every
  // iPad/desktop feed page. Stages only the stories not already shown into pendingNew[cat].
  const stageCatRefresh = useCallback(async (cat) => {
    const fresh = await fetchCatArticles(cat);
    if (!fresh || !fresh.length) return 0;
    const have = new Set((arts[cat] || []).map(storyKey));
    const staged = fresh.filter(a => a && a.title && a.link && !isPromoItem(a) && !have.has(storyKey(a)));
    if (staged.length) setPendingNew(p => ({ ...p, [cat]: staged }));
    return staged.length;
  }, [arts, fetchCatArticles]);
  const refreshStaged = useCallback(async (cat) => { // R49 H3: any phone feed page, not only Home
    await Promise.allSettled([
      ...Object.keys(DEFAULT_FEEDS).filter(c => c !== cat).map(c => loadCat(c)),
      ...PODCAST_FEEDS.map(p => loadPod(p)),
      loadScores(), loadMarketData(), stageCatRefresh(cat),
    ]);
  }, [loadCat, loadPod, loadScores, loadMarketData, stageCatRefresh]);
  // R49 H3: back in the app (phone) with the page ≥15 min old → stage what is new behind the pill.
  // Event-driven, no timer; this is the "Next refresh" the Today END card names.
  const retRef = useRef(null);
  retRef.current = () => { if (document.hidden || !isMobile || search || activeKw || activeSrc || !DEFAULT_FEEDS[tab]) return; if (Date.now() - Math.max(lastUpdated[tab] || Infinity, lastReturnAt) < RETURN_REFRESH_MS) return; lastReturnAt = Date.now(); stageCatRefresh(tab); };
  useEffect(() => { const f = () => retRef.current(); document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f); }, []);
  // AA5.2: the header/page refresh. When the user is scrolled past 600px into a feed category, STAGE
  // the new stories (the pill, 0 shift) instead of replacing the list under them; otherwise do the
  // normal full refresh. Keeps the phone pull-to-refresh (refreshStaged) and this on one model.
  const smartRefresh = useCallback(async () => {
    const scrolled = typeof window !== 'undefined' && window.scrollY > 600;
    const cat = tab;
    const isFeedCat = !search && !activeKw && !activeSrc && !['saved','podcasts','social','sources','briefing','stateofplay'].includes(cat);
    if (scrolled && isFeedCat) { await stageCatRefresh(cat); return; }
    await refreshAll();
  }, [tab, search, activeKw, activeSrc, stageCatRefresh, refreshAll]);
  // DEBUG-only: seed synthetic "new" general stories so the pill can be exercised headlessly (a real
  // second fetch of the fixtures returns the same items → nothing to stage).
  useEffect(() => { if (DEBUG && typeof window !== 'undefined') window.__stageDemo = (n = 2) => {
    const now = Date.now();
    setPendingNew(p => ({ ...p, general: Array.from({ length: n }, (_, i) => ({
      title: `Freshly staged story ${i + 1}`, link: `https://ex.com/new/${now}/${i}`, source: 'Reuters',
      cat: 'general', pubDate: new Date(now - i * 60000).toISOString() })) }));
  }; });

  useEffect(()=>{
    // D6/AL5: fetch everything once on load — but STAGGERED, not all at once. The old
    // `Object.keys(DEFAULT_FEEDS).forEach(loadCat)` fired every category's feeds together
    // (~7 categories × ~20 feeds + fallbacks/merged ≈ 149 /api/feed calls in one burst),
    // saturating the main thread and the network at the exact moment of first paint (that is
    // the More-tab lag window too). Now: the VISIBLE category loads first (time-to-first-story),
    // then the rest fan out AFTER idle in small batches of 2 categories. No setInterval, no poll;
    // coverage is unchanged (every category still loads). Scores + markets (a few calls, needed
    // for the header) load once up front.
    const t0 = (typeof performance !== 'undefined') ? performance.now() : Date.now();
    const ric = window.requestIdleCallback || (fn => setTimeout(fn, 250));
    const firstCat = (tab && DEFAULT_FEEDS[tab]) ? tab : 'general';
    const rest = Object.keys(DEFAULT_FEEDS).filter(c => c !== firstCat);
    Promise.resolve(loadCat(firstCat)).then(() => {
      if (DEBUG && typeof window !== 'undefined') { try { window.__dbg = window.__dbg || {}; window.__dbg.firstStoryMs = Math.round(((typeof performance !== 'undefined') ? performance.now() : Date.now()) - t0); } catch {} }
    });
    let i = 0;
    const pump = () => { const batch = rest.slice(i, i + 2); if (!batch.length) return; batch.forEach(c => loadCat(c)); i += 2; ric(pump); };
    ric(pump);                                   // background categories after idle, 2 at a time
    // AN6: batch the 9 podcast feeds into ONE /api/feed call at first load (was 9 separate GETs).
    ric(async () => {
      PODCAST_FEEDS.forEach(p => setPodLoading(l => ({ ...l, [p.name]: true })));
      const by = await fetchFeedsBatched(PODCAST_FEEDS, 'podcasts');
      PODCAST_FEEDS.forEach(p => { const r = by.get(p); if (r) setPodEps(prev => ({ ...prev, [p.name]: (r.items || []).map(e => ({ ...e, show: p.name, host: p.host, emoji: p.emoji })) })); setPodLoading(l => ({ ...l, [p.name]: false })); });
    });
    configureScores(fetchAllScores); // I1: wire the store's fetcher, then load once
    loadScores();
    loadMarketData(); // preload so RightNowStrip + watchlist widgets have ticker data
    // G4: warm the lazy chunks on idle so they open instantly after first paint (no poll).
    ric(() => prefetchLazy());
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[]);

  // D6: the ONE opt-in polling exception — live scores refresh every 120s, but ONLY on a
  // Sports page, while a game is live, and the tab is visible. I1: this effect moved INTO
  // SportsPage (it only matters there, and it reads scores via the store), so App no
  // longer subscribes to scores and never re-renders on a score tick.

  const onRead  = a=>{
    setClicks(c=>({...c,[a.source]:(c[a.source]||0)+1}));
    if (a.link) setReadLinks(s=>{const n=new Set(s);n.add(a.link);return n;});
    setReaderArticle(a);
  };
  const onSave  = a=>{
    const wasSaved = saved.some(x=>x.link===a.link);
    // Stamp the trust tier + source_class on save (2b) so the saved record carries its
    // provenance — this is the value the newshub_saved.tier column is meant to hold.
    const prov = tagProvenance(a);
    setSaved(s=>wasSaved?s.filter(x=>x.link!==a.link):[...s,{...a,tier:a._tier||a.tier||prov.tier,source_class:prov.source_class,savedAt:Date.now()}]);
  };
  const isSavedFn = a=>saved.some(s=>s.link===a.link);
  const isReadFn = a=>a.link&&readLinks.has(a.link);

  const handleTickerClick = t=>{
    if(!t){ setTab('finance'); return; } // ADD-7.10: the "+N more" overflow cue opens the full markets view
    setSearch(t.label.toLowerCase());
    const catMap={'Bloom Energy':'bloom','Crude Oil':'business','Bitcoin':'finance'};
    if(catMap[t.label])setTab(catMap[t.label]);
  };

  // v23: persist teams whenever they change
  useEffect(()=>{sv('teams',teams);},[teams]);
  useEffect(()=>{sv('weatherCities',weatherCities);},[weatherCities]);

  // v36: Global search — always fetch web results alongside internal articles
  useEffect(() => {
    if (!search || search.length < 3) {
      setWebResults([]); setSourceRecs([]); return;
    }
    setSourceRecs(suggestSourcesForQuery(search));
    setWebLoading(true);
    fetchWebSearch(search).then(r => { setWebResults(r); setWebLoading(false); });
    // Track search history (last 10 unique queries)
    setSearchHistory(prev => {
      const trimmed = search.trim().toLowerCase();
      if (!trimmed) return prev;
      const next = [trimmed, ...prev.filter(s => s !== trimmed)].slice(0, 10);
      sv('searchHistory', next);
      return next;
    });
  }, [search]);

  // v38: When a source is active, fetch web results for more coverage from that outlet
  useEffect(() => {
    if (!activeSrc) { setSrcWebResults([]); return; }
    setSrcWebLoading(true);
    fetchWebSearch(`${activeSrc} news latest`).then(r => { setSrcWebResults(r); setSrcWebLoading(false); });
  }, [activeSrc]);

  // Keyboard shortcuts: J/K navigate articles, B bookmark, / focus search, Escape clear
  useEffect(() => {
    const handler = (e) => {
      const tag = document.activeElement?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea') return;
      if (e.key === '/') {
        e.preventDefault();
        const inp = document.querySelector('.search-input, .mobile-search-input');
        if (inp) inp.focus();
      }
      if (e.key === 'Escape') {
        if (showAnalyze) { setShowAnalyze(false); return; }
        if (perspArticle) { setPerspArticle(null); return; }
        if (readerArticle) { setReaderArticle(null); return; }
        setSearch(''); setActiveKw(null); setActiveSrc(null);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [readerArticle, showAnalyze, perspArticle]);

  // ─── v26b: CLOUD SYNC (Supabase) ──────────────────────────────────────────
  // userId is null until the user signs in via the magic-link flow; once set,
  // saveProfileToCloud/emitEvent receive a real id. Config sync is symmetric:
  // applyCloudConfig pulls the profile down, a debounced effect pushes it up.
  const [userId, setUserId]         = useState(null);
  const [showAuth, setShowAuth]     = useState(false);
  const [authEmail, setAuthEmail]   = useState('');
  const [authStatus, setAuthStatus] = useState(''); // '' | 'sending' | 'sent' | 'error'
  const cloudLoadedRef = useRef(false); // gate saves until the first pull completes

  // The slice of local state that mirrors to newshub_profiles.config.
  const cloudConfig = useMemo(() => ({
    kw, teams, feeds, alerts, urgent, social, watchlist,
    weatherCities, hiddenIndices, briefingExclude, briefingSources,
    myTeams, myTopics, removedTeams,
    voices, voiceTombstones, // E1
  }), [kw, teams, feeds, alerts, urgent, social, watchlist,
       weatherCities, hiddenIndices, briefingExclude, briefingSources, myTeams, myTopics, removedTeams,
       voices, voiceTombstones]);

  // Apply a downloaded profile onto local state (+ localStorage), keying defensively.
  const applyCloudConfig = useCallback((cfg) => {
    if (!cfg || typeof cfg !== 'object') return;
    const put = (key, val, setter) => { if (val !== undefined && val !== null) { setter(val); sv(key, val); } };
    // Removal tombstones are UNIONed (never clobbered) with the local set, then the
    // pulled teams/myTeams are filtered through them. This is what stops an old cloud
    // profile that still holds a removed default from resurrecting it on sign-in.
    const mergedRemoved = Array.from(new Set([...(removedTeams || []), ...((Array.isArray(cfg.removedTeams) ? cfg.removedTeams : []))]));
    put('removedTeams', mergedRemoved, setRemovedTeams);
    const tomb = new Set(mergedRemoved);
    const dropTomb = (list, nameOf) => (Array.isArray(list) ? list.filter(t => !tomb.has(teamKeyOf(nameOf(t), t.league))) : list);
    put('kw', cfg.kw, setKw);
    put('teams', dropTomb(cfg.teams, t => t.team || t.name), setTeams);
    put('feeds', cfg.feeds, setFeeds);
    put('alerts', cfg.alerts, setAlerts);
    put('urgent', cfg.urgent, setUrgent);
    put('social', cfg.social, setSocial);
    put('watchlist', cfg.watchlist, setWatchlist);
    put('weatherCities', cfg.weatherCities, setWeatherCities);
    put('hiddenIndices', cfg.hiddenIndices, setHiddenIndices);
    put('briefingExclude', cfg.briefingExclude, setBriefingExclude);
    put('briefingSources', cfg.briefingSources, setBriefingSources);
    put('myTeams', cfg.myTeams ? dropTomb(normalizeMyTeams(cfg.myTeams), t => t.name) : cfg.myTeams, setMyTeams);
    put('myTopics', cfg.myTopics, setMyTopics);
    // E1: voices — same union-merge + tombstone contract as teams, via the model.
    const mergedVoiceTombs = Array.from(new Set([...(voiceTombstones || []), ...(Array.isArray(cfg.voiceTombstones) ? cfg.voiceTombstones : [])]));
    put('voiceTombstones', mergedVoiceTombs, setVoiceTombstones);
    if (cfg.voices !== undefined) {
      const mergedVoices = mergeVoices(voices, Array.isArray(cfg.voices) ? cfg.voices : [], mergedVoiceTombs);
      put('voices', mergedVoices, setVoices);
    }
  }, [removedTeams, voices, voiceTombstones]);

  const pullCloudProfile = useCallback(async (uid) => {
    if (!uid) return;
    const cfg = await loadProfileFromCloud(uid);
    applyCloudConfig(cfg);
    cloudLoadedRef.current = true;
  }, [applyCloudConfig]);

  // On load: adopt an existing session and pull its profile; then react to sign-in/out.
  useEffect(() => {
    if (!isCloudSyncEnabled()) return;
    // H4: only auto-load the Supabase client when a session is already present (stored or
    // in a magic-link return). Fresh/logged-out visitors defer it until they sign in.
    if (!hasCloudSession()) return;
    getUserId().then(uid => { if (uid) { setUserId(uid); pullCloudProfile(uid); } });
    const unsub = onAuthStateChange((user) => {
      const id = user?.id || null;
      setUserId(id);
      cloudLoadedRef.current = false;
      if (id) pullCloudProfile(id);
    });
    return unsub;
  }, [pullCloudProfile]);

  // Push config up whenever it changes (debounced), once signed in and pulled.
  useEffect(() => {
    if (!userId || !cloudLoadedRef.current) return;
    const t = setTimeout(() => {
      saveProfileToCloud(userId, cloudConfig);
      emitEvent('config_changed', { keys: Object.keys(cloudConfig) }, userId);
    }, 800);
    return () => clearTimeout(t);
  }, [userId, cloudConfig]);

  const handleSendMagicLink = async () => {
    const email = authEmail.trim();
    if (!email) return;
    setAuthStatus('sending');
    const { error } = await signInWithEmail(email);
    setAuthStatus(error ? 'error' : 'sent');
  };
  const handleSignOut = async () => { await signOut(); setUserId(null); setShowAuth(false); };

  const handleCustomizeSave = ({feeds:nf,kw:nk,alerts:na,urgent:nu,social:ns,watchlist:nw,teams:nt,weatherCities:nwx,hiddenIndices:ni,briefingExclude:nbe,briefingSources:nbs})=>{
    setFeeds(nf);sv('feeds',nf);
    setKw(nk);sv('kw',nk);
    setAlerts(na);sv('alerts',na);
    if(nu){setUrgent(nu);sv('urgent',nu);}
    setSocial(ns);sv('social',ns);
    if(nw){setWatchlist(nw);sv('watchlist',nw);}
    if(nt){
      setTeams(nt);sv('teams',nt);
      // Keep tombstones in sync with the Customize edit: un-tombstone every team kept
      // in the saved list, and tombstone any seeded team the edit removed — so both
      // Customize removes and the Following-row × stay removed across a cloud sync.
      const keptKeys = new Set(nt.map(t => teamKeyOf(t.team || t.name, t.league)));
      const removedByEdit = (teams || []).map(t => teamKeyOf(t.team || t.name, t.league)).filter(k => !keptKeys.has(k));
      setRemovedTeams(prev => {
        const next = Array.from(new Set([...prev.filter(k => !keptKeys.has(k)), ...removedByEdit]));
        sv('removedTeams', next); return next;
      });
    }
    if(nwx){setWeatherCities(nwx);sv('weatherCities',nwx);}
    if(ni!=null){setHiddenIndices(ni);sv('hiddenIndices',ni);}
    if(nbe!=null){setBriefingExclude(nbe);sv('briefingExclude',nbe);}
    if(nbs!=null){setBriefingSources(nbs);sv('briefingSources',nbs);}
    setShowPanel(false);refreshAll();
  };

  const openCustomize = (initialTab='keywords',initialCat='general')=>{
    setPanelInitial({tab:initialTab,cat:initialCat});setShowPanel(true);
  };

  // Phase 2: apply a route (category + optional subcategory) to app state and
  // refetch the feed. Called both by navigate() (user clicks) and popstate (back).
  const applyRoute = (category, subcategory, tertiary) => {
    setTab(category); setSubcat(subcategory || null); setTertiary(tertiary || null);
    setSearch('');setActiveKw(null);setActiveSrc(null);
    setMobileSearchOpen(false);
    // Z4: scroll is handled by the caller — navigate() jumps to top on a forward move, popstate
    // RESTORES the saved position (place-keeping), so applyRoute no longer forces top itself.
    const CAT_TABS = ['general','sports','business','finance','popculture','comedy','tech'];
    if (CAT_TABS.includes(category)) setLastFeedTab(category);
    // Refetch feed whenever the category changes (or first visit).
    if(!['saved','podcasts','social','sources'].includes(category)&&!(arts[category]||[]).length)loadCat(category);
    if(category==='business'&&!(arts.finance||[]).length)loadCat('finance'); // Markets news powers the merged Business+Markets "All" view
    if(category==='finance')loadMarketData();
  };

  // Phase 2/5: the URL is the single source of truth. navigate() writes the path
  // (/:category/:subcategory?/:team?), then applies it. Chips call this, never local state.
  // Z4: per-route scroll memory for place-keeping — remember where the user was on each path and
  // restore it on Back (within a few px), waiting until the lazy content is tall enough first.
  // Z4: scroll place-keeping via history.state (per-entry, so a later navigation can never clobber an
  // earlier entry's saved position — the path-keyed approach raced during navigation). Each entry
  // remembers its own scrollY; Back restores it, climbing as lazy sections grow the page.
  const restoringRef = useRef(false);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try { history.scrollRestoration = 'manual'; } catch {} // we own restoration, not the browser
    let raf = 0;
    const save = () => {
      raf = 0; if (restoringRef.current) return;
      try { history.replaceState({ ...(history.state || {}), _sy: window.scrollY }, ''); } catch {}
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(save); };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => { window.removeEventListener('scroll', onScroll); if (raf) cancelAnimationFrame(raf); };
  }, []);
  const restoreScroll = (target) => {
    if (!target || target <= 0) { restoringRef.current = false; window.scrollTo(0, 0); return; }
    restoringRef.current = true;   // freeze saves until we land, so back-nav scroll events can't clobber
    // The Home/feed surfaces load sections lazily, so on first paint the page is often shorter than
    // the saved position. CLIMB toward the target: each frame scroll to the current max (which brings
    // the next lazy section into its 600px preload margin and grows the page), until we reach target.
    let tries = 0;
    const tick = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const y = Math.min(target, Math.max(0, max));
      window.scrollTo(0, y);
      if (Math.abs(y - target) <= 4 || tries++ > 120) {
        // Settle pass: the auto-hiding header toggles as we climb, nudging content a few px; after it
        // stabilizes, snap once more to the exact target so Back lands within a couple of px.
        setTimeout(() => {
          const m = document.documentElement.scrollHeight - window.innerHeight;
          window.scrollTo(0, Math.min(target, Math.max(0, m)));
          restoringRef.current = false;
        }, 220);
        return;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };

  const navigate = (category, subcategory=null, tertiary=null) => {
    // S3.3: pause image enrichment briefly while Trending/Radar open, so its /api/extract calls don't
    // compete with the page's own fetches and delay the shell paint.
    if ((category === 'trending' || category === 'radar') && typeof window !== 'undefined') { try { window.__pauseEnrich = Date.now() + 1200; } catch {} }
    const path = buildPath(category, subcategory, tertiary);
    if (typeof window!=='undefined' && window.location.pathname !== path) {
      // Stamp the CURRENT entry with where we're leaving from, THEN push the new (top) entry.
      try { window.history.replaceState({ ...(window.history.state||{}), _sy: window.scrollY }, ''); } catch {}
      window.history.pushState({category,subcategory,tertiary}, '', path);
    }
    applyRoute(category, subcategory, tertiary);
    if (typeof window!=='undefined') window.scrollTo({top:0, behavior:'instant'}); // forward move starts at top
  };

  const handleTabChange = t => navigate(t, null, null);

  // I2 test hook: under ?debug=1 only, expose navigate() so headless before/after proofs
  // can reach any page deterministically at any width (the More-overflow menu is width-
  // dependent and brittle to drive by click). Zero cost when the flag is off.
  const [, __forceTick] = useState(0);
  useEffect(() => { if (DEBUG && typeof window !== 'undefined') { window.__nav = navigate; window.__openCustomize = openCustomize; window.__forceRender = () => __forceTick(n => n + 1); window.__scrollMem = () => (window.history.state || {});
    // X6: the active route (so the report's DOM-scoped blocks name their page) + a floor for
    // queueMsByCategory so EVERY category reports {ms,drained:0} when nothing drained — absence of a
    // key must never read as a stall. The enrichment effect overwrites the categories that drained.
    window.__dbg = window.__dbg || {}; window.__dbg.route = tab;
    const qm = (window.__dbg.queueMsByCategory = window.__dbg.queueMsByCategory || {});
    for (const c of Object.keys(CATS || {})) { if (!qm[c]) qm[c] = { ms: 0, drained: 0 }; }
  } });

  // Phase 2: back/forward buttons re-apply the URL as source of truth.
  useEffect(()=>{
    const onPop = (e) => {
      const target = (e && e.state && e.state._sy) || 0; // the returned-to entry's own saved scroll
      const r = parseRoute(); applyRoute(r.category, r.subcategory, r.tertiary);
      restoreScroll(target);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[]);

  // Pull-to-refresh wiring (mobile only — hook gates itself by scrollY=0 too)
  const { distance: ptrDistance } = usePullToRefresh(
    async () => {
      setRefreshing(true);
      // Z4: on the phone Home, stage general (0-shift pill) instead of replacing it; everywhere
      // else keep the destructive full refresh.
      const stage = isMobile && !!DEFAULT_FEEDS[tab] && !search && !activeKw && !activeSrc; // R49 H3: was Home only
      try { await (stage ? refreshStaged(tab) : refreshAll()); } finally { setRefreshing(false); }
    },
    { enabled: isMobile, threshold: 110 }
  );

  // Swipe left/right between categories on mobile — only on the SWIPE_PAGES category pages
  // (not Home/Customize/podcasts/…) and only when nothing is layered on top: the search input,
  // the More sheet, Customize, or the reader (M4.3: "any open overlay → OFF"). The reader/more
  // render outside the swipe region already; search is a top input over live content, so it
  // needs the explicit gate.
  const swipeHandlers = useSwipe(
    (dir) => {
      const idx = SWIPE_ORDER.indexOf(tab);
      if (idx === -1) return;
      const next = dir === 'left' ? idx + 1 : idx - 1;
      if (next >= 0 && next < SWIPE_ORDER.length) handleTabChange(SWIPE_ORDER[next]);
    },
    { enabled: isMobile && SWIPE_PAGES.includes(tab)
        && !mobileSearchOpen && !menuOpen && !showPanel && !readerArticle && !search }
  );

  const getRelated = (a,cat)=>{
    const matched=kwMatch(a,cat);if(!matched.length)return[];
    return(arts[cat]||[]).filter(x=>x.link!==a.link&&matched.some(k=>(x.title+(x.desc||'')).toLowerCase().includes(k.toLowerCase()))).slice(0,4);
  };
  // F9: related stories for the reader — EXISTING data only, no network fetch.
  // (1) the story's own cluster members (from clusterStories' _clusterMembers), then
  // (2) same-category siblings that share significant title words. Dedup, cap at 4.
  const getReaderRelated = (a)=>{
    if(!a) return [];
    const self=a.link;
    const members=(a._clusterMembers||[]).filter(x=>x&&x.link&&x.link!==self);
    const cat=a.cat||tab||'general';
    const pool=arts[cat]||[];
    const words=(a.title||'').toLowerCase().split(/\W+/).filter(w=>w.length>4);
    const sibs=pool
      .filter(x=>x.link&&x.link!==self&&!members.some(m=>m.link===x.link))
      .map(x=>{const t=(x.title+' '+(x.desc||'')).toLowerCase();return{x,n:words.reduce((s,w)=>s+(t.includes(w)?1:0),0)};})
      .filter(o=>o.n>0).sort((p,q)=>q.n-p.n).map(o=>o.x);
    const seen=new Set();const out=[];
    for(const x of [...members,...sibs]){ if(!seen.has(x.link)){seen.add(x.link);out.push(x);} if(out.length>=4)break; }
    return out;
  };

  // Reading stats derived from clicks + readLinks
  const readingStats = useMemo(() => {
    const total = readLinks.size;
    const topSources = Object.entries(clicks)
      .sort((a,b) => b[1]-a[1]).slice(0, 5)
      .map(([src, cnt]) => ({ src, cnt }));
    const catCounts = {};
    Object.values(arts).flat().forEach(a => {
      if (a.link && readLinks.has(a.link)) {
        catCounts[a.cat] = (catCounts[a.cat]||0) + 1;
      }
    });
    const topCats = Object.entries(catCounts).sort((a,b)=>b[1]-a[1]).slice(0,3);
    return { total, topSources, topCats };
  }, [clicks, readLinks, arts]);

  const NEWS_CATS = ['general','sports','business','bloom','tech','popculture','comedy','health'];
  const homeTrendingTopics = useMemo(() => getTrendingTopics(arts), [arts]);

  // ─── FEED PAGE ─────────────────────────────────────────────────────────
  // ─── SPORTS PAGE (v23) — Yahoo Sports rebuild ──────────────────────────
  // News-first sports vertical: dark scoreboard strip top, sport tabs (All/NFL/
  // NBA/MLB/CFB/CBB), favorite team pills with external links, then prioritized
  // stories feed. Yahoo Sports' actual layout pattern.
  // J3: SportsPage hoisted to a module-level component (see above); rendered below
  // as <SportsPage ctx={sportsCtx}/> so App re-renders do not remount it.

  // Generic entity mini-hub — Markets/Energy/etc. topics (no dedicated page before).
  // Scoped StateOfPlay + "Trending for [entity]" + the entity's deduped feed. Text
  // header only (no logo — sports teams keep their own Tier-3 page with a logo).
  const EntityHub = ({ cat, entity }) => {
    const cc = CATS[cat] || CATS.general;
    const q = entity.toLowerCase();
    const entityItems = useMemo(
      () => clusterStories(Object.values(arts).flat().filter(a => (a.title + ' ' + (a.desc || '')).toLowerCase().includes(q))),
      [arts, q]
    );
    const followed = isTopicFollowed(entity);
    return (
      <div className="page">
        <div className="entity-hub-header">
          <div className="entity-hub-title-wrap">
            <h1 className="entity-hub-title">{entity}</h1>
            <div className="entity-hub-sub">{entityItems.length} {entityItems.length === 1 ? 'story' : 'stories'} · {cc.label}</div>
          </div>
          <div className="entity-hub-actions">
            <button className={`entity-hub-btn ${followed ? 'on' : ''}`} onClick={() => toggleTopic(entity)}>{followed ? '★ Following' : '☆ Follow'}</button>
            <button className="entity-hub-btn" onClick={() => navigate(cat)}>← {cc.label}</button>
          </div>
        </div>
        {/* D2: wire Breaking into the entity hub SoP (this entity's category only). */}
        <StateOfPlay items={entityItems} meta={cc} onRead={onRead} onAsk={setChatContext} formatDate={fmtDate}
          breakingItems={(breakingItems||[]).filter(b=>b.cat===cat).slice(0,3)}/>
        <TrendingPills label={`Trending · ${entity}`} items={entityItems} onOpen={t => navigate(cat, 'topic', teamSlug(t))} isTopicFollowed={isTopicFollowed} toggleTopic={toggleTopic}/>
        <SourcesDisagree topic={entity} items={entityItems}/>
        {entityItems.length === 0
          ? <EmptyState message={`No recent stories mentioning “${entity}”.`} actionLabel="Refresh" onAction={() => loadCat(cat)}/>
          : <div className="snap-feed" data-no-swipe>
              {entityItems.slice(0, 20).map((a, i) => (
                <Fragment key={a.link || i}>
                  <SnapshotCard a={a} meta={cc} isSaved={isSavedFn(a)} onSave={onSave} onRead={onRead} onPerspectives={setPerspArticle} onAsk={setChatContext} formatDate={fmtDate} opinionLabel={opinionLabel(a)} hideImage={i>=3}/>
                  {i === 2 && <XPulse topic={entity} variant="feed"/>}
                </Fragment>
              ))}
            </div>}
      </div>
    );
  };

  // J3: FeedPage hoisted to a module-level component (see above); rendered below as
  // <FeedPage cat={tab} ctx={feedCtx}/> so App re-renders do not remount it.
  // AP11: stabilize the TopBar favTeams array (was rebuilt new every render → guaranteed prop churn).
  const topbarFavTeams = useMemo(() => [...teams, ...myTeams.map(t => ({ match: t.name, league: t.league }))], [teams, myTeams]);

  // ─── BRIEFING PAGE (v20) ───────────────────────────────────────────────
  // Full-page dedicated digest. Uses the same enhanced MorningBriefingInline
  // as before, plus a list of the source headlines that fed the AI and a
  // Customize link so users can adjust feeds driving the digest.
  // ─── BRIEFING PAGE (v24a rewrite) ──────────────────────────────────────
  // Morning Brew-style full read. Renders the same MorningBriefingInline
  // synthesis at top, then explicitly shows the 3-tier source methodology:
  //   Tier 1 — Priority briefing sources (Axios, Morning Brew, Morning Wire,
  //            Bloomberg) with their actual headlines used in the synthesis
  //   Tier 2 — Per-category top headlines (deduped against Tier 1, excluding
  //            Comedy) that fed the AI
  // This makes the briefing transparent: users can see WHAT went in and click
  // through to any source article. Solves the v22b complaint of "what sources?"
  // ── Briefing article row with AI summary, Explain, Listen, Share ──
  // I2: BriefingPage (+ its BriefingArticleItem) extracted to src/modules/briefing
  // (lazy). Rendered below via <Suspense>; every dependency is passed as a prop.


  // ─── PODCASTS PAGE ─────────────────────────────────────────────────────
  // I2: PodcastsPage extracted to src/modules/podcasts (lazy). Rendered below via
  // <Suspense> with a pod-card skeleton fallback; every dependency is passed as a prop.

  const SavedPage = () => (
    <div className="page">
      {/* Reading stats panel */}
      {(readingStats.total > 0 || readingStats.topSources.length > 0) && (
        <div className="stats-panel">
          <div className="stats-head">Your Reading Stats</div>
          <div className="stats-grid">
            <div className="stat-block">
              <div className="stat-num">{readingStats.total}</div>
              <div className="stat-label">Articles read</div>
            </div>
            <div className="stat-block">
              <div className="stat-num">{saved.length}</div>
              <div className="stat-label">Saved</div>
            </div>
            {readingStats.topSources.slice(0,1).map(s => (
              <div key={s.src} className="stat-block">
                <div className="stat-num">{s.cnt}</div>
                <div className="stat-label">from {s.src}</div>
              </div>
            ))}
          </div>
          {readingStats.topSources.length > 0 && (
            <div className="stats-sources">
              <div className="stats-sub-label">Top sources</div>
              {readingStats.topSources.map(s => (
                <div key={s.src} className="stats-source-row">
                  <span className="stats-source-name">{s.src}</span>
                  <span className="stats-source-bar" style={{width:`${Math.min(100,(s.cnt/readingStats.topSources[0].cnt)*100)}%`}}/>
                  <span className="stats-source-cnt">{s.cnt}</span>
                </div>
              ))}
            </div>
          )}
          {readingStats.topCats.length > 0 && (
            <div className="stats-cats">
              <div className="stats-sub-label">Top categories</div>
              <div className="stats-cat-chips">
                {readingStats.topCats.map(([c,cnt]) => {
                  const cc=CATS[c]||CATS.general;
                  return <span key={c} className="stats-cat-chip">{cc.label} ({cnt})</span>;
                })}
              </div>
            </div>
          )}
        </div>
      )}
      {saved.length===0
        ?<div className="empty-state" style={{paddingTop:'80px'}}><div className="empty-msg">No saved items yet<br/><span style={{fontSize:'var(--fs-label)',color:'var(--text3)'}}>Tap Save on any article or episode</span></div></div>
        :<div className="page-grid"><div className="feed-col"><span className="page-header saved-head" style={{marginBottom:'24px',display:'flex',alignItems:'center',justifyContent:'space-between',gap:'8px'}}>Saved — {saved.length} items<ListenButton target="page:saved" label="Play saved"/></span>{saved.map((a,i)=><SnapshotCard key={a.link||i} a={a} meta={CATS[a.cat]||CATS.general} isSaved={true} onSave={onSave} onRead={onRead} onPerspectives={setPerspArticle} onAsk={setChatContext} formatDate={fmtDate}/>)}</div></div>
      }
    </div>
  );

  // ─── SOURCES PAGE (v46) ─────────────────────────────────────────────────
  // Dedicated destination surfacing every feed powering the hub, grouped by
  // category, with live article counts, on/off status, and outbound links.
  // I2: SourcesPage extracted to src/modules/sources (lazy). Rendered below via
  // <Suspense>; every dependency is passed as a prop.

  // ─── FINANCE PAGE ──────────────────────────────────────────────────────
  const FinancePage = () => {
    const items=sorted('finance');
    const [expandedSym, setExpandedSym] = useState(null);
    const [chartPeriod, setChartPeriod] = useState('3M');
    const [showAllWatchlist, setShowAllWatchlist] = useState(false); // top 5 by default; toggle reveals the rest
    // Collapsible State of Play — shared shell behavior, per-category memory ('finance').
    const [sopCollapsed, setSopCollapsed] = useState(()=>ld('sopCollapsed_finance', false));
    const toggleSop = () => setSopCollapsed(v => { const nx = !v; sv('sopCollapsed_finance', nx); return nx; });

    const CHART_PERIODS = ['1D','5D','1M','3M','YTD','1Y'];
    const periodToTv = {'1D':'1D','5D':'5D','1M':'1M','3M':'3M','YTD':'YTD','1Y':'12M'};

    const fmtPrice=n=>n==null?'—':n.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
    const fmtChg=n=>n==null?'':(n>=0?'+':'')+n.toFixed(2);
    const fmtPct=n=>n==null?'':(n>=0?'+':'')+n.toFixed(2)+'%';

    // Markets data via the extracted module hook (single request + visible-only refresh).
    const { data: mkt, loading: mktLoading, error: mktErr, refresh: loadMarkets } = useMarkets();
    // (c) Finance news → clusterStories dedup → SnapshotCards. FMP payload, RSS fallback.
    const newsItems = useMemo(() => {
      const fmpNews = (mkt?.news||[]).map(n => ({
        title:n.title, link:n.url, desc:n.text||'', source:n.site||'Markets', pubDate:n.publishedDate, img:n.image||'',
      })).filter(a=>a.title&&a.link);
      return clusterStories(fmpNews.length ? fmpNews : items);
    }, [mkt, items]);
    return (
      <div className="page">
        <div className="fin-header fin-header-slim">
          <div className="fin-header-top">
            <div>
              <div className="fin-header-title">Markets</div>
              <div className="fin-header-sub">
                <span style={{color:'var(--text3)'}}>
                  {mktErr ? 'Live data unavailable — latest news below' : `Live via Financial Modeling Prep${mkt?.asOf?` · updated ${fmtDate(mkt.asOf)}`:''}`}
                </span>
              </div>
            </div>
            <div style={{display:'flex',alignItems:'center',gap:'12px'}}>
              <ListenButton target="page:finance"/>
              <button className="fin-refresh" onClick={loadMarkets} disabled={mktLoading}>
                {mktLoading?'⟳ Loading…':'↺ Refresh'}
              </button>
            </div>
          </div>
        </div>
        {/* Business + Markets filter pills — Markets is this page; All/Business route to the feed. */}
        <div className="sport-tabs" data-no-swipe style={{marginBottom:'12px'}}>
          <button className="sport-tab" onClick={()=>navigate('business')}>All</button>
          <button className="sport-tab" onClick={()=>navigate('business','business')}>Business</button>
          <button className="sport-tab active" onClick={()=>navigate('finance')}>Markets</button>
        </div>
        {/* Ticker rail + movers — extracted MarketsSurface module */}
        <MarketsSurface mkt={mkt} loading={mktLoading} error={mktErr}/>

        {/* ── STATE OF PLAY — collapsible top-stories block (shared shell) ── */}
        {/* D2: wire Breaking into the Markets/finance SoP (finance + business relevant). */}
        <StateOfPlay items={newsItems} meta={CATS.finance} onRead={onRead} onAsk={setChatContext} formatDate={fmtDate}
          collapsed={sopCollapsed} onToggleCollapse={toggleSop}
          breakingItems={(breakingItems||[]).filter(b=>b.cat==='finance'||b.cat==='business').slice(0,3)}/>

        <div className="fin-grid">
          <div className="fin-main">

            <section className="fin-watchlist">
              <div className="fin-section-head">
                <span className="fin-section-title">My Watchlist</span>
                <div style={{display:'flex',alignItems:'center',gap:'8px'}}>
                  {expandedSym && (
                    <div className="fin-period-row">
                      {CHART_PERIODS.map(p=>(
                        <button key={p} className={`fin-period-btn${chartPeriod===p?' active':''}`}
                          onClick={e=>{e.stopPropagation();setChartPeriod(p);}}>
                          {p}
                        </button>
                      ))}
                    </div>
                  )}
                  <button className="page-customize-btn" onClick={()=>openCustomize('watchlist','finance')}><IconGear/> Edit</button>
                </div>
              </div>
              <table className="fin-table">
                <thead><tr>
                  <th style={{textAlign:'left'}}>Symbol</th>
                  <th style={{textAlign:'left',paddingLeft:0}}>Name</th>
                  <th style={{textAlign:'right'}}>Price</th>
                  <th style={{textAlign:'right'}}>Chg</th>
                  <th style={{textAlign:'right'}}>%</th>
                </tr></thead>
                <tbody>
                  {watchlist.length===0&&<tr><td colSpan={5} className="fin-empty">No symbols yet — add some in Customize</td></tr>}
                  {(showAllWatchlist ? watchlist : watchlist.slice(0,5)).map(w=>{
                    const q=marketData[w.sym];const up=q&&q.chg>=0;
                    const isOpen = expandedSym === w.sym;
                    return (
                      <Fragment key={w.sym}>
                        <tr className={`fin-wl-row${isOpen?' expanded':''}`}
                          onClick={()=>setExpandedSym(isOpen ? null : w.sym)}>
                          <td className="fin-sym">{w.sym}</td>
                          <td className="fin-name">{w.name}</td>
                          <td className="fin-px">{q?fmtPrice(q.price):<em style={{color:'var(--text3)'}}>—</em>}</td>
                          <td className={`fin-px ${up?'fin-up':q?'fin-down':''}`}>{q?fmtChg(q.chg):''}</td>
                          <td className={`fin-px ${up?'fin-up':q?'fin-down':''}`}>
                            {q&&<span className="fin-pct-pill">{up?'▲':'▼'} {fmtPct(q.pct).replace('+','').replace('-','')}</span>}
                          </td>
                        </tr>
                        {isOpen && (
                          <tr className="fin-chart-row">
                            <td colSpan={5} className="fin-chart-cell">
                              <div className="fin-chart-wrap">
                                <div className="fin-period-pills">
                                  {CHART_PERIODS.map(p=>(
                                    <button key={p} className={`fin-period-pill${chartPeriod===p?' active':''}`}
                                      onClick={e=>{e.stopPropagation();setChartPeriod(p);}}>
                                      {p}
                                    </button>
                                  ))}
                                  <a className="fin-chart-ext" href={`https://finance.yahoo.com/chart/${w.sym}`}
                                    target="_blank" rel="noreferrer" onClick={e=>e.stopPropagation()}>
                                    Yahoo <ExternalLink size={11} aria-hidden="true" className="ic-nudge"/>
                                  </a>
                                </div>
                                <div className="fin-chart-links">
                                  <a className="fin-chart-link-btn primary" href={`https://finance.yahoo.com/chart/${w.sym}`} target="_blank" rel="noreferrer" onClick={e=>e.stopPropagation()}>
                                    Full Chart on Yahoo Finance
                                  </a>
                                  <a className="fin-chart-link-btn" href={`https://www.tradingview.com/chart/?symbol=${w.sym}`} target="_blank" rel="noreferrer" onClick={e=>e.stopPropagation()}>
                                    TradingView <ExternalLink size={11} aria-hidden="true" className="ic-nudge"/>
                                  </a>
                                  <a className="fin-chart-link-btn" href={`https://www.google.com/finance/quote/${w.sym}`} target="_blank" rel="noreferrer" onClick={e=>e.stopPropagation()}>
                                    Google Finance <ExternalLink size={11} aria-hidden="true" className="ic-nudge"/>
                                  </a>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                  {watchlist.length>5 && (
                    <tr className="fin-showmore-row">
                      <td colSpan={5} style={{textAlign:'center',padding:'2px 0'}}>
                        <button className="src-show-more" onClick={()=>setShowAllWatchlist(s=>{
                          const nx=!s;
                          if(!nx && expandedSym && !watchlist.slice(0,5).some(w=>w.sym===expandedSym)) setExpandedSym(null);
                          return nx;
                        })}>
                          {showAllWatchlist ? 'Show less ▴' : `+${watchlist.length-5} more ▾`}
                        </button>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </section>
            <section className="fin-news">
              <div className="fin-section-head">
                <span className="fin-section-title">Markets News</span>
                <button className="page-customize-btn" onClick={()=>openCustomize('sources','finance')}><IconGear/> Sources</button>
              </div>
              {newsItems.length===0
                ?<div className="empty-state"><div className="empty-icon"></div><div className="empty-msg">Loading Markets news…</div></div>
                :<div className="snap-feed" data-no-swipe style={{padding:'12px 0 0'}}>
                    {newsItems.slice(0, 15).map((a, i) => (
                      <Fragment key={a.link||i}>
                        <SnapshotCard a={a} meta={CATS.finance} isSaved={isSavedFn(a)} onSave={onSave} onRead={onRead} onPerspectives={setPerspArticle} onAsk={setChatContext} formatDate={fmtDate} opinionLabel={opinionLabel(a)} hideImage={i>=3}/>
                        {i===2 && <XPulse topic="Markets" variant="feed"/>}
                      </Fragment>
                    ))}
                  </div>
              }
              <SocialFollows cat="finance" social={social}/>
              <SourceFooter cat="finance" feeds={feeds} arts={arts}/>
            </section>
          </div>
          <Sidebar cat="finance" voicesNode={voicesStripFor('finance')} arts={arts} kw={kw} health={health} onAsk={setChatContext}
            activeKw={activeKw} setActiveKw={k=>{setActiveKw(k);setActiveSrc(null);}}
            activeSource={activeSrc} setActiveSource={s=>{setActiveSrc(s);setActiveKw(null);}}
            onTopicOpen={label => navigate('finance', 'topic', teamSlug(label))}
            onRead={onRead} showScoreboard={false}/>
        </div>
      </div>
    );
  };


  // ─── RENDER ────────────────────────────────────────────────────────────
  return (
    <>
      <FollowSourceContext.Provider value={{ isSourceFollowed, followSource, claimFollowFirst, releaseFollowFirst, toggleTopic, isTopicFollowed, muteTopic }}>
      <div className={`hub${dark?' dark':''}${ipadSections?' ipad-sections':''}`}>
        <TopBar tab={tab} setTab={handleTabChange} search={search} setSearch={setSearch}
          dark={dark} setDark={setDark}
          onCustomize={()=>openCustomize('keywords','general')} onRefresh={smartRefresh}
          breakingItems={breakingItems} onTickerClick={handleTickerClick}
          isMobile={isMobile}
          onOpenFullSearch={() => setSearchV2(true)}
          mobileSearchOpen={mobileSearchOpen}
          onMobileSearchToggle={() => setMobileSearchOpen(o => !o)}
          weatherCities={weatherCities}
          hiddenIndices={hiddenIndices}
          onAnalyze={() => setShowAnalyze(true)}
          searchHistory={searchHistory}
          trendingTopics={homeTrendingTopics}
          onAccount={()=>setShowAuth(true)} signedIn={!!userId}
          onAskChat={()=>setChatOpen(o=>!o)} chatOpen={chatOpen}
          favTeams={topbarFavTeams}
          onGoToSports={() => handleTabChange('sports')}/>

        {/* Pull-to-refresh indicator (mobile, touch-only) */}
        {isMobile && <PtrIndicator distance={ptrDistance} threshold={70} refreshing={refreshing}/>}

        {/* M4.1: swipe-to-change-category handlers live ONLY on the page-content wrapper, never
            on `.hub`. That structurally excludes the fixed chrome — the header/TopBar (with its
            More sheet + mobile search), the pull-to-refresh indicator, the overflow MenuSheet,
            BottomTabBar, CustomizePanel/ResolveModal, and the reader/chat/modals rendered outside
            `.hub` — so a thumb sliding across the bottom bar or header can never start a swipe.
            (Lower-risk than scattering data-no-swipe across every bar; enforced by m4-swipe-region.) */}
        {/* v24a: Today removed (its content folded into General page).
            BriefingPage restored as a dedicated full-read destination. */}
        {/* key={tab}: a fresh wrapper per page so a page CHANGE (e.g. Home's weather band, which
            is general-only, leaving the scroll-away header) is a mount, not a 49px move of a
            persistent element — keeps nav transitions off the CLS budget. It changes only on
            navigation, never on scroll, so the stable-identity / no-remount-on-scroll invariant
            (J-series) is untouched; the page components inside already mount per tab. */}
        <main className="hub-main" key={tab} {...swipeHandlers}>
        {(() => {
          // Entity mini-hub route: /:cat/topic/:slug for any non-sports category.
          // (Sports keeps its own Tier-3 team page, which handles tertiary itself.)
          const isEntityRoute = subcat === 'topic' && tertiary && tab !== 'sports';
          if (isEntityRoute) return <EntityHub cat={tab} entity={tertiary.replace(/-/g, ' ')}/>;
          return (
            <>
              {tab==='briefing'&&(
                <Suspense fallback={<BriefingSkeleton/>}>
                  {/* AO5: Morning Briefing "SmartBrief" row — top 3 newsletter headlines (compact). */}
                  <SmartBriefCard fetchNewsletters={fetchNewsletters} isOwner={!!userId} max={3} compact/>
                  <BriefingPage arts={arts} briefingExclude={briefingExclude} lastUpdated={lastUpdated}
                    briefingSourceList={briefingSourceList} loadCat={loadCat} handleTabChange={handleTabChange}
                    openCustomize={openCustomize} onRead={onRead} fetchAISummary={fetchAISummary} fmtDate={fmtDate}
                    CoverImg={CoverImg} MorningBriefingInline={MorningBriefingInline} ExplainContent={ExplainContent}
                    CATS={CATS} DEFAULT_FEEDS={DEFAULT_FEEDS} BRIEFING_EXCLUDE_CATS={BRIEFING_EXCLUDE_CATS}
                    PREVIEW_LABEL={PREVIEW_LABEL} LastUpdated={LastUpdated}/>
                </Suspense>
              )}
              {tab==='sports'&&<Suspense fallback={<SportsSkeleton/>}><SportsPage ctx={{
                tab, subcat, tertiary, arts, loading, kw, teams, myTeams, followedTeams, interests,
                activeTeam, activeKw, activeSrc, breakingItems, feeds, health, lastUpdated,
                pendingNew, recommended, search, sorted,
                setActiveTeam, setActiveKw, setActiveSrc, setChatContext, setPerspArticle, setSearch,
                navigate, onRead, onSave, isSavedFn, isReadFn, isTeamFollowed, isTopicFollowed,
                followTeam, unfollowTeam, toggleTopic, loadCat, applyPending, refreshAll,
                openCustomize, getRelated, voicesStripFor,
                CATS, CoverImg, EmptyState, IconGear, LEAGUES, LastUpdated, Sidebar,
                SourceFooter, SourcesDisagree, SportsScoreStrip, usePhoneWidth, TEAM_CHIPS, TeamBadge, TrendingPills,
                storyKey, fmtDate, teamSlug, teamScanKeyword, fetchDiscover, fetchWebSearch,
                ld, sv, opinionLabel,
              }}/></Suspense>}
              {/* M1: the phone Home is a dedicated sectioned surface. Desktop/iPad (and any
                  active filter/search) keep the existing FeedPage render unchanged. */}
              {tab==='general' && ((PHONE_SECTIONED_HOME && isMobile) || ipadSections) && !search && !activeKw && !activeSrc
                ? <Suspense fallback={<div className="page mobile-home" style={{minHeight:'100vh'}} aria-busy="true"/>}><MobileHome ctx={{
                    arts, breakingItems, loadCat, loading, lastUpdated, onRead, onSave, isSavedFn,
                    setChatContext, navigate, openCustomize, feeds, feedHealth,
                    favTeams: [...teams, ...myTeams.map(t=>({match:t.name, league:t.league}))],
                    CATS, storyKey, fmtDate, opinionLabel, HOUSTON_SOURCES, ActiveScoresBar, DEBUG,
                    setPerspArticle,
                    // Z5: phone Home Podcasts section — latest 3 episodes, lazy, collapses empty.
                    podEps, podLoading, loadPod, PODCAST_FEEDS, fmtDuration,
                    // Z4: "N new stories" pill reuses the staged-refresh machinery (pendingNew/applyPending).
                    pendingNew, applyPending,
                    // Z0: phone (<=640) = isMobile here; the lead renders text-first (no hero image).
                    // At 641-900 (ipad-portrait sections) isMobile is false, so the hero image stays.
                    isPhone: isMobile,
                  }}/></Suspense>
                : NEWS_CATS.filter(c=>c!=='sports').includes(tab)&&<FeedPage cat={tab} ctx={{
                showAlt,
                activeKw, activeSrc, applyPending, arts, breakingItems, briefingExclude, feedHealth,
                feeds, followTeam, followedTeams, handleTabChange, health, isSavedFn, isTeamFollowed,
                isTopicFollowed, kw, kwMatch, lastUpdated, loadCat, loading, myTeams, myTopics, navigate, onRead,
                onSave, openCustomize, pendingNew, recommended, refreshAll, refreshVoiceSignals, search,
                setActiveKw, setActiveSrc, setChatContext, setFeeds, setPerspArticle, setSearch, social,
                sorted, sourceRecs, srcWebLoading, srcWebResults, subcat, tab, teams, toggleTopic,
                unfollowTeam, urgent, voicesStripFor, webLoading, webResults, trendingHas,
                voiceFlagFn, voiceTiles: (voiceSignals[tab] || {}).tiles || [], localAreas, interests,
                onMuteInterest: muteTopic,
                signedIn: !!userId, // AO5: owner flag for the SmartBrief empty state
              }}/>}
              {tab==='finance'&&<FinancePage/>}
              {tab==='trending'&&(
                <div className="page trending-page">{/* R10: same page padding + max-width as every other page */}
                <Suspense fallback={<TrendRadarSkeleton/>}>
                  <TrendingV2Section variant="page" articles={Object.values(arts).flat()} interests={interests}
                    onFollow={(t)=>{ if(t&&t.term) toggleTopic(t.term); }}
                    onMute={muteTopic}
                    onSetInterests={()=>openCustomize('interests')}/>
                </Suspense>
                </div>
              )}
              {tab==='voices'&&<Suspense fallback={<TrendRadarSkeleton/>}><VoicesPage voices={voices} artsByCat={arts} seeds={seedQueue} isTracked={isTopicFollowed} onTrack={toggleTopic} onResolve={resolveVoiceFlow} onRemove={removeVoiceById} onRadar={()=>setTab('radar')}/></Suspense>}
              {tab==='radar'&&(
                <Suspense fallback={<TrendRadarSkeleton/>}>
                  <RadarPage articles={Object.values(arts).flat()} interests={interests} voices={voices}
                    onAddKeyword={(title)=>{ const kw=(title||'').split(/\s+/).slice(0,3).join(' '); if(kw) toggleTopic(kw); }}
                    onOpenItem={(t)=>{ if(t&&t.matchedKey){ /* open the cluster via search */ setSearch((t.term||'').toLowerCase()); setTab('general'); } }}/>
                </Suspense>
              )}
              {tab==='podcasts'&&(
                <Suspense fallback={<PodPageSkeleton/>}>
                  <PodcastsPage
                    podEps={podEps} podLoading={podLoading}
                    activePod={activePod} setActivePod={setActivePod}
                    podLimit={podLimit} setPodLimit={setPodLimit}
                    onSave={onSave} isSaved={isSavedFn} loadPod={loadPod}
                    fetchAISummary={fetchAISummary} fmtDate={fmtDate} fmtDuration={fmtDuration}
                    TakeawaysContent={TakeawaysContent} LastUpdated={LastUpdated}
                    PODCAST_FEEDS={PODCAST_FEEDS}
                    fetchListen={fetchListen} setChatContext={setChatContext}
                    ExplainContent={ExplainContent} ShareControl={ShareControl} PREVIEW_MIN={PREVIEW_MIN}/>
                </Suspense>
              )}
              {tab==='sources'&&(
                <Suspense fallback={<SourcesSkeleton/>}>
                  <SourcesPage arts={arts} feeds={feeds} openCustomize={openCustomize}
                    handleTabChange={handleTabChange} CATS={CATS} SOURCE_URLS={SOURCE_URLS} IconGear={IconGear}/>
                </Suspense>
              )}
              {tab==='saved'&&<SavedPage/>}
              {tab==='stateofplay'&&(
                <Suspense fallback={<SourcesSkeleton/>}>
                  <StateOfPlayPage ctx={{
                    arts, breakingItems, kw, health, onRead, setChatContext, fmtDate, setSearch,
                    isTopicFollowed, toggleTopic, isPromoItem, storyKey, CATS,
                    TrendingPills, PredictionMarkets, cleanSourceName,
                  }}/>
                </Suspense>
              )}
              {/* U7: URL-only living design-system reference (not in nav / More sheet). */}
              {tab==='design'&&(
                <Suspense fallback={<SourcesSkeleton/>}>
                  <DesignPage/>
                </Suspense>
              )}
            </>
          );
        })()}
        </main>

        {/* Mobile overflow menu sheet */}
        {menuOpen && (
          <MenuSheet
            tab={tab}
            onTabChange={handleTabChange}
            onClose={() => setMenuOpen(false)}
            onCustomize={() => openCustomize('keywords','general')}
            onRefresh={smartRefresh}
            dark={dark}
            setDark={setDark}
            search={search}
            onSearch={setSearch}
            savedCount={saved.length}
            trendingTopics={getTrendingTopics(Object.values(arts).flat(), 8)}
          />
        )}

        {/* R47: ONE root-level Listen player — survives tab changes; lazy until the first Listen tap. */}
        <ListenRoot/>
        {/* Mobile bottom tab bar */}
        <BottomTabBar
          tab={tab}
          onTabChange={handleTabChange}
          onMenuOpen={() => setMenuOpen(true)}
          onSearchOpen={() => setMobileSearchOpen(true)}
          onHomeReTap={() => { const rm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches; window.scrollTo({ top: 0, behavior: rm ? 'auto' : 'smooth' }); }}
        />

        {showPanel&&<Suspense fallback={null}><CustomizePanel feeds={feeds} kw={kw} alerts={alerts} urgent={urgent}
          aeAdded={Number(ld('feedsAEAdded',0))||0} showAlt={showAlt} onToggleAlt={toggleShowAlt} fetchRSS={fetchRSS}
          social={social} watchlist={watchlist} teams={teams} health={health} arts={arts}
          weatherCities={weatherCities} hiddenIndices={hiddenIndices}
          localAreas={localAreas} onToggleArea={toggleLocalArea}
          interests={interests} onCycleInterest={cycleInterest} onAddInterest={(type,label)=>{ if(type==='place'){ /* places live in localAreas */ if(!(localAreas||[]).includes(label)) toggleLocalArea(label); } else { toggleTopic(label); } }}
          briefingExclude={briefingExclude}
          briefingSources={briefingSources}
          initialTab={panelInitial.tab} initialCat={panelInitial.cat}
          voices={voices} onAddVoice={addOrUpdateVoice} removeVoiceById={removeVoiceById} reorderVoice={reorderVoice}
          onResolveVoice={resolveVoiceFlow} seedQueue={seedQueue} onAcceptSeed={resolveVoiceFlow} onSkipSeed={skipSeed} onFindVoices={findVoices} onImportAether={importAetherVoices} onSetVoices={(list)=>{setVoices(list||[]);try{sv('voices',list||[]);}catch{}}}
          onTestVoices={testVoices} voicesTest={voicesTest} searchKeyPresent={false}
          CATS={CATS} INDICES={INDICES} DEFAULT_WEATHER_CITIES={DEFAULT_WEATHER_CITIES} DEFAULT_SOCIAL={DEFAULT_SOCIAL}
          BRIEFING_PRIORITY_SOURCES={BRIEFING_PRIORITY_SOURCES} SOCIAL_META={SOCIAL_META}
          onClose={()=>setShowPanel(false)} onSave={handleCustomizeSave}/></Suspense>}
        {/* E2: Voices add+confirm discovery modal (lazy). */}
        {voiceResolve && <Suspense fallback={null}><ResolveModal voice={voiceResolve.voice} state={voiceResolve} onAccept={acceptCandidate} onClose={()=>setVoiceResolve(null)}/></Suspense>}
        {voiceFinder && <Suspense fallback={null}><VoiceFinderModal state={voiceFinder} onAdd={addFinderCandidate} onClose={()=>setVoiceFinder(null)} onRetry={()=>findVoices({category:voiceFinder.category,focus:voiceFinder.focus})}/></Suspense>}
      </div>
      {/* Floating AI chatbot — available on all pages (lazy; prefetched on idle). */}
      <Suspense fallback={null}>
      <ChatBot arts={arts} open={chatOpen} setOpen={setChatOpen}
        onNavigate={(path)=>{ const p=(path||'').split('/').filter(Boolean); navigate(p[0]||'general', p[1]||null, p[2]||null); }}
        fetchSummary={fetchAISummary}
        fetchListen={fetchListen}
        fetchWebSearch={fetchWebSearch}
        chatContext={chatContext}
        onClearContext={()=>setChatContext(null)}
        pageContext={pageContext}
        resolveDeepLink={({entities})=>{ for(const [lg,names] of Object.entries(TEAM_CHIPS)){ const hit=names.find(n=>{const w=n.toLowerCase().split(' ');return w.some(x=>entities.includes(x))||entities.some(k=>k.length>3&&n.toLowerCase().includes(k));}); if(hit) return `/sports/${lg}/${teamSlug(hit)}`; } return null; }}/>
      </Suspense>
      {/* D8: ?debug=1 scroll/render overlay (renders null unless the flag is on). */}
      <DebugOverlay/>
      {/* Inline article reader overlay */}
      {readerArticle && <Suspense fallback={null}><ArticleReader article={readerArticle} onClose={() => setReaderArticle(null)} onAskInChat={(a)=>setChatContext(a)}
        related={getReaderRelated(readerArticle)} onOpen={(a)=>setReaderArticle(a)}
        fetchAISummary={fetchAISummary} formatDate={fmtDate} previewLabel={PREVIEW_LABEL} TakeawaysContent={TakeawaysContent}/></Suspense>}
      {/* AJ1: Search v2 — elite full-search overlay (My feed / News / Web / Sources). */}
      {searchV2 && <Suspense fallback={null}><SearchV2Panel
        articles={Object.values(arts).flat()}
        initialQuery={search}
        onReadItem={(a)=>{ setSearchV2(false); if(a && a.link){ setReaderArticle(a); } }}
        onFollowSearch={(qq)=>{ toggleTopic(qq); }}
        onClose={() => setSearchV2(false)}/></Suspense>}
      {/* Perspectives panel (sources + X Pulse + AI key points) */}
      {perspArticle && <PerspectivesPanel article={perspArticle} onClose={() => setPerspArticle(null)}/>}
      {/* Paste & Brief panel */}
      {showAnalyze && <Suspense fallback={null}><AnalyzePanel onClose={() => setShowAnalyze(false)} fetchAISummary={fetchAISummary}/></Suspense>}
      {/* v26b: email magic-link sign-in */}
      {showAuth && <AuthModal onClose={()=>{setShowAuth(false);setAuthStatus('');}} onSend={handleSendMagicLink}
        status={authStatus} email={authEmail} setEmail={setAuthEmail} userId={userId} onSignOut={handleSignOut} dark={dark} setDark={setDark}/>}
      </FollowSourceContext.Provider>
    </>
  );
}
