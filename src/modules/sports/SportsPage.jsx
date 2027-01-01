// ─── SPORTS PAGE ──────────────────────────────────────────────────────────────
// Hoisted + extracted from App.jsx (J3 identity fix, then lazy-split to keep the entry
// bundle under budget). Pure module: every App-internal value AND the App-defined
// components/helpers it uses arrive through ONE ctx object (no circular import back into
// App). Lazy-loaded + idle/hover-prefetched; a skeleton is the Suspense fallback.
import { useState, useEffect, useMemo, useRef, useCallback, Fragment, lazy, Suspense } from 'react';
import { HAPPENING } from '../glance/flags.js';
const Happening = lazy(() => import('../glance/index.js').then(m => ({ default: m.Happening }))); // R166
import { registerSpeakable } from '../listen/registry.js'; // R47
import { ListenButton } from '../listen/ListenStub.jsx';
import { ExternalLink, Star, Trophy, X as XIcon } from 'lucide-react';
import { SourceImage, hasUsableImage } from '../source-image';
import { sportsHero } from './hero-rule.js'; // R63-3
import { splitSeen, sinceLabel, appliedLinks, isNewSince, getSessionLastVisit } from '../since/index.js'; // R49
import { NewStoriesPill, CaughtUp } from '../since/NewPill.jsx';
import { pickHero, countOutlets } from '../importance'; // V2.1b: Sports hero by importance, not image
import { rankSportsTop } from '../sports-rank/select'; // W4f: Top Stories by importance, ≤24h, ≤2 consecutive/source
import { TrendingEntities } from '../trending-v2/TrendingEntities'; // W2: Sports Trending = ranked entity list
import { SportsRail, MovesModule } from './SportsRail'; // W3/X1: Sports sidebar (Moves · Trending · Connections · My Teams)
import { teamBadgeReport, fetchTeamLogos } from './team-logos'; // X1: real followed-team logos, resolved independently of today's games
import { findConnections } from '../connections/connections'; // X1: Connections module in the sports rail (only when real)
import { TeamBadge } from './TeamBadge.jsx'; // R143
import { TEAM_CHIPS } from './team-chips.js';
import { SportsScoreStrip } from './ScoreStrip.jsx';
import { StateOfPlay } from '../state-of-play';
import { SnapshotCard } from '../snapshot-card';
import { XPulse } from '../x-pulse';
import { dbgRender, dbgMount, DEBUG } from '../debug';
import { isPromoItem } from '../breaking'; // K3: promo filter for the team wide/gap scans
import { CatIcon, SHOW_CHIP_ICONS } from '../cat-icon'; // U3: one quiet chip-icon treatment (off in Batch U)
import { selectTopHeadlines } from '../top-headlines/select.js';
import { laneVerdict, BETTING_RE, isPreview, isWager } from '../lanes/index.js';
import { outletFamily } from '../ranking/family.js'; // AV.2 B8 (D1): the outlet, never a feed section name // AV.2 J1c: junk never leads Sports
import { dekIsRedundant } from '../../../lib/titles.js'; // AV.2 A6: summary never repeats the headline // AV.2 A2: Top Headlines (sports lane) replaces Breaking-in-sports
import { TopHeadlines } from '../top-headlines/TopHeadlines.jsx';
import { isCore } from '../ranking/rank.js';
import { sameStory } from '../clustering/index.js';
import { R105_TOPICS } from '../hub/flags.js';
import { selectForMe } from '../interests/forMe.js'; // AV.2 A3: For Me (followed topics + teams) in the Sports rail
import { selectAlsoMoving } from '../also-moving/select.js';
import { ForYouLane, FORME_EDIT } from '../interests/ForYouLane.jsx';
import { AlsoMoving } from '../also-moving/AlsoMoving.jsx';
import { movesInjuries } from './rail-select.js';
import { composeLayout, storyKeysOf } from '../compose/composePage.js';
import { favScore, favTeamName } from './fav';
import { teamMatchEvidence } from './team-match.js'; // R37 // T3/V1c: whole-word niche-aware MY TEAMS scoring + named badge
import { clusterStories } from '../clustering'; // T3: was used on Tier-3 team pages but never imported (ReferenceError)
import { ChipRow } from '../chip-row/ChipRow'; // V1b: the shared executive tab bar (league row)

// U4d: the Sports category page no longer renders the up-front State-of-Play card (SoP is removed
// from every category page). The selection (selectStateOfPlay) still runs — only the render is gated,
// so nothing downstream changes. The team drill-down's own StateOfPlay (its main content) is kept.
// AV.2: the SHOW_SPORTS_SOP dead hoist (gated off since X3c) is deleted — Top Headlines leads the rail.
const wideMQ = () => typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(min-width:1101px)').matches;

// Per-league keyword sets (lifted to module scope, P5) so the feed filter AND the index-tile
// counts share ONE source of truth — a tile's number is exactly what selecting it would show.
const SPORT_KWS = {
  nfl:   ['nfl','football','quarterback','touchdown','super bowl','running back','wide receiver','defensive end','nfc','afc','nfl draft'],
  nba:   ['nba','basketball','lakers','celtics','warriors','knicks','heat','bulls','playoffs','nba draft','three-pointer','slam dunk'],
  mlb:   ['mlb','baseball','world series','yankees','dodgers','cubs','home run','pitcher','bullpen','batting average','mlb draft'],
  cfb:   ['cfb','college football','ncaa football','sec','big ten','acc','pac-12','big 12','cfp','bowl game','heisman'],
  cbb:   ['cbb','college basketball','ncaa','march madness','final four','ncaa tournament','big east','sweet 16'],
  cbase: ['college baseball','ncaa baseball','cws','college world series','super regional','sec baseball','acc baseball','big 12 baseball','d1baseball','college world'],
  racing:['horse racing','thoroughbred','derby','stakes','jockey','paddock','furlong','harness racing','horse race','breeders cup','kentucky derby','preakness','belmont'],
  golf:  ['golf','pga tour','masters','us open golf','british open','ryder cup','tiger woods','golfer','birdie','bogey','fairway','tee shot','pga championship','lpga'],
};

// R102: CB's own order of the league tabs. "All" stays first; the ones CB never moved keep today's order.
const leagueTabs = (tabs, { leagues }) => { if (!leagues) return tabs; const at = t => (t.key === 'all' ? -1 : leagues.indexOf(t.key) + 1 || 99); return [...tabs].sort((a, b) => at(a) - at(b)); };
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
} // R157: moved from App.jsx, unchanged
export function SportsPage({ ctx }) {
  const { hubCtx, TopicSlot, tab, subcat, tertiary, arts, loading, kw, teams, myTeams, followedTeams, interests = [], activeTeam, activeKw, activeSrc, breakingItems, feeds, health, lastUpdated, pendingNew, search, sorted, setActiveTeam, setActiveKw, setActiveSrc, setChatContext, setPerspArticle, setSearch, navigate, onRead, onSave, isSavedFn, isTeamFollowed, isTopicFollowed, followTeam, unfollowTeam, toggleTopic, loadCat, applyPending, openCustomize, voicesStripFor, CATS, EmptyState, LEAGUES, LastUpdated, Sidebar, SourceFooter, SourcesDisagree, stripParts, usePhoneWidth, storyKey, fmtDate, teamSlug, fetchDiscover, fetchWebSearch, ld, sv, opinionLabel } = ctx;
    dbgRender('SportsPage'); // D8: ?debug=1 render counter (no-op when off)
    useEffect(() => dbgMount('SportsPage'), []); // J1: remount counter (no-op when off)
    // I3: SportsPage no longer subscribes to the scores store — the live-score tile strip
    // (SportsScoreStrip) subscribes itself and hosts the poll. So a score tick re-renders
    // ONLY the strip, not this whole page (feed, team rails, State of Play). This is the
    // Sports-twitch fix: App +0 (I1) AND SportsPage +0 on a tick.
    // Phase 2: subcategory comes from the URL (never local state). Chips navigate.
    const sportTab = subcat || 'all'; // 'all' | 'nfl' | 'nba' | 'mlb' | 'cfb' | 'cbb' | 'cbase' | 'racing' | 'golf'
    const setSportTab = (key) => navigate('sports', key === 'all' ? null : key);
    // Tier 3: team page driven by the URL's 3rd segment (/sports/:league/:team).
    const teamName = (sportTab !== 'all' && tertiary)
      ? ((TEAM_CHIPS[sportTab] || []).find(n => teamSlug(n) === tertiary)
         || tertiary.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase()))
      : null;
    const teamFollowed = !!(teamName && isTeamFollowed(teamName, sportTab));
    // activeTeam/setActiveTeam now live in App state (survives SportsPage remounts).
    // Collapsible State of Play — shared shell behavior, per-category memory ('sports').
    const [sopCollapsed, setSopCollapsed] = useState(()=>ld('sopCollapsed_sports', false));
    const toggleSop = () => setSopCollapsed(v => { const nx = !v; sv('sopCollapsed_sports', nx); return nx; });
    const [sportWebResults, setSportWebResults] = useState([]);
    const [sportWebLoading, setSportWebLoading] = useState(false);
    // Coverage-Gap stories for the active team, folded into the team's State of
    // Play list as tagged rows (Pass G item 9) — no standalone panel.
    const [teamGapItems, setTeamGapItems] = useState([]);
    // Wide multi-source scan for the active team (Pass K item 1). The team story feed
    // must not be scoped to ESPN's sports feed alone — it runs the same wide scan as
    // Coverage Gap (any outlet that mentions the team), so niche/local teams (e.g. the
    // Rockets) surface real stories instead of an empty state. Covers BOTH the URL-driven
    // Tier-3 team page (teamName) and the My-Teams hub (activeTeam).
    const [teamWideItems, setTeamWideItems] = useState([]);
    // Resolve the active team entity for the wide scan. Two entry points with DIFFERENT
    // field shapes, so we normalize:
    //   • Tier-3 team page: teamName is a clean chip name ("Clemson"), league = URL tab
    //     key ("cfb").
    //   • My-Teams hub: activeTeam.match is the search term ("Clemson", "Houston Texans"),
    //     activeTeam.team is a DISPLAY label ("Clemson FB", "UK Basketball"), and
    //     activeTeam.league is an ESPN slug ("college-football").
    // We search on the MATCH term (never the display label) and keep a set of filter
    // "needles" — the match phrase, its mascot/last word, and the display label — so a
    // suffixed label like "Clemson FB" or a city-prefixed "Houston Texans" still matches
    // real headlines ("Clemson beats…", "Texans sign…").
    const teamEntity = useMemo(() => {
      if (teamName) return { name: teamName, league: sportTab, needles: [teamName] };
      if (activeTeam) {
        const match = activeTeam.match || activeTeam.team || '';
        const last = match.split(/\s+/).filter(Boolean).pop();
        return { name: match, league: activeTeam.league, needles: [match, last, activeTeam.team].filter(Boolean) };
      }
      return null;
    }, [teamName, sportTab, activeTeam]);
    const teamEntityName = teamEntity && teamEntity.name;
    const teamEntityLeague = teamEntity && teamEntity.league;
    useEffect(() => {
      let alive = true;
      if (!teamEntityName) { setTeamWideItems([]); return () => { alive = false; }; }
      const kw = teamScanKeyword(teamEntityName, teamEntityLeague);
      fetchDiscover('sports', [kw], [], 'feed').then(r => { if (alive) setTeamWideItems(((r && r.items) || []).filter(a => !isPromoItem(a))); });
      return () => { alive = false; };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [teamEntityName, teamEntityLeague]);
    // Keep only wide-scan rows that name the team — match ANY needle (the scoped query
    // already narrows the search; this just drops an adjacent headline clustering merged).
    const teamWideFiltered = useMemo(() => {
      if (!teamEntity) return [];
      const needles = teamEntity.needles.map(n => (n || '').toLowerCase()).filter(Boolean);
      return teamWideItems.filter(a => { const t = (a.title || '').toLowerCase(); return needles.some(n => t.includes(n)); });
    }, [teamWideItems, teamEntity]);

    // v36: Fetch web results when a specific league tab is active
    useEffect(() => {
      if (sportTab === 'all') { setSportWebResults([]); return; }
      const SPORT_TAB_QUERIES = {
        nfl: 'NFL football news today', nba: 'NBA basketball news today',
        mlb: 'MLB baseball news today', cfb: 'college football news today',
        cbb: 'college basketball news today', cbase: 'college baseball news today',
        racing: 'horse racing news today', golf: 'PGA Tour golf news today',
      };
      const q = SPORT_TAB_QUERIES[sportTab] || `${sportTab} sports news`;
      setSportWebLoading(true);
      fetchWebSearch(q).then(r => { setSportWebResults(r); setSportWebLoading(false); });
    }, [sportTab]);

    const cc = CATS.sports;
    // D8: memoize — `sorted('sports')` returns a NEW array of NEW objects every call,
    // so calling it raw gave `allItems` a fresh identity each render, which made the
    // `sportItems` and `teamItems` memos (that depend on it) recompute on EVERY render
    // and never cache. `sorted` is a stable useCallback, so this recomputes only when
    // its inputs actually change.
    const allItems = useMemo(() => { const own = sorted('sports'), more = sorted('general').filter(isPreview); return more.length ? [...own, ...more] : own; }, [sorted]); // R145: a game preview that came through a News feed is found here
    // X1: followed-team logos, resolved ONCE from the ESPN teams endpoint and cached 24h, so a team
    // with no game today still shows its crest (not a monogram). Best-effort; ESPN is 403 in the
    // sandbox (NEEDS-DEVICE) — on failure nothing caches and the monogram fallback renders.
    const railTeams = useMemo(() => [...(teams || []), ...(myTeams || []).map(t => ({ match: t.name, name: t.name, league: t.league }))], [teams, myTeams]);
    useEffect(() => { fetchTeamLogos(railTeams).then(byKey => { if (DEBUG && typeof window !== 'undefined') { const W = (window.__dbg = window.__dbg || {}); W.teamBadgeInput = { teams: railTeams, byKey, report: teamBadgeReport }; } }).catch(() => {}); }, [railTeams]); // R23: teamBadgeReport input
    // X1: Connections in the sports rail — only real cross-category bridges (usually empty on a
    // sports-only page, which is correct: the module hides when there is nothing genuine).
    const railConnections = useMemo(() => findConnections(allItems, { kw, max: 3, catLabel: c => (CATS[c]?.label) || c }), [allItems, kw, CATS]);
    // AF4.2: Breaking-in-sports — heavily-covered (>=3 real outlets, >=1 core) stories in the last 2h,
    // with a +1 boost for the reader's followed teams. Only on the "All" overview.
    // AV.2 A2: Breaking-in-sports is retired — Top Headlines (sports lane) is computed below, after the
    // hero + grid are known, so it can exclude them (one story, one place).
    const [isWide, setIsWide] = useState(wideMQ);
    const phoneW = usePhoneWidth(); // R49 H2
    const [showOlder, setShowOlder] = useState(false);
    // AV.2 A6 (D9-1): the hero whose image FAILED (404/blank/logo) renders as the white text hero.
    const [heroImgFailedFor, setHeroImgFailedFor] = useState('');
    // AV.2 A3: Sports Latest never ends early — "Load more" adds 20 rows (resets on league/team change).
    const [sportsLimit, setSportsLimit] = useState(30);
    useEffect(() => { setSportsLimit(30); }, [sportTab, activeTeam]);
    useEffect(() => { if (typeof window === 'undefined' || !window.matchMedia) return undefined; const mq = window.matchMedia('(min-width:1101px)'); const on = () => setIsWide(mq.matches); mq.addEventListener ? mq.addEventListener('change', on) : mq.addListener(on); return () => { mq.removeEventListener ? mq.removeEventListener('change', on) : mq.removeListener(on); }; }, []);
    const isLoading = loading.sports;
    // AQ3: the news area never shows a bare empty box. After ≤3s of loading with nothing (or on an
    // outright empty result), fall back to sports stories already loaded in OTHER feeds + a Retry.
    const [slowSports, setSlowSports] = useState(false);
    useEffect(() => { if (!isLoading) { setSlowSports(false); return undefined; } const id = setTimeout(() => setSlowSports(true), 3000); return () => clearTimeout(id); }, [isLoading]);
    const borrowedSports = useMemo(() => {
      const RE = /\b(nfl|nba|mlb|nhl|football|basketball|baseball|hockey|soccer|playoff|touchdown|quarterback|coach|season|game|match|league|championship|tournament|standings|texans|astros|rockets|cowboys|wildcats|cardinals|olympics|world cup)\b/i;
      const seen = new Set(); const out = [];
      for (const [c, list] of Object.entries(arts || {})) { if (c === 'sports') continue; for (const a of (list || [])) { if (!a || !a.title || !a.link || !RE.test(a.title)) continue; const k = storyKey(a); if (seen.has(k)) continue; seen.add(k); out.push(a); if (out.length >= 8) break; } if (out.length >= 8) break; }
      return out;
    }, [arts, storyKey]);

    // Filter teams by sport tab — pill rail respects tab
    const visibleTeams = useMemo(() => {
      if (sportTab === 'all') return teams;
      const leagueKey = sportTab;
      const L = LEAGUES.find(x => x.key === leagueKey);
      if (!L) return []; // golf/racing/cbase have no LEAGUE entry — use keyword filter only
      return teams.filter(t => t.sport === L.sport && t.league === L.league);
    }, [teams, sportTab]);

    // Filter+sort stories: optionally team-locked, optionally sport-locked.
    // Favorites float to top: any item mentioning ANY team in `teams` gets
    // boosted unless a specific team filter is active.
    const sportItems = useMemo(() => {
      let items = allItems;
      if (activeTeam) {
        const m = (activeTeam.match || '').toLowerCase();
        const teamShort = (activeTeam.team || '').toLowerCase();
        items = items.filter(a => {
          const text = (a.title + ' ' + (a.desc||'')).toLowerCase();
          return text.includes(m) || (teamShort.length > 3 && text.includes(teamShort));
        });
        // Fold in the wide multi-source scan (Pass K item 1) so the team feed isn't
        // limited to ESPN/CBS — any outlet that covers this team surfaces here.
        const have = new Set(items.map(storyKey));
        items = [...items, ...teamWideFiltered.filter(a => !have.has(storyKey(a)))];
      } else if (sportTab !== 'all') {
        // Sport-tab filter: keep articles mentioning any team in this sport,
        // OR keep any article from sport-specific kw (broad fallback).
        const teamsInSport = visibleTeams.map(t => (t.match||'').toLowerCase());
        const sportKws = SPORT_KWS[sportTab] || [];
        items = items.filter(a => {
          const t = (a.title + ' ' + (a.desc||'')).toLowerCase();
          return teamsInSport.some(m => m && t.includes(m)) || sportKws.some(k => t.includes(k));
        });
      } else {
        // AF2.1: main Sports ("All") EXCLUDES racing & golf — they have their own chips, so a
        // horse-racing or golf item no longer clutters the main league feed. (Only when nothing is
        // filtered to a team.) Niche single-interest coverage stays one tap away under its chip.
        const nicheKws = [...(SPORT_KWS.racing || []), ...(SPORT_KWS.golf || [])];
        items = items.filter(a => {
          const t = (a.title + ' ' + (a.desc||'')).toLowerCase();
          return !nicheKws.some(k => t.includes(k));
        });
      }
      // Favorite-team prioritization: bubble articles mentioning user's teams to top. T3: whole-word
      // match + a racing/golf story never scores for a stick-and-ball team (no false "★ MY TEAMS"
      // badge on a "Kentucky Derby" story for UK Basketball).
      const favNiche = [...(SPORT_KWS.racing || []), ...(SPORT_KWS.golf || [])];
      const scored = items.map(a => ({ ...a, _favScore: favScore(a, teams, { nicheKws: favNiche }), _favTeam: favTeamName(a, teams, { nicheKws: favNiche }) }));
      scored.sort((a, b) => {
        if (b._favScore !== a._favScore) return b._favScore - a._favScore;
        return new Date(b.pubDate) - new Date(a.pubDate);
      });
      return scored;
    }, [allItems, activeTeam, sportTab, teams, visibleTeams, teamWideFiltered]);

    // Hero = first article with image
    // Tier 3: team feed reuses the Phase 2 engine (narrower query) + clusterStories.
    const teamItems = useMemo(() => {
      if (!teamName) return [];
      const q = teamName.toLowerCase();
      const local = clusterStories(allItems.filter(a => (a.title + ' ' + (a.desc||'')).toLowerCase().includes(q)));
      // Merge the wide multi-source scan (Pass K item 1) — stories from ANY outlet that
      // mention the team, not just the reader's ESPN/CBS sports feeds. Local (richer:
      // images, descriptions) first, then wide-scan rows not already present.
      const have = new Set(local.map(storyKey));
      const merged = [...local, ...teamWideFiltered.filter(a => !have.has(storyKey(a)))];
      return merged.sort((a, b) => new Date(b.pubDate || 0) - new Date(a.pubDate || 0));
    }, [teamName, allItems, teamWideFiltered]);
    const teamHero = teamItems.find(a => a.img) || null;

    // Fetch the team's Coverage-Gap items (widely-covered team news the reader's
    // own sports sources missed) to fold into the team State of Play list.
    useEffect(() => {
      let alive = true;
      if (!teamName) { setTeamGapItems([]); return () => { alive = false; }; }
      const srcs = (feeds.sports || []).filter(f => f.on).map(f => f.name);
      fetchDiscover('sports', [teamName], srcs).then(r => { if (alive) setTeamGapItems(((r && r.items) || []).filter(a => !isPromoItem(a))); });
      return () => { alive = false; };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [teamName]);

    // V2.1b: Sports hero = highest-IMPORTANCE cluster ≤24h, image-independent (was the first item that
    // merely HAD an image — which let a 1-day-old Thoroughbred photo lead over a fresh 6-outlet NFL
    // story). A text hero shows when the winner has no usable image.
    // AV.2 J1c (B3/D9-5): betting, ESPN auto pages ("(Dec 13, 2026) Live Score"), listings, memes and
    // game threads never lead — they stay in Latest. Falls back to everything only if nothing is clean.
    const leadOk = a => laneVerdict(a, 'sports').ok;
    const leadPool = sportItems.filter(leadOk);
    const heroPool = leadPool.length ? leadPool : sportItems;
    const heroBy = (pool, o) => { const p = pickHero(pool, { now: Date.now(), cat: 'sports', keywords: Object.values(kw || {}).flat(), followedTeams: teams || [], marketTrigger: false }, { storyKey, usableImage: hasUsableImage, now: Date.now(), ...o }); return p && p.hero && { ...p.hero, _heroSkipped: p.skipped }; };
    const heroEvidence = a => { for (const tm of (teams || [])) { const e = teamMatchEvidence(a.title, tm); if (e) return e; } return null; }; // R37
    // R63-3: the ranking picks, the rule confirms — a 1-outlet story leads only on a verified My Teams match.
    const { hero: lead, why: heroWhy } = sportsHero(heroBy(heroPool) || leadPool.find(a => a.img) || leadPool[0] || sportItems[0] || null, heroPool,
      { outletsOf: countOutlets, isMyTeam: heroEvidence, rank: pool => (pool.length ? heroBy(pool, { minCandidates: 1 }) : null) });
    const heroHasImg = !!lead && hasUsableImage(lead.img) && heroImgFailedFor !== (lead.link || lead.title);
    const setHeroImgFailed = () => lead && setHeroImgFailedFor(lead.link || lead.title);
    // AV.2 A6 (D9-3): a summary that repeats the headline (≥0.8 token overlap) is hidden, and a trailing
    // source name ("… Miami NBC Sports") is stripped.
    const heroDesc = (() => {
      if (!lead || !lead.desc) return '';
      let d = String(lead.desc).trim();
      const src = String(lead.source || '').trim();
      if (src) d = d.replace(new RegExp(`\\s*[-–—|·]?\\s*${src.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`, 'i'), '').trim();
      return d && !dekIsRedundant(lead.title, d) ? d : '';
    })();
    // O4: one story once per PAGE. Dedupe the feed by storyKey (title-key, the same rule Home
    // uses) so a syndicated copy of the lead — or of another story — can't reappear as a list
    // row or a second grid card.
    const feedSeen = new Set();
    if (lead) feedSeen.add(storyKey(lead));
    let feedItems = sportItems.filter(a => {
      if (a === lead) return false;
      if (lead && sameStory(a, lead)) return false; // AV.2 B8: the hero's story never repeats as a grid card / row (near-identical titles, other outlet)
      const k = storyKey(a);
      if (feedSeen.has(k)) return false;
      feedSeen.add(k);
      return true;
    });
    if (feedItems.length === 0 && sportItems.length > 0) { feedItems = sportItems.filter(a => a !== lead && !(lead && sameStory(a, lead))); } // never blank when stories exist — B8: but never a copy of the hero
    // T4: State of Play claims the heat-ranked TOP of the feed FIRST (so the up-front card shows the
    // stories actually driving the day, not the low-heat leftovers O4 handed it), then the hero grid
    // and the list render what SoP did NOT take — one story once per page, the same claim-order Home
    // uses (SoP/Top Stories before the feed). The rail + the <=1100 hoist both rank from `feedItems`
    // and so render exactly this same top set, disjoint from the grid/list below.
    // AV.2 A6: the SILENT State-of-Play claim is REMOVED here too (X3c removed it everywhere else). On the
    // main Sports view State of Play renders nowhere, yet its top ≤5 stories were withheld from the hero,
    // grid and Latest — they simply vanished (a betting item, a followed-team story). The composer
    // (spLayout) now places every story explicitly.
    const feedAfterSop = feedItems;
    // W4f: on the main Sports view, order the Top-Stories remainder by IMPORTANCE (≤24h, ≤2 consecutive
    // rows per source, betting/DFS sunk by the −40 penalty) so the 12-outlet story leads a betting promo
    // or a 2-day-old bracketology item. A followed-team view keeps its fav/recency order.
    const topOrdered = activeTeam
      ? feedAfterSop
      : rankSportsTop(feedAfterSop, { now: Date.now(), followedTeams: teams || [], keywords: SPORT_KWS[sportTab] || [] });
    // The hero grid (gn-row) and the list below it draw from this ordered remainder, so they are
    // disjoint from each other AND from State of Play. The grid takes its 3 cards image-first.
    // R47: Sports digest = the top stories this view shows, in order (followed teams lead via rankSportsTop).
    const spSpeakRef = useRef([]); spSpeakRef.current = topOrdered;
    useEffect(() => registerSpeakable('page:sports', 'Sports', 'page', () => ({ title: 'Sports',
      items: (spSpeakRef.current || []).filter(a => a && a.title).slice(0, 5).map((a, i) => ({ id: a.link || String(i), kind: 'story', text: `${a.title}.${(a._clusterSize || 1) > 1 ? ` ${a._clusterSize} outlets.` : ''}` })) })), []);
    const showGrid = !activeTeam && topOrdered.length > 0;
    const gridCards = showGrid
      ? topOrdered.filter(leadOk).slice(0, 6).filter(a => a.img).slice(0, 3).concat(topOrdered.filter(leadOk).slice(0, 6).filter(a => !a.img)).slice(0, 3)
      : [];
    const gridKeys = new Set(gridCards.map(storyKey));
    // AV.2 A2: TOP HEADLINES — sports lane, scoped to the league tab (falls back to all Sports when the
    // tab has <3), excluding the hero + grid (by key and cluster sibling); its member keys leave the list.
    const thPlaced = [lead, ...gridCards].filter(Boolean);
    const thMatchers = railTeams.map(t => String(t.match || t.name || '').trim().split(/\s+/).pop().toLowerCase()).filter(w => w.length > 3);
    const thOpts = { lane: 'sports', isCore, keyOf: storyKey, exclude: new Set(thPlaced.map(storyKey)), isClaimed: a => thPlaced.some(t => sameStory(a, t)), followedTeam: thMatchers.length ? (a => thMatchers.some(w => new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(a.title || ''))) : null, max: 8 };
    let thRows = (activeSrc || search) ? [] : selectTopHeadlines(sportItems, thOpts);
    if (!activeSrc && !search && sportTab !== 'all' && thRows.length < 3) thRows = selectTopHeadlines(allItems, thOpts);
    const thKeys = new Set(thRows.flatMap(r => r.memberKeys || [r.key]));
    // C1: Sports rivalDelta — ESPN / Yahoo Sports top 10 (feed order) vs the Sports hero + Top Headlines.
    if (DEBUG) import('../rival-delta/index.js').then(m => { try { ((window.__dbg = window.__dbg || {}).__pageOf = window.__dbg.__pageOf || {}).rivalDelta = 'sports'; (window.__dbg = window.__dbg || {}).rivalDelta = m.rivalDelta({ cat: 'sports', items: allItems, ours: [...(lead ? [lead] : []), ...thRows.map(r => ({ ...(r.item || {}), title: r.title }))] }); } catch { /* */ } }).catch(() => {});
    // R31: the Sports hero block — MY TEAMS label straight from what the hero renders
    if (DEBUG && typeof window !== 'undefined') { ((window.__dbg = window.__dbg || {}).__pageOf = window.__dbg.__pageOf || {}).heroInfo = 'sports'; window.__dbg.heroInfo = lead ? { title: (lead.title || '').slice(0, 90), source: lead.source, outlets: countOutlets(lead), why: heroWhy, skipped: lead._heroSkipped || [], myTeamsLabel: !!lead._favTeam, myTeamsTeam: lead._favTeam || null, matchEvidence: heroEvidence(lead) } : null; }
    if (DEBUG) { window.__dbg = window.__dbg || {}; const rj = []; selectTopHeadlines(sportItems, { ...thOpts, rejected: rj }); ((window.__dbg = window.__dbg || {}).__pageOf = window.__dbg.__pageOf || {}).topHeadlines = 'sports'; window.__dbg.topHeadlines = { cat: 'sports', lane: 'sports', rows: thRows.map(r => ({ title: (r.title || '').slice(0, 70), source: r.source, outlets: r.outlets, core: r.core, ageMin: r.ageMin, breaking: r.breaking, myTeam: r.myTeam })) }; window.__dbg.topHeadlinesDropped = rj.slice(0, 40).map(x => ({ title: String(x.title || '').slice(0, 60), reason: x.reason })); }
    // AV.2 A3: the Sports page is composed in ONE precedence pass, like every other page:
    //   hero → grid → Top Headlines → For Me → Also Moving → Moves & injuries → Latest (remainder).
    // For Me / Also Moving / Moves register their keys, so nothing repeats across main column + rail.
    const ks = a => storyKeysOf(a, storyKey);
    const latestPool = (activeTeam ? feedItems : topOrdered.filter(a => !gridKeys.has(storyKey(a)))).filter(a => !thKeys.has(storyKey(a)));
    const plain = !activeTeam && !activeSrc && !search;
    const teamLabel = a => { const hay = `${a.title || ''}`; /* R20 (b): team in the TITLE only */ const t = (railTeams || []).find(t => { const w = String(t.match || t.name || '').trim().split(/\s+/).pop(); return w && w.length > 3 && new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(hay); }); return t ? (t.name || t.match) : null; };
    const spForMeDiag = plain ? {} : { rows: 0, hiddenReason: 'filter-active' };
    const spForMe = plain ? selectForMe(latestPool, { interests, storyKey, extraMatch: teamLabel, diag: spForMeDiag }) : [];
    if (DEBUG && typeof window !== 'undefined') { window.__dbg = window.__dbg || {}; window.__dbg.forMe = { page: 'sports', ...spForMeDiag }; } // R6
    const spAlso = plain ? selectAlsoMoving(latestPool, { storyKey, cat: 'sports', followedTeams: (railTeams || []).map(t => t.name || t.match).filter(Boolean) }) : [];
    const spMoves = plain ? movesInjuries(allItems, railTeams, Date.now(), { max: 5 }) : [];
    const spLayout = composeLayout([
      { id: 'topStories', rows: thPlaced, keysOf: ks, keep: true },
      { id: 'topHeadlines', rows: thRows, keysOf: r => r.memberKeys || [r.key], keep: true },
      { id: 'forMe', rows: spForMe, keysOf: r => ks(r.item) },
      { id: 'alsoMoving', rows: spAlso, keysOf: r => ks(r.item) },
      { id: 'moves', rows: spMoves, keysOf: ks },
      { id: 'latest', rows: latestPool, keysOf: ks },
    ]);
    const listItems = spLayout.slots.latest.slice(0, sportsLimit);
    // R49 H2 (phone): the last-seen boundary — older rows wait under "Earlier".
    const cut = plain && phoneW ? splitSeen(listItems) : null;
    const sportsMoreN = spLayout.slots.latest.length - listItems.length;
    const forMeNode = spLayout.slots.forMe.length || (FORME_EDIT && plain) ? <ForYouLane sports ctx={hubCtx} rows={spLayout.slots.forMe} onRead={onRead} formatDate={fmtDate}/> : null;
    const alsoMovingNode = spLayout.slots.alsoMoving.length ? <AlsoMoving rows={spLayout.slots.alsoMoving} onRead={onRead} formatDate={fmtDate}/> : null;
    const movesRows = spLayout.slots.moves;
    // AV.2 A6 (D9-4 guarantee 2): each followed team's latest headline (newest, never a betting item)
    // for the rail's My Teams box — replaces the removed middle list.
    const teamNews = (() => {
      const out = {};
      const byNew = [...allItems].sort((x, y) => new Date(y.pubDate || 0) - new Date(x.pubDate || 0));
      for (const t of railTeams || []) {
        const nm = String(t.name || t.team || t.match || '').trim(); if (!nm) continue;
        const w = nm.split(/\s+/).pop(); if (!w || w.length < 3) continue;
        const re = new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
        const a = byNew.find(x => x && x.title && !BETTING_RE.test(x.title) && !isWager(x) && ((x._favTeam && x._favTeam.toLowerCase() === nm.toLowerCase()) || re.test(x.title)));
        if (a) out[nm.toLowerCase()] = a;
      }
      return out;
    })();
    if (DEBUG) { window.__dbg = window.__dbg || {}; window.__dbg.layout = { cat: 'sports', forMe: spLayout.slots.forMe.length, alsoMoving: spLayout.slots.alsoMoving.length, moves: movesRows.length, latest: spLayout.slots.latest.length, dropped: spLayout.dropped.length }; }

    // League pills are text-only (Pass J item 7): lucide-react has no per-league
    // glyphs and emoji rendered inconsistently. Team pills below carry real icons
    // (TeamBadge). "All" gets a lucide Trophy so the leading pill still reads as sports.
    // T3: short labels so the league row never truncates ("College Base…") or wraps; the full name
    // stays in aria-label. `minCount` hides a thin league (College Baseball) until it has ≥5 stories.
    const SPORT_TABS = [
      { key:'all',    label:'All',             icon:Trophy },
      { key:'nfl',    label:'NFL' },
      { key:'nba',    label:'NBA' },
      { key:'mlb',    label:'MLB' },
      { key:'cfb',    label:'CFB',  full:'College Football' },
      { key:'cbb',    label:'CBB',  full:'College Basketball' },
      { key:'cbase',  label:'CBase', full:'College Baseball', minCount:5 },
      { key:'racing', label:'Racing', full:'Horse Racing' },
      { key:'golf',   label:'Golf' },
    ];

    // P5: per-league story counts for the index tiles — the SAME keyword + team-name predicate
    // the feed uses, so "NFL 12" means selecting NFL shows 12. Computed once over the sports pool.
    const leagueCounts = useMemo(() => {
      const counts = { all: allItems.length };
      for (const key of Object.keys(SPORT_KWS)) {
        const kws = SPORT_KWS[key];
        const teamNames = ((TEAM_CHIPS && TEAM_CHIPS[key]) || []).map(n => (n || '').toLowerCase()).filter(Boolean);
        counts[key] = allItems.filter(a => {
          const t = (a.title + ' ' + (a.desc || '')).toLowerCase();
          return kws.some(k => t.includes(k)) || teamNames.some(m => t.includes(m));
        }).length;
      }
      return counts;
    }, [allItems]);

    // Keep the active subcategory chip scrolled into view (on load + on change).
    const sportTabsRef = useRef(null);
    useEffect(() => {
      const el = sportTabsRef.current?.querySelector('.cat-chip.active'); // V1b: league row is now ChipRow tabs
      if (el?.scrollIntoView) el.scrollIntoView({ inline:'center', block:'nearest', behavior:'smooth' });
    }, [sportTab]);

    const feedRef = useRef(null);
    const scrollToFeed = () => {
      const el = feedRef.current;
      if (!el) return;
      const top = el.getBoundingClientRect().top + window.scrollY - 72;
      window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    };

    return (
      <div className="page sports-page">

        {/* ── SCORES — live scoreboard, anchored at the very top of the ribbon ── */}
        {!teamName && <SportsScoreStrip parts={stripParts} sportTab={sportTab} teams={[...teams, ...myTeams.map(t=>({match:t.name, league:t.league}))]}/>}
        <NewStoriesPill n={(pendingNew.sports||[]).length} onTap={()=>applyPending('sports')}/>{/* R63-1: below the scoreboard */}

        {/* ── LEAGUES (V1b) — the shared executive underline-TAB bar (ChipRow variant="tabs"), the
            same component as every category's sub-topic row. Counts are muted tabular numerals. A thin
            league (College Baseball, minCount) and 0-count leagues are hidden unless selected. ── */}
        {/* R47: Listen rides at the end of the leagues tab row — no extra chrome row (A5 order, V1b ≤230px). */}
        <div ref={sportTabsRef} className="sports-tabs-wrap" data-wh-row={HAPPENING || undefined}>
          <ChipRow
            variant="tabs"
            ariaLabel="Leagues"
            showIcons={SHOW_CHIP_ICONS}
            active={sportTab}
            onSelect={(k)=>{ setSportTab(k); setActiveTeam(null); setTimeout(scrollToFeed,80); }}
            items={leagueTabs(SPORT_TABS, hubCtx).filter(t => {
              if (t.key === 'all' || sportTab === t.key) return true;
              if ((hubCtx.hideL || []).includes(t.key)) return false; // R102: hidden in Edit my hub
              const n = leagueCounts[t.key] || 0;
              if (t.minCount && n < t.minCount) return false; // T3: thin league hidden until it fills
              return n > 0;                                    // 0-count leagues hidden (except selected)
            }).map(t => ({
              key: t.key, label: t.label, title: t.full || t.label,
              icon: t.icon,
              count: undefined, // W1: league tabs are label-only (counts removed; leagueCounts still gates thin/empty leagues above)
            }))}
          />
          {HAPPENING && !teamName && <span className="wh-slot"><Suspense fallback={null}><Happening page="sports" arts={arts} onRead={onRead} ctx={{ followedTeams: teams || [], keywords: Object.values(kw || {}).flat() }}/></Suspense></span>}
          <ListenButton target="page:sports"/>
        </div>

        {/* ── MY TEAMS strip (V1b, Yahoo "My Teams" influence) — a fixed "MY TEAMS" label on the left
            then a horizontally-scrolling row of followed teams: a 20px ESPN logo (same source the
            scoreboard loads; neutral monogram fallback, no coloured initials circle) + the short name,
            no borders. A click routes into the existing team hub. Strip height ≤44px. ── */}
        {!teamName && !activeSrc && !search && followedTeams.length > 0 && (
          <div className="my-teams-strip" data-no-swipe aria-label="My Teams">
            <span className="my-teams-strip-label">My Teams</span>
            <div className="my-teams-strip-scroll">
              {followedTeams.map((t, i) => (
                <button key={`${t.slug}-${t.league}-${i}`}
                  className={`my-teams-item${activeTeam && activeTeam.team===t.team && activeTeam.league===t.league ? ' active' : ''}`}
                  title={t.team}
                  onClick={()=>{ setActiveTeam(activeTeam && activeTeam.team===t.team ? null : t); setTimeout(scrollToFeed,80); }}>
                  <TeamBadge name={t.team} league={t.league} size={20}/>
                  <span className="my-teams-item-name">{t.team}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* V1d: the 127px "Local Teams" box moved OUT from above the hero — it pushed Top Stories
            down. It is now a compact "My Teams" list AFTER Top Stories (below the grid). */}

        {/* ── TEAM CHIP RAIL (Tier 3) — reuses sport-tabs styling ── */}
        {TEAM_CHIPS[sportTab] && (
          <div className="sport-tabs" data-no-swipe style={{marginTop:'-4px'}}>
            <button className={`sport-tab ${!teamName?'active':''}`} onClick={()=>navigate('sports', sportTab)}>
              All {SPORT_TABS.find(s=>s.key===sportTab)?.label||''}
            </button>
            {TEAM_CHIPS[sportTab].map(n => {
              const s = teamSlug(n);
              return (
                <button key={s} className={`sport-tab ${tertiary===s?'active':''}`} onClick={()=>navigate('sports', sportTab, s)}>
                  <TeamBadge name={n} league={sportTab} size={16}/>
                  {n}
                </button>
              );
            })}
          </div>
        )}

        {/* ── TEAM PAGE (Tier 3) — StateOfPlay + SnapshotCards + XPulse, follow star ── */}
        {teamName && (
          <>
            <div className="sport-league-header">
              <div className="sport-league-header-left">
                <TeamBadge name={teamName} league={sportTab} size={40}/>
                <div>
                  <h2 className="sport-league-title">{teamName}</h2>
                  <div className="sport-league-count">{sportTab.toUpperCase()}</div>
                </div>
              </div>
              <div style={{display:'flex',gap:'8px',alignItems:'center'}}>
                <button className="sport-league-all-btn" onClick={()=> teamFollowed ? unfollowTeam({name:teamName, league:sportTab}) : followTeam(teamName, sportTab)}>
                  {teamFollowed ? <><Star size={11} fill="currentColor" aria-hidden="true"/> Following</> : <><Star size={11} aria-hidden="true"/> Follow</>}
                </button>
                <button className="sport-league-all-btn" onClick={()=>navigate('sports', sportTab)}>← All {SPORT_TABS.find(s=>s.key===sportTab)?.label}</button>
              </div>
            </div>
            <div className="page-grid">
              <div className="feed-col">
                {/* Coverage Gap is folded into this list as "Not in your sources" rows
                    (Pass G item 9) — no standalone "You may be missing this" panel. */}
                {/* D2: wire Breaking into the Sports team/league page SoP (sports-relevant only). */}
                <StateOfPlay items={teamItems} meta={CATS.sports} onRead={onRead} onAsk={setChatContext} formatDate={fmtDate}
                  collapsed={sopCollapsed} onToggleCollapse={toggleSop} gapItems={teamGapItems}
                  breakingItems={(breakingItems||[]).filter(b=>b.cat==='sports').slice(0,3)}/>
                <TrendingEntities label={`Trending · ${teamName}`} items={teamItems} onOpen={t=>setSearch(t.toLowerCase())}/>
                <SourcesDisagree topic={teamName} items={teamItems}/>
                {teamItems.length === 0
                  ? <EmptyState message={`No recent stories for .`} actionLabel="Refresh" onAction={()=>loadCat('sports')}/>
                  : <div className="snap-feed" data-no-swipe>
                      {teamItems.slice(0,20).map((a,i)=>(
                        <Fragment key={a.link||i}>
                          <SnapshotCard a={a} meta={CATS.sports} isSaved={isSavedFn(a)} onSave={onSave} onRead={onRead} onPerspectives={setPerspArticle} onAsk={setChatContext} formatDate={fmtDate} opinionLabel={opinionLabel(a)} hideImage={i>=3}/>
                          {i===2 && <XPulse topic={teamItems[0].title} story={teamItems[0]} variant="feed"/>}
                        </Fragment>
                      ))}
                    </div>}
              </div>
              <Sidebar cat="sports" voicesNode={voicesStripFor('sports')} arts={arts} kw={kw} health={health}
                activeKw={activeKw} setActiveKw={k=>{setActiveKw(k);setActiveSrc(null);}}
                activeSource={activeSrc} setActiveSource={s=>{setActiveSrc(s);setActiveKw(null);}}
                onRead={onRead}/>
            </div>
          </>
        )}

        {/* My Teams photo-thumbnail cards removed from the hero area — replaced by the
            My Teams pill ribbon under the league tabs (routes into the team-hub via
            setActiveTeam). Scores now sit at the very top of the page. */}

        {/* ── LEAGUE HEADER — ESPN hero banner (only when league tab active) ── */}
        {sportTab !== 'all' && !teamName && !activeTeam && (() => {
          const lt = SPORT_TABS.find(st => st.key === sportTab);
          return (
            <div className="sport-league-header">
              <div className="sport-league-header-left">
                {lt?.emoji && <span className="sport-league-emoji">{lt.emoji}</span>}
                <div>
                  <h2 className="sport-league-title">{lt?.label}</h2>
                  {sportItems.length === 0 && <div className="sport-league-count">No stories yet — refresh to load</div>}
                  <div className="sport-league-sub">Top Stories · Trending News</div>
                </div>
              </div>
              <button className="sport-league-all-btn" onClick={()=>setSportTab('all')}>← All Sports</button>
            </div>
          );
        })()}

        {/* ── TEAM HUB — ESPN team page header when team is active ── */}
        {activeTeam && (
          <div className="team-hub">
            <div className="team-hub-header">
              <div>
                <div className="team-hub-title"><TeamBadge name={activeTeam.team} league={activeTeam.league} size={24}/> {activeTeam.team}</div>{/* R13: the shared badge, not the emoji */}
                <div className="team-hub-count">{activeTeam.league?.toUpperCase()}</div>
              </div>
              <div style={{display:'flex',alignItems:'center',gap:'8px'}}>
                {activeTeam.espnUrl && <a className="team-hub-link" href={activeTeam.espnUrl} target="_blank" rel="noreferrer"><span>ESPN</span> <ExternalLink size={12} aria-hidden="true" style={{verticalAlign:"-1px"}}/></a>}
                {activeTeam.teamUrl && <a className="team-hub-link" href={activeTeam.teamUrl} target="_blank" rel="noreferrer"><span>Team Site</span> <ExternalLink size={12} aria-hidden="true" style={{verticalAlign:"-1px"}}/></a>}
                <button className="team-hub-clear" onClick={()=>setActiveTeam(null)}><XIcon size={12} aria-hidden="true"/> Clear</button>
              </div>
            </div>
          </div>
        )}

        {/* State of Play moved into the sidebar (Pass J item 2). */}

        {/* ── HERO + FEED ── */}
        {!teamName && <div className="page-grid" ref={feedRef}>
          <div className="feed-col">
            {/* Hero lead article */}
            {lead && (
              <article data-card-tier="lead" data-img-src={heroHasImg ? lead.img : ''} data-img-state={heroHasImg ? 'usable' : 'empty'} className={`sports-hero${heroHasImg ? '' : ' sports-hero-noimg'}`} onClick={()=>onRead(lead)}>{/* R13: the report reads the PAINTED hero */}
                {/* V2.1b: a TEXT hero (importance winner with no usable image) drops the image box
                    entirely — no empty dark panel. The badge then rides above the headline. */}
                {heroHasImg && (
                  <div className="sports-hero-img">
                    <SourceImage src={lead.img} variant="lead" className="cover-img" alt="" onFail={() => setHeroImgFailed(true)}/>
                    {lead._favTeam && <span className="sports-hero-fav">★ MY TEAMS · {lead._favTeam}</span>}
                  </div>
                )}
                <div className="sports-hero-text">
                  {!heroHasImg && lead._favTeam && <span className="sports-hero-fav sports-hero-fav-text">★ MY TEAMS · {lead._favTeam}</span>}
                  <h1 className="sports-hero-title">{lead.title}</h1>
                  {heroDesc && <p className="sports-hero-desc">{heroDesc}</p>}
                  <div className="sports-hero-meta">
                    <span className="sports-hero-source">{outletFamily(lead.source, lead.title) || lead.source}</span>
                    <span>·</span>
                    <span>{fmtDate(lead.pubDate)}</span>
                  </div>
                </div>
              </article>
            )}

            {/* S4: State of Play up front on single-column widths (<=1100) — directly after the
                lead, before the long feed. The rail copy (buried at the bottom when the rail
                stacks) is hidden <=1100 via CSS. CB: State of Play is the draw on Sports. */}
            {/* 3-column story grid — ESPN visual punch for top stories */}
            {showGrid && (
              <div className="gn-row" style={{marginBottom:'24px'}}>
                {gridCards.map((a, i) => (
                  <article key={i} data-card-tier="row" className="gn-card" onClick={()=>onRead(a)}>
                    {hasUsableImage(a.img) && <div className="gn-card-img"><SourceImage src={a.img} variant="row" className="cover-img" alt="" source={a.source} cat={a.cat}/></div>}{/* A6 (D9-2): no grey placeholder box when there is no real image */}
                    <h3 className="gn-card-title">{a.title}</h3>
                    <div className="gn-card-meta">
                      <span className="gn-card-source">{outletFamily(a.source, a.title) || a.source}</span>
                      <span>·</span><span>{fmtDate(a.pubDate)}</span>
                      {a._favScore > 0 && <Star size={11} aria-hidden="true" style={{marginLeft:'4px',color:'var(--amber)'}} fill="currentColor"/>}
                    </div>
                  </article>
                ))}
              </div>
            )}

            {/* AV.2 A2: narrow (<1101) — Top Headlines directly after Top Stories (≤5, Show more). */}
            {!isWide && !teamName && <TopHeadlines rows={thRows} onRead={onRead} compact/>}
            {/* AV.2 A3: narrow Sports order — Moves & injuries right after Top Headlines (rail stacks the rest). */}
            {!isWide && !teamName && <MovesModule rows={movesRows} onRead={onRead}/>}

            {/* AV.2 A6 (D9-4): the middle "My Teams" story list is REMOVED. Nothing about CB's teams is lost:
                (1) followed-team stories carry ★ in Top Stories / Latest (never above the betting demotion);
                (2) the rail's My Teams box shows each team's latest headline + next/last game, tappable;
                (3) a breaking followed-team story is in Sports and General Top Headlines (★ My Team);
                (4) the chip row stays (tap = filter Latest to that team); (5) For Me includes team stories. */}
            {isLoading && !feedItems.length && !slowSports
              ? <div aria-busy="true" aria-label="Loading sports">{Array.from({length:5}).map((_,i)=>(
                  <div key={i} className="fc-skeleton"><div className="fc-skeleton-title"/><div className="fc-skeleton-line"/><div className="fc-skeleton-line" style={{width:'60%'}}/></div>
                ))}</div>
              : feedItems.length === 0
                ? (borrowedSports.length > 0 && !activeTeam
                    ? <>
                        {/* AQ3: never a bare empty box — show sports stories already loaded in other feeds + Retry. */}
                        <div className="sport-borrowed-note">{isLoading ? 'Still loading sports — showing related stories from your other feeds' : 'Sports feeds are slow right now — related stories from your other feeds'} <button className="sport-retry-inline" onClick={()=>loadCat('sports')}>Retry</button></div>
                        {borrowedSports.map((a, i) => (
                          <SnapshotCard key={'b'+i} a={a} meta={CATS.sports||{}} isSaved={isSavedFn(a)} onSave={onSave} onRead={onRead} onPerspectives={setPerspArticle} onAsk={setChatContext} formatDate={fmtDate} hideImage/>
                        ))}
                      </>
                    : <EmptyState message={activeTeam ? `No stories for ${activeTeam.team} yet.` : `Sports feeds are slow right now.`} actionLabel="Retry" onAction={()=>loadCat('sports')}/>)
                : <>
                    {R105_TOPICS && !activeTeam && !activeSrc && !activeKw && !search && <TopicSlot ctx={hubCtx} page="sports"/>}
                    {(cut ? (showOlder ? [...cut[0], ...cut[1]] : cut[0]) : listItems).map((a, i) => (
                      <Fragment key={a.link||i}>
                        {cut && showOlder && i === cut[0].length && <CaughtUp label={sinceLabel()} n={cut[1].length} open/>}
                        <SnapshotCard a={a} meta={CATS.sports||{}} isSaved={isSavedFn(a)} onSave={onSave} onRead={onRead} onPerspectives={setPerspArticle} onAsk={setChatContext} formatDate={fmtDate} hideImage={i >= 6} newSince={phoneW && (appliedLinks.has(a.link) || isNewSince(a.pubDate, getSessionLastVisit()))}/>
                      </Fragment>
                    ))}
                    {cut && !showOlder && <CaughtUp label={sinceLabel()} n={cut[1].length} onOpen={() => setShowOlder(true)}/>}
                    {sportsMoreN > 0 && (!cut || showOlder) && <button className="feed-load-more" onClick={() => setSportsLimit(n => n + 20)}>Load more</button>}
                  </>
            }

            {/* v36: Web results for active league tab */}
            {sportTab !== 'all' && (sportWebResults.length > 0 || sportWebLoading) && (
              <div className="web-fallback">
                <div className="rail-label" style={{margin:'24px 0 12px'}}>From the Web</div>
                {sportWebLoading && <div style={{fontSize:'var(--fs-meta)',color:'var(--text3)',fontStyle:'italic',padding:'10px 0'}}>Searching the web…</div>}
                {sportWebResults.map((r,i) => (
                  <a key={i} className="web-result" href={r.link} target="_blank" rel="noreferrer">
                    <div className="web-result-title">{r.title}</div>
                    {r.desc && <div className="web-result-desc">{r.desc.slice(0,160)}</div>}
                    <div className="web-result-src">{r.source}{r.pubDate && <span className="web-result-date"> · {fmtDate(r.pubDate)}</span>}</div>
                  </a>
                ))}
              </div>
            )}

            {lastUpdated.sports && (
              <div style={{display:'flex',justifyContent:'flex-end',padding:'8px 0'}}>
                <LastUpdated timestamp={lastUpdated.sports} onRefresh={() => loadCat('sports')}/>
              </div>
            )}
            {/* R13: the bottom "My Teams" emoji-card shelf is gone — it duplicated the rail's My Teams
                module (which now carries the one Edit entry point, and stacks under the feed below 1101px). */}
            <SourceFooter cat="sports" feeds={feeds} arts={arts}/>
          </div>

          {/* State of Play scoping across Sports (three cases, three answers):
              • "All" overview (sportTab==='all', no team) → SHOW (top-level category).
              • League view (a specific league, no team) → HIDE — league-wide trending
                is noise unless you follow every team; sopItems is null.
              • Team hub (activeTeam set) → SHOW, scoped to that team (sportItems is
                already team-filtered). The Tier-3 team page renders its own in-column
                StateOfPlay in the teamName block above. */}
          {/* X1: the Sports-specific rail, top → bottom: Moves & injuries · Trending · Connections
              (only when real) · My Teams (last). The Scores & Schedule module is gone — the top
              scores strip is the only schedule surface. */}
          <SportsRail teams={railTeams} topHeadlines={isWide ? <TopHeadlines rows={thRows} onRead={onRead}/> : null}
            moves={isWide ? movesRows : []} forMe={forMeNode} alsoMoving={alsoMovingNode} teamNews={teamNews}
            feedItems={allItems} connections={railConnections.filter(c => !(c.lead && spLayout.used.has(storyKey(c.lead))))} onRead={onRead} onEditTeams={()=>openCustomize('teams','sports')}
            onOpenEntity={t=>setSearch(String(t).toLowerCase())}/>
        </div>}
      </div>
    );
}
