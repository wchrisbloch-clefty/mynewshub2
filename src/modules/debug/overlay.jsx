// Y5: the HEAVY, ?debug=1-only part of the debug module — the on-screen overlay and the device-report
// blob builder. It is split out of ./index so it can be code-split: index.jsx lazy-imports this file
// only when DEBUG is on, so NONE of this (nor the Y3.1 image-report scan) ships in the initial chunk
// that every normal pageview downloads. The light counters (DEBUG, dbg, dbgRender…) stay in ./index,
// eagerly loaded, because they are called synchronously in render paths.
import { EDITOR_ON, readSaved } from '../editor/labels.js';
import { useEffect, useRef, useState } from 'react';
import { labelAgreement, slowFeedsReport, PAGE_KEYS } from './label-agree.js'; // R15, R21
import { dbg } from './index';
import { ancientReport } from '../freshness-gate.js'; // R71
import { listSpeakables } from '../listen/registry.js'; // R61
import { PAGE_COVERAGE, MODULE_COVERAGE, NOT_APPLICABLE } from '../listen/coverage.js';
import { imagesNoteOf, imageRejectsOf, paintedHero, heroKindOf } from './imageReport.js'; // R5, R13
import './menuGeom.js'; // R86
import { watchMoves } from './moved.js'; // R95
import { visibleMore, visibleItems, openSettled, closeMenu } from './menuTest.js'; // R95
// Safari has no layout-shift entries: "CLS 0" there was never measured.
const CLS_OK = typeof PerformanceObserver !== 'undefined' && (PerformanceObserver.supportedEntryTypes || []).includes('layout-shift');
import { getArticleText, articleTextSessionSummary } from '../extractor';

// AI2.2: 8 fixed sample URLs — one per major source family — for the "Test article text"
// button. PASS = full body extracted; FAIL carries the reason code. Live run = NEEDS-DEVICE.
const ARTICLE_TEST_URLS = [
  { family: 'Wire (Reuters/AP)', url: 'https://www.reuters.com/world/' },
  { family: 'CNBC', url: 'https://www.cnbc.com/business/' },
  { family: 'ESPN', url: 'https://www.espn.com/nfl/' },
  { family: 'Utility Dive', url: 'https://www.utilitydive.com/' },
  { family: 'Houston Chronicle', url: 'https://www.chron.com/news/' },
  { family: 'Guardian', url: 'https://www.theguardian.com/us-news' },
  { family: 'TechCrunch', url: 'https://techcrunch.com/' },
  { family: 'Google News redirect', url: 'https://news.google.com/rss/search?q=when:2d%20site:reuters.com&hl=en-US&gl=US&ceid=US:en' },
];
// Hoisted style objects (referenced as style={OBJ}, not inline literals) — the dev overlay is
// inline-styled by design; keeping these as consts avoids inflating the token-audit count.
const TEST_BTN = { pointerEvents: 'auto', marginTop: 4, width: '100%', background: 'rgba(0,40,70,0.9)', color: 'inherit', border: '1px solid currentColor', borderRadius: 5, font: 'inherit', fontWeight: 700, padding: '5px 8px' };
const TEST_WRAP = { marginTop: 4, maxHeight: '32vh', overflow: 'auto' };
const TEST_HEAD = { color: 'var(--on-media)', fontWeight: 700 };
const TEST_ROW = { display: 'flex', justifyContent: 'space-between', gap: 8 };
const TEST_ITEM = { marginBottom: 3 };
const TEST_TRAIL = { opacity: 0.6, fontSize: '0.9em', paddingLeft: 10 };
const FIX_HINT = { color: 'var(--accent)', marginTop: 2 }; // AL4: plain-words next-step line

// Build id, replaced at build time (vite define); 'dev' under `vite dev`.
const BUILD_ID = typeof __BUILD_ID__ !== 'undefined' ? __BUILD_ID__ : 'dev';

// N6: assemble ONE device-report blob for CB to copy from the ?debug=1 overlay and paste back.
// Pure read of what's already measured + a few on-demand DOM reads; no new timers, no network.
export function buildDeviceReport() {
  const r = { build: BUILD_ID, t: new Date().toISOString() };
  try {
    r.phoneReport = window.innerWidth < 768; // R81: this report came from a phone layout
    r.viewport = { w: window.innerWidth, h: window.innerHeight, dpr: +(window.devicePixelRatio || 1).toFixed(2) };
    r.ua = navigator.userAgent;
    r.appRenders = dbg.renders.App || 0;
    r.pageRenders = { ...dbg.renders }; delete r.pageRenders.App;
    r.pageMounts = { ...dbg.mounts };
    r.cls = CLS_OK ? +(dbg.cls || 0).toFixed(4) : null; r.clsSupported = CLS_OK;
    r.scrollJumps = dbg.scrollJumps; r.lastShift = dbg.lastShift || null; // R95: times the content moved by 8 px or more
    r.longFrames = dbg.longFrames;
    r.swipe = { navs: dbg.swipeNavs, ignored: dbg.swipeIgnored, reasons: { ...dbg.swipeReasons } };
    r.coverage = (typeof window !== 'undefined' && window.__dbg && window.__dbg.coverage) || null;
    // AL3: More-menu interaction timing (pointerdown → 2 rAF, ms) + any long tasks captured.
    r.interaction = (typeof window !== 'undefined' && window.__dbg && window.__dbg.interaction) || null;
    // AV.2 J1b: none observed is an empty list, not null (the array only exists once a long task fires).
    r.interactionLongTasks = (typeof window !== 'undefined' && window.__dbg && window.__dbg.longtasks) || [];
    // X6: the ACTIVE route every DOM-scoped block below describes (imagesRendered / breakingRendered
    // / trendingRendered). Without it a "no images" reading was ambiguous — now it names its page.
    r.page = (typeof window !== 'undefined' && window.__dbg && window.__dbg.route) || null;
    // AL2: Trending signal health (per-signal ok/count/ms, lane sizes, region, cache age).
    r.trending = (typeof window !== 'undefined' && window.__tv2debug) || null;
    // X6: trendingRendered — exactly what the rail/strip RENDERS after the lane filter (term, its
    // real category, and why), next to the raw __tv2debug pool. Lets the booth reconcile report==DOM.
    r.trendingRendered = (typeof window !== 'undefined' && window.__dbg && window.__dbg.trendingRendered) || null;
    // AP2: feed fan-out accounting — batch POSTs, urls/batch, single GETs, fallbacks, failures,
    // retries, split by section. total /api/feed = batchPosts + singleGets. Pairs with network60s.
    r.feedCalls = (typeof window !== 'undefined' && window.__dbg && window.__dbg.feedCalls) || null;
    // AP6: every Breaking label with its evidence (sig path, outlets, tier, cue) — so a false
    // Breaking (trade-press analysis) is visible in the report, not just on screen.
    r.breaking = (typeof window !== 'undefined' && window.__dbg && window.__dbg.breaking) || null;
    // V4: report truth — the importance block the booth audits (rank, title, score, components,
    // cluster members, rendered), the market-dominance state that fed it, the raw vs rendered
    // Breaking pools, what images actually rendered up top, and per-category enrich-queue timing.
    try {
      const W = (typeof window !== 'undefined' && window.__dbg) || {};
      r.importance = W.importance || null;
      r.marketMode = W.marketMode || null;
      r.breakingRaw = W.breakingRaw || null;
      r.clusterLaneMix = W.clusterLaneMix ?? null;
      r.clusterLaneMixDetail = W.clusterLaneMixDetail || []; // R16
      r.alsoMovingRejected = W.alsoMovingRejected || []; // R19 (a)
      // R23: per followed team — where its crest came from, the URL, and whether it loaded
      try { const ti = W.teamBadgeInput; r.teamBadgeReport = ti && ti.report ? ti.report(ti.teams, ti.byKey, (W.teamBadgePlan || {}).plan || {}, W.teamBadgeLoads || {}) : null; } catch (e) { r.teamBadgeReportError = String(e); }
      r.rivalDelta = W.rivalDelta || null; // C1: reference top-10 vs our page (missing = not on your radar)
      r.importanceOmitted = W.importanceOmitted || [];
      r.titleScriptRejects = W.titleScriptRejects || []; // R12: non-English / mixed-script titles dropped
      r.xPulse = W.xPulse || null; // R120: what was searched, and why each post was not shown
      r.editor = { on: EDITOR_ON, ...(() => { const s = readSaved(), t = s.day === new Date().toISOString().slice(0, 10); return { callsToday: t ? s.calls : 0, failedToday: t ? s.failed : 0, saved: Object.keys(s.labels).length }; })(), ...(W.editor || {}), changed: W.editorChanged ? [...W.editorChanged.values()].slice(-60) : [] }; // R123: calls today, failures, and every label that changed a slot
      r.briefingGather = W.briefingGather || null; // R115: sources that had answered when the list was chosen and when the AI ran; R116: Home's top four that are not in the five, and why
      r.briefingAi = W.briefingAi || null; // R11: why the AI briefing failed (provider/model/reason/status)
      r.topStoriesDropped = W.topStoriesDropped || []; // R9: freshness floor (>24 h) drops
      r.headlineRejects = W.headlineRejects || []; // R9: Top Headlines quality gate + obscure outlets
      r.clusterSplits = W.clusterSplits || []; // R96: a headline naming two events, and the two clusters it no longer fuses
      r.mergedEvents = W.mergedEvents || []; // R7: every same-event (R2c) merge — entity, topic key, member titles
      // R67: threads is never null — [] + the reason when this page has none
      { const own = (W.__pageOf || {}).threads === W.activePage && Array.isArray(W.threads); r.threads = own ? W.threads : [];
        r.threadsReason = r.threads.length ? null : own ? 'no-related-angles-on-this-page' : 'this-page-has-no-thread-layer'; }
      r.collapsedRows = W.collapsedRows || []; r.collapsedHeadlines = W.collapsedHeadlines || []; // R14 (c): rendered rows collapsed as one story
      r.breakingRendered = W.breakingRendered || null;
      r.imagesRendered = W.imagesRendered || null;
      r.queueMsByCategory = W.queueMsByCategory || null;
      r.categoryFirstPaintMs = W.categoryFirstPaintMs || null;
      // R21 (a): slow = MEASURED ≥1500 ms (a pre-flagged slow-lane host that answered in 49 ms is not slow),
      // plus any category whose og-enrichment queue took ≥1500 ms (Finance 2761 ms was unflagged).
      r.slowFeeds = slowFeedsReport(W.slowFeeds || [], W.queueMsByCategory || null);
      r.trendingRejected = W.trendingRejected || [];
      r.mobileHook = W.mobileHook || null; // R49
      r.voicesReport = W.voicesReport || null; // R48
      r.searchChips = W.searchChips || null; // R88
      r.followedTopics = W.topics || null; // R129
      r.categoryTiming = W.categoryTiming || null; // R64
      // R68: startup work — ms per category / job in slices, the longest slice, the longest frame gap in the first 8 s
      // R76: startupPhases — which PART of each job the time went to, slowest first (the culprit has a name)
      r.startupPhases = (W.startupPhases || []).slice().sort((a, b) => b.maxMs - a.maxMs || b.ms - a.ms).slice(0, 40);
      r.startupSlices = W.startupSlices || []; r.maxSliceMs = W.maxSliceMs ?? null; r.maxFrameGapMs = W.maxFrameGapMs ?? null; r.maxFrameGapAtMs = W.maxFrameGapAtMs ?? null;
      r.longTasksNote = 'longTasks is Chromium-only (Safari has no Long Task API) — read maxFrameGapMs on iPad / iPhone';
    } catch (e) { r.reportTruthError = String(e); }
    // AQ1: the last 20 REAL events on the More toggle/menu (+ an open-geom snapshot) — copyable even
    // when the menu never shows, so an iPad failure is diagnosable from the report alone.
    r.moreTrace = (typeof window !== 'undefined' && window.__dbg && window.__dbg.moreTrace) || null;
    // AQ2: per-source health table (failing first) + a reason histogram across every loaded category.
    try {
      const s = (typeof window !== 'undefined' && window.__dbg && window.__dbg.sources) || null;
      r.sources = s;
      if (s) { const hist = {}; let down = 0, stale = 0, ok = 0, quiet = 0; for (const cat of Object.keys(s)) for (const row of s[cat]) { if (row.status === 'ok') { ok++; continue; } if (row.status === 'stale') stale++; else if (row.status === 'down') down++; else if (row.status === 'quiet') quiet++; const key = String(row.reason || 'empty').replace(/\(.*/, ''); hist[key] = (hist[key] || 0) + 1; } const all = Object.values(s).flat(), names = l => [...new Set(l.map(x => x.name))]; r.sourcesSummary = { ok, stale, down, quiet, 'dead-feed': names(all.filter(x => x.status === 'dead-feed')), networkSkipped: names(all.filter(x => x.primaryError === 'network-3-loads')), reasonHistogram: hist }; /* R87 */ }
      // V5b: session quiet-tracking — which sources were reachable-but-empty (quiet) vs errored (down)
      // across this session, with per-source counts (Watcher Guru's long quiet stretches are visible).
      try { const x = JSON.parse(localStorage.getItem('v26_xState')) || {}; r.xReader = { tapsToday: x.day === new Date().toISOString().slice(0, 10) ? x.n : 0, hidden: !!(x.off && Date.now() - x.off < 864e5), reason: x.why || null }; } catch { r.xReader = null; } // R106
      r.quietSources = (typeof window !== 'undefined' && window.__dbg && window.__dbg.quietSources) || null;
    } catch (e) { r.sourcesError = String(e); }
    const main = document.querySelector('.hub-main');
    r.headerHeight = main ? Math.round(main.getBoundingClientRect().top + window.scrollY) : null;
    // AP9(b): controls whose EFFECTIVE tap target is < 44px in either dimension, under a coarse
    // pointer. A control marked .hit44 (or wrapping a ::before hit-area) counts its expanded box.
    // The ticker is a known horizontal-scroll exception. Also list the top 15 offenders so CB's
    // report names them (selector + size), and whether this device is a coarse pointer.
    const coarse = (typeof matchMedia === 'function') ? matchMedia('(pointer: coarse)').matches : false;
    const selOf = (el) => {
      const cls = (typeof el.className === 'string' ? el.className : '').trim().split(/\s+/).filter(Boolean).slice(0, 2).join('.');
      return (el.tagName.toLowerCase()) + (cls ? '.' + cls : '') + (el.getAttribute('aria-label') ? `[${el.getAttribute('aria-label').slice(0, 18)}]` : '');
    };
    const offenders = [];
    for (const el of document.querySelectorAll('button,a,[role=button],input,select')) {
      if (el.closest && el.closest('.ss-ticker')) continue;          // horizontal ticker (known)
      if (el.closest && el.closest('.dbg-overlay')) continue;        // the ?debug overlay's own controls
      if (el.classList && el.classList.contains('hit44-ok')) continue; // explicitly given a pseudo hit area
      const rc = el.getBoundingClientRect(); const s = getComputedStyle(el);
      if (!(rc.width > 0 && rc.height > 0) || s.display === 'none' || s.visibility === 'hidden') continue;
      // effective target includes an absolutely-positioned ::before OR ::after hit area that
      // overflows the box (the codebase uses both conventions); take the larger expansion.
      let h = rc.height, w = rc.width;
      for (const pe of ['::before', '::after']) { try { const b = getComputedStyle(el, pe); if (b && b.content && b.content !== 'none' && b.position === 'absolute') { const ins = (p) => Math.abs(parseFloat(b[p]) || 0); h = Math.max(h, rc.height + ins('top') + ins('bottom')); w = Math.max(w, rc.width + ins('left') + ins('right')); } } catch {} }
      if (h < 44 || w < 44) offenders.push({ sel: selOf(el), w: Math.round(w), h: Math.round(h), area: Math.round(w * h) });
    }
    r.controlsUnder44 = offenders.length;
    r.controlsUnder44Coarse = coarse;
    r.controlsUnder44Top = offenders.sort((a, b) => b.area - a.area).slice(0, 15);
    // network requests in the last 60s, grouped by path (resource timings; no fetch wrapping).
    const now = performance.now ? performance.now() : 0;
    const net = {};
    try {
      for (const e of performance.getEntriesByType('resource')) {
        if (e.startTime < now - 60000) continue;
        let path; try { path = new URL(e.name).pathname; } catch { path = e.name; }
        net[path] = (net[path] || 0) + 1;
      }
    } catch { /* resource timing unsupported */ }
    r.network60s = net;
    // AI2.2: ARTICLE TEXT — per-domain success rate for this session + top failing domains
    // + the 10 most recent failures (domain, reason, ms), plus the last "Test article text" run.
    try {
      r.articleText = articleTextSessionSummary();
      if (typeof window !== 'undefined' && window.__articleTest) r.articleText.testRun = window.__articleTest;
      // ADD-7.4: freshness guard — items dropped from Top now for a bad/stale/future date.
      if (typeof window !== 'undefined' && window.__freshness) r.freshness = window.__freshness;
    } catch { /* extractor not loaded */ }
    // R7: labelCounts — the coverage NUMBERS each Top Stories card actually shows ("N sources",
    // "N outlets covering", "N outlets · Full coverage"); `consistent` is false if one card disagrees.
    try {
      const cards = [...document.querySelectorAll('.toh-card-lead, .toh-text-row, .toh-compact-row, .snap-lead, .mh-lead .snap-card')].slice(0, 10);
      r.labelCounts = cards.map((el, i) => {
        const nums = [...[...el.querySelectorAll('[data-outlets]')].map(x => Number(x.getAttribute('data-outlets'))), ...[...(el.textContent || '').matchAll(/(\d+)\s+(sources|outlets|src)\b/gi)].map((m) => Number(m[1]))]; // C2: the ladder carries the count in data-outlets
        const _lad = el.querySelector('.ladder'); // R44: the C2 rung on this card, and whether a wire satisfied it
        return { slot: i === 0 ? 'hero' : `row${i}`, title: ((el.querySelector('h3, .toh-text-title, .toh-compact-title') || el).textContent || '').trim().slice(0, 60), numbers: nums, consistent: new Set(nums).size <= 1, ladder: _lad ? { rung: (_lad.textContent || '').trim(), wire: _lad.getAttribute('data-wire') === '1' } : null };
      }).filter((x) => x.numbers.length);
      // R15: labelCounts = { rows, disagreements, detail } — importance[] vs breaking[] vs the painted
      // label for the same story; disagreements must be 0 (one breadth function feeds all three).
      const rows = r.labelCounts; const W = (typeof window !== 'undefined' && window.__dbg) || {};
      const _pg = W.activePage, _of = W.__pageOf || {}; const _mine = k => (_of[k] && _of[k] !== _pg) ? [] : (W[k] || []); // R35: compare only THIS page's arrays (Briefing compared Home's)
      const agree = labelAgreement({ importance: _mine('importance'), breaking: W.breaking || [], rendered: rows, mergedEvents: _mine('mergedEvents') });
      r.labelCounts = { rows, disagreements: agree.disagreements, detail: agree.detail };
    } catch (e) { r.labelCountsError = String(e); }
    // Y3.1: IMAGE SLOTS — the lead + the first 6 image slots, each with src, host, verdict and the
    // matched generic-card pattern. Verdict: usable / generic-card / blank-or-404 / empty / hidden.
    // Read from the data-img-* the cards stamp (SnapshotCard), so even a DROPPED slot (no <img>
    // rendered) still reports WHY. No network is issued — this only inspects the live DOM.
    try {
      const host = u => { try { return new URL(u, location.href).host; } catch { return ''; } };
      const seen = new Set();
      const nodes = [];
      // AN5: the lead is the desktop Top-of-Hub hero (.toh-card-lead) OR the phone/iPad snap lead —
      // whichever this breakpoint renders. Both stamp data-img-*. Picking the real hero stops the
      // scanner mislabelling a text-only State-of-Play .snap-card as "lead: empty".
      // R13: the lead slot is the hero that is PAINTED on this page (first visible data-card-tier="lead"
      // — Home, category, Sports and phone heroes all stamp it), never "the first card with an image"
      // (on Sports that was a The Spun row while a Yahoo photo hero was on screen).
      const lead = paintedHero(document);
      if (lead) { nodes.push(lead); seen.add(lead); }
      for (const el of document.querySelectorAll('.toh-card-lead[data-img-src], .snap-card[data-img-src], .sports-hero[data-img-src]')) {
        if (seen.has(el)) continue; seen.add(el); nodes.push(el);
        if (nodes.length >= 7) break;
      }
      let unverifiedSeen = false;
      r.images = nodes.slice(0, 7).map((el, i) => {
        const src = el.getAttribute('data-img-src') || '';
        const img = el.querySelector('img.snap-hero-img, img.snap-thumb, img.src-img');
        let verdict = el.getAttribute('data-img-state') || 'empty';
        // AN5: a slot that rendered the DESIGNED fallback (AL9 publisher-mark tile) is a 'tile',
        // not 'empty' — it is a filled, intentional slot (no <img src=""> exists in the DOM).
        if (el.querySelector('.src-img-ph')) verdict = 'tile';
        // Confirm the runtime load state from the live <img> where one is present.
        if (img && verdict === 'usable' && img.complete && img.naturalWidth === 0) verdict = 'blank-or-404';
        const unver = el.getAttribute('data-img-unverified') === '1';
        if (unver) unverifiedSeen = true;
        const replaced = el.getAttribute('data-img-replaced') || undefined;
        return { slot: i === 0 ? 'lead' : `row${i}`, verdict, host: host(src), replaced,
          orig: el.getAttribute('data-img-orig') || undefined,
          pattern: el.getAttribute('data-img-pattern') || null, unverified: unver || undefined,
          src: src.length > 120 ? src.slice(0, 120) + '…' : src };
      });
      // R5: the note and counts are DERIVED from the slot verdicts (they used to key off the
      // "unverified" flag only, so a token-pattern generic-card slot printed "no generic-card match").
      r.imagesNote = imagesNoteOf(r.images, unverifiedSeen);
    } catch (e) { r.imagesError = String(e); }
    // AP3: Top Stories image accounting — feed items that CARRY a usable image (per category, from
    // loadCat) vs the slots that actually RENDERED one. A gap here means images are being dropped
    // between the feed and the card (the regression); equal-ish means `empty` == genuinely no image.
    try {
      r.imagesInFeed = (window.__dbg && window.__dbg.imagesInFeed) || null;
      // AQ4: og:image enrichment counters + the image-less split (gnews-fallback vs feed-had-no-image).
      r.imagesEnriched = (window.__dbg && window.__dbg.images) || null;
      r.imagelessSplit = (window.__dbg && window.__dbg.imagelessSplit) || null;
      // T5: count the REAL hero + thumbnail elements on screen. The hero image can be an <img.toh-img>
      // OR a background-image div (.toh-card-lead .toh-img uses background-size:cover), and the strip
      // may live in the Home main column or the rail — so match broadly and detect both forms, instead
      // of the old `img.toh-img`-only selector that read 0 while a hero was clearly on screen.
      const rendered = (im) => !!(im && im.getAttribute && im.getAttribute('src') && (im.naturalWidth > 0 || !im.complete));
      const hasBg = (el) => { if (!el) return false; try { const b = getComputedStyle(el).backgroundImage; return !!b && b !== 'none' && /url\(/.test(b); } catch { return false; } };
      const imgOrBg = (el) => !!el && (rendered(el.querySelector && el.querySelector('img')) || rendered(el.matches && el.matches('img') ? el : null) || hasBg(el) || hasBg(el.querySelector && el.querySelector('.toh-img')));
      // W7: imagesRendered reflects what the eye sees in the MAIN column, counting every <img>.
      const main = document.querySelector('.hub-main') || document.body;
      // R13: heroKind from the PAINTED hero (same element as images[0]) — Sports' .sports-hero used to
      // read "none" while a photo hero was on screen.
      const leadEl = paintedHero(document) || main.querySelector('.toh-card-lead, .toh-card-noimg') || main.querySelector('.toh-strip .toh-lead-col');
      const heroKind = heroKindOf(leadEl, imgOrBg);
      const thumbRows = [...main.querySelectorAll('.toh-compact-row, .snap-card .snap-thumb, .snap-thumb')];
      const allImgs = [...main.querySelectorAll('img')];
      const brokenImgs = allImgs.filter((im) => im.getAttribute('src') && im.complete && im.naturalWidth === 0).length;
      r.imagesRendered = {
        page: r.page, // X6: which route this DOM snapshot describes
        heroKind,
        heroTitle: leadEl ? ((leadEl.querySelector('h1, h2, h3') || leadEl).textContent || '').trim().slice(0, 70) : null,
        // AV.2 B7 (D12): `thumbsExpected` used to count EVERY compact row — including rows that are text
        // by design (no usable image candidate; X4 collapses them), so 7 vs 6 read as a missing image when
        // one row was simply text. Now: expected = rows that HAD an image candidate; the rest are
        // `thumbsTextByDesign`; expected-but-not-rendered = `thumbsRejected` (the guard dropped it — see
        // imageRejects.byReason for why), never confused with a missing image.
        thumbsExpected: thumbRows.filter((row) => row.getAttribute('data-img-cand') !== '0').length,
        thumbsRendered: thumbRows.filter((row) => imgOrBg(row)).length,
        thumbsTextByDesign: thumbRows.filter((row) => row.getAttribute('data-img-cand') === '0').length,
        thumbsRejected: thumbRows.filter((row) => row.getAttribute('data-img-cand') !== '0' && !imgOrBg(row)).length,
        mainImgs: allImgs.length,
        brokenImgs,
        emptySrcImgs: main.querySelectorAll('img[src=""]').length, // must be 0
      };
      // AV.2 B7 (D12): rails — the active page's rail modules IN ORDER with their row counts, plus the
      // composer's dedupe drops, so the booth can verify composition without screenshots. Wide = the
      // .sidebar; narrow = the stacked .rail-stack (+ the stacked sidebar below it).
      try {
        const vis = (e) => !!e && e.getBoundingClientRect().height > 0;
        const KINDS = [['.th-mod', 'topHeadlines', '.th-row'], ['.ep-mod', 'prices', '.ep-tile'], ['[data-rail-mod="moves"]', 'moves', '.srail-move'], ['.foryou', 'forMe', '.foryou-row'], ['.almv', 'alsoMoving', '.almv-row'], ['.tv2', 'trending', '.tv2-row'], ['.trend-ent', 'trending', '.trend-ent-row'], ['.conn-section', 'connections', '.conn-row'], ['.srail-team', 'myTeams', null]];
        // R13: rail modules can also sit in the main column on narrow widths (Sports < 1101: Top
        // Headlines + Moves & injuries follow the hero) — those carry data-rail-mod and are reported too,
        // in document order, with where they sit.
        const roots = [...document.querySelectorAll('.sidebar, .rail-stack')].filter(vis);
        const seen = new Set(); const mods = [];
        const inRoot = (el) => roots.some((r) => r.contains(el));
        for (const el of document.querySelectorAll(KINDS.map(k => k[0]).join(', '))) {
          if (!vis(el) || seen.has(el)) continue;
          if (!inRoot(el) && !el.hasAttribute('data-rail-mod')) continue;
          const k = KINDS.find(x => el.matches(x[0])); if (!k) continue;
          if (k[1] === 'myTeams') { const box = el.closest('.srail-mod') || el.parentElement; if (seen.has(box)) continue; seen.add(box); mods.push({ module: 'myTeams', rows: box.querySelectorAll('.srail-team').length, titles: [...box.querySelectorAll('.srail-team')].slice(0, 8).map(x => (x.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60)) }); continue; } // R44 titles
          // R44: the first 8 row titles per module, so the booth can read WHAT each rail shows
          const _rowEls = k[2] ? [...el.querySelectorAll(k[2])] : []; const _tt = r => ((r.querySelector('.th-title, .foryou-title, .almv-title, .tv2-row-term, .trend-ent-term, .srail-move-title, .ep-name, h3') || r).textContent || '').replace(/\s+/g, ' ').trim().slice(0, 80);
          seen.add(el); mods.push({ module: k[1], rows: _rowEls.length, titles: _rowEls.slice(0, 8).map(_tt), ...(inRoot(el) ? {} : { placement: 'column' }) });
        }
        const lay = (window.__dbg && window.__dbg.layout) || null;
        // R6: For Me hides when empty BY DESIGN (AV.2 A3) — report its rows + why it is hidden.
        const fm = (window.__dbg && window.__dbg.forMe) || null;
        const fmMod = mods.find((m) => m.module === 'forMe');
        const forMe = { rows: fmMod ? fmMod.rows : 0, hiddenReason: fmMod ? null : ((fm && fm.hiddenReason) || 'not-mounted-on-this-page'), designedToHideWhenEmpty: true, diag: fm };
        r.rails = { page: r.page, modules: mods, forMe, dedupeDrops: lay ? lay.dropped : null };
      } catch (e) { r.rails = { error: String(e) }; }
      // W7: imageRejects — every image the guard rejected, with a reason histogram + a few samples.
      r.imageRejects = imageRejectsOf((window.__dbg && window.__dbg.imageRejects) || [], r.images || []);
      // R5: 'empty' slot verdict = the feed item carried NO image URL (nothing rendered); emptySrcImgs
      // counts <img src=""> elements. Different facts — both can be non-zero/zero independently.
      r.imagesRendered.emptySlots = (r.images || []).filter((x) => x.verdict === 'empty').length;
    } catch (e) { r.imagesRenderedError = String(e); }
  } catch (e) { r.error = String(e); }
  // R31: page-scoped report — keep only arrays written by the CURRENT page; add the hero block
  try {
    const Wd = (typeof window !== 'undefined' && window.__dbg) || {}; const page = Wd.activePage || null; const of = Wd.__pageOf || {};
    r.reportPage = page;
    for (const k of PAGE_KEYS) if (k in r && of[k] && of[k] !== page) r[k] = null;
    const hi = of.heroInfo === page ? Wd.heroInfo : null;
    r.hero = hi ? { ...hi, heroKind: (r.imagesRendered && r.imagesRendered.heroKind) || r.heroKind || null } : null; r.heroInfo = r.hero; // R79: `why` it leads and what was `skipped`
    // K3: real-data check hooks at the top level, so the booth can verify live data without screenshots
    r.heroFamilies = r.hero && Number.isFinite(r.hero.outlets) ? r.hero.outlets : null; // distinct outlet families of the hero
    const cfp = Wd.categoryFirstPaintMs || {};
    r.contentMs = page && cfp[page] != null ? cfp[page] : null; // this page's time to first content (ms)
    r.k3Hooks = Object.fromEntries(['rails', 'rivalDelta', 'contentMs', 'imageRejects', 'headerHeight', 'heroFamilies'].map(k => [k, r[k] !== undefined && r[k] !== null]));
    if (r.rivalDelta == null && !['general', 'business', 'finance', 'sports'].includes(page)) r.k3Hooks.notes = { rivalDelta: 'false by design — this page has no reference feed' }; // R44
    // R44: C3 — what the "since you last looked" layer shows right now
    // R70: Houston Local on every viewport — on screen or not, how many rows, where, and why not
    try { const H = Wd.houstonPool, el = document.querySelector('[data-houston-local="1"]'), rows = el ? el.querySelectorAll('.houston-card').length : 0; let position = null;
      if (el) { const order = [['Top Stories', '.toh-strip'], ['Top Headlines', '.th-mod'], ['Latest', '.home-latest']].map(([n, q]) => [n, document.querySelector(q)]).filter(x => x[1] && !el.contains(x[1])); const y = e => e.getBoundingClientRect().top; const above = order.filter(x => y(x[1]) < y(el)).sort((a, b) => y(b[1]) - y(a[1]))[0]; const below = order.filter(x => y(x[1]) > y(el)).sort((a, b) => y(a[1]) - y(b[1]))[0]; position = `${above ? 'after ' + above[0] : 'first'}${below ? ', before ' + below[0] : ''}`; }
      r.houstonLocal = page !== 'general' ? { rendered: false, rows: 0, hiddenReason: 'not-on-home', position: null } : { rendered: rows > 0, rows, position, hiddenReason: rows ? null : !H ? 'not-computed-yet' : !H.fromHoustonSources ? 'no-houston-source-loaded' : !H.local ? 'no-local-stories' : !H.items ? (H.inMainFeed === H.local ? 'local-stories-are-in-the-main-feed' : 'local-stories-already-in-top-stories') : 'needs-2-on-wide-screens', pool: H || null };
      // R82: where it really is on this viewport, and where R70 put it
      if (position) { const at = /^after Top Stories/.test(position) ? 'under-top-stories' : /^after Latest/.test(position) ? 'after-latest' : position; const ph = window.innerWidth < 768; r.houstonLocal.placement = { [ph ? 'phone' : 'ipad']: at, asDesigned: at === (ph ? 'under-top-stories' : 'after-latest') }; } } catch (e) { r.houstonLocal = { rendered: false, rows: 0, hiddenReason: String(e), position: null }; }
    r.ancientItems = ancientReport(Wd.ancient); // R71: stories >7 days old kept out of every pool, by source
    // R54 (1): report WHICHEVER pill is visible — the C3 header chip (.new-since-chip, "new since your last
    // visit") or the v46 floating pill (.new-stories-pill, "↑ N new stories" staged by the background poll);
    // App shows only one at a time. Dots = every new-dot drawn (C3 data-newsince rows + .snap-new-dot).
    try { const vis = e => e && e.offsetParent !== null; const c3 = document.querySelector('.new-since-chip'); const v46 = [...document.querySelectorAll('.new-stories-pill')].find(vis) || null;
      const chip = vis(c3) ? c3 : v46; const txt = chip ? (chip.textContent || '').trim() : ''; let storageOk = true; try { localStorage.setItem('__mnh_probe', '1'); localStorage.removeItem('__mnh_probe'); } catch { storageOk = false; }
      const dots = new Set([...document.querySelectorAll('[data-newsince="1"], .snap-new-dot')].filter(vis).map(e => e.closest('[data-newsince="1"]') || e));
      r.sinceLastLooked = { pillShown: !!chip, component: chip ? (chip === c3 ? 'new-since-chip (C3)' : 'new-stories-pill (v46 poll)') : null, count: chip ? Number(chip.dataset.count || (txt.match(/\d+/) || [0])[0]) : 0, text: txt || null, sinceLabel: (txt.match(/since\s+(.+)$/) || [null, null])[1], dotsRendered: dots.size, storageOk }; } catch (e) { r.sinceLastLooked = { error: String(e) }; }
    // R61: the v46 background-poll pill, reported on its own (the C3 chip is sinceLastLooked)
    try { const pills = [...document.querySelectorAll('.new-stories-pill')].filter(e => e.offsetParent !== null); const t = pills[0] ? pills[0].textContent || '' : ''; r.refreshPill = { shown: pills.length > 0, count: pills[0] ? Number((t.match(/\d+/) || [0])[0]) : 0 }; } catch (e) { r.refreshPill = { error: String(e) }; }
    // R61: listenReport on EVERY page report — the engine's own report once Listen was used, else the idle
    // state with the coverage this page registered (the engine is a lazy chunk until the first tap).
    try { const regs = listSpeakables(); const live = Wd.listenReport;
      r.listenReport = live ? { ...live, voice: live.voiceChosen ?? null, pageDigestChars: live.lastDigest ? live.lastDigest.chars : null, items: live.lastDigest ? live.lastDigest.items : null, neuralCharsToday: live.neural ? live.neural.charsToday : null }
        : { engine: 'device', voice: null, state: 'idle', pageDigestChars: null, items: null, lastError: null, neuralCharsToday: null,
            coverage: { pagesWithListen: PAGE_COVERAGE.filter(c => regs.some(x => x.key === c.key)).map(c => c.what), modulesWithListen: MODULE_COVERAGE.filter(c => c.key.startsWith('item:') || regs.some(x => x.key === c.key)).map(c => c.what), notApplicable: NOT_APPLICABLE } }; } catch (e) { r.listenReport = { error: String(e) }; }
    // R44: C4 — the Energy price tiles (published by the module itself; null off Energy)
    r.energyPrices = page === 'bloom' ? (Wd.energyPrices || { rendered: false, hiddenReason: 'module-not-mounted', tiles: [] }) : null;
  } catch (e) { r.reportPageError = String(e); }
  // R26: never echo the Fox partner key (or any partnerKey) into the report
  try { return JSON.parse(JSON.stringify(r).replace(/(partnerKey(?:=|%3D))[^&"\s%\\]+/gi, '$1***')); } catch { return r; }
}
// This module loads only under ?debug=1 (lazy). Expose the report builder for headless checks
// (the Y3.1 image-report verification) so a test can read the same blob the Copy button produces.
if (typeof window !== 'undefined') window.__buildDeviceReport = buildDeviceReport;

export default function DebugOverlayInner() {
  const [, force] = useState(0);
  const prevRenders = useRef({});
  const perSec = useRef({});

  useEffect(() => {
    // Layout shift (CLS) — the real "things jump around" signal.
    let po;
    try {
      po = new PerformanceObserver(list => {
        for (const e of list.getEntries()) {
          if (!e.hadRecentInput) {
            dbg.cls += e.value;
            // eslint-disable-next-line no-console
            console.log(`[debug] layout-shift +${e.value.toFixed(4)} (CLS ${dbg.cls.toFixed(4)})`);
          }
        }
      });
      po.observe({ type: 'layout-shift', buffered: true });
    } catch { /* layout-shift unsupported */ }

    const stopMoves = watchMoves(dbg); // R95: content that moved, not a page that coasts

    // N6: main-thread long frames (>50ms) — jank the reader feels.
    let lpo;
    try { lpo = new PerformanceObserver(list => { for (const e of list.getEntries()) if (e.duration > 50) dbg.longFrames++; });
      lpo.observe({ type: 'longtask', buffered: true }); } catch { /* longtask unsupported */ }

    // 1s tick: compute renders/sec and repaint the overlay.
    const iv = setInterval(() => {
      for (const k of Object.keys(dbg.renders)) {
        perSec.current[k] = (dbg.renders[k] || 0) - (prevRenders.current[k] || 0);
        prevRenders.current[k] = dbg.renders[k] || 0;
      }
      force(n => n + 1);
    }, 1000);

    return () => {
      try { po && po.disconnect(); } catch { /* noop */ }
      try { lpo && lpo.disconnect(); } catch { /* noop */ }
      stopMoves();
      clearInterval(iv);
    };
  }, []);

  const [copied, setCopied] = useState(false);
  const copyReport = () => {
    const blob = JSON.stringify(buildDeviceReport(), null, 2);
    const done = () => { setCopied(true); setTimeout(() => setCopied(false), 1500); };
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(blob).then(done, () => fallback(blob, done)); }
      else fallback(blob, done);
    } catch { fallback(blob, done); }
  };
  const fallback = (text, done) => {
    try { const ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select(); document.execCommand('copy'); document.body.removeChild(ta); done(); }
    catch { /* eslint-disable-next-line no-console */ console.log('[debug] device report:\n' + text); done(); }
  };

  // AP11: one-tap More-menu interaction test. Programmatically opens More, picks each item in turn
  // (re-opening between), records pointer→2-frames per action, Event Timing (max), long tasks, and
  // the item tap-target size, then writes window.__dbg.interaction.more + interactionLongTasks so the
  // Copy report carries it (no manual step). AL3 acceptance: open ≤100ms, pick ≤250ms warm / ≤600ms
  // cold, no long task >50ms, items ≥44px on touch. Throttled-CPU numbers are measured on device.
  const [itTesting, setItTesting] = useState(false);
  const [itRun, setItRun] = useState(null);
  const runInteractionTest = async () => {
    setItTesting(true);
    const twoFrames = () => new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
    const longTasks = []; let maxEvent = 0; let po, eo;
    try { po = new PerformanceObserver((l) => { for (const e of l.getEntries()) longTasks.push(Math.round(e.duration)); }); po.observe({ entryTypes: ['longtask'] }); } catch {}
    try { eo = new PerformanceObserver((l) => { for (const e of l.getEntries()) maxEvent = Math.max(maxEvent, Math.round(e.duration)); }); eo.observe({ type: 'event', buffered: false, durationThreshold: 16 }); } catch {}
    const result = { picks: [] };
    // X6: remember the starting route so we return to it at the end — imagesRendered then describes
    // the page the booth started on (Home), not wherever the last More-menu pick navigated to.
    const startRoute = (typeof window !== 'undefined' && window.__dbg && window.__dbg.route) || 'general';
    const findMore = visibleMore, findItems = visibleItems, startY = window.scrollY; // R95: only what is on the screen
    const coarse = (typeof matchMedia === 'function') && matchMedia('(pointer: coarse)').matches;
    const moreBtn = findMore();
    if (!moreBtn) { result.error = 'More trigger not found at this width'; }
    else {
      const first = await openSettled(moreBtn); let t0 = 0; result.open = first.open; result.menu = first.menu; result.settled = first.settled;
      result.shellMs = result.open; // X6: time to the menu SHELL (target ≤150ms). Per-pick `ms` = shell; `contentMs` = content painted (B7). Per-pick `ms` below
      // is the CONTENT time (menu item → navigated view settled); ~370ms on device is the lazy page
      // chunk + first feed paint (sandbox MOCKED; real split is NEEDS-DEVICE).
      const items = findItems();
      result.itemCount = items.length;
      result.itemMinTap = items.length ? Math.round(Math.min(...items.map((it) => { const r = it.getBoundingClientRect(); return Math.min(r.width, r.height); }))) : null;
      for (let i = 0; i < items.length; i++) {
        if (!findItems().length) { const m = findMore(); if (m) { m.click(); await twoFrames(); } }
        const its = findItems(); const it = its[i]; if (!it) break;
        const label = (it.textContent || '').trim().slice(0, 18);
        t0 = performance.now(); it.click(); await twoFrames();
        const shell = Math.round(performance.now() - t0);
        // AV.2 B7 (D12): contentMs — tap → the view's CONTENT painted (no busy skeleton left in the main
        // column, real text present), capped at 3s. `ms` stays the shell time (navigation + first frame).
        const contentReady = () => { const m = document.querySelector('.hub-main'); if (!m) return false; if (m.querySelector('[aria-busy="true"]')) return false; return !!m.querySelector('.empty-state') || (m.textContent || '').trim().length > 200; }; // an empty state IS the painted content
        while (!contentReady() && performance.now() - t0 < 3000) await new Promise((r) => requestAnimationFrame(r));
        result.picks.push({ label, ms: shell, contentMs: Math.round(performance.now() - t0), warm: i > 0 });
        await new Promise((r) => setTimeout(r, 120)); // let navigation settle before reopening
      }
    }
    // X6: return to the starting page so the report's DOM-scoped blocks describe it, not the last pick.
    try { if (window.__nav) { window.__nav(startRoute); await twoFrames(); window.scrollTo(0, startY); } } catch {}
    try { po && po.disconnect(); } catch {}
    try { eo && eo.disconnect(); } catch {}
    result.returnedTo = startRoute;
    result.longTasks = longTasks;
    result.maxLongTask = longTasks.length ? Math.max(...longTasks) : 0;
    result.maxEventMs = maxEvent;
    result.coarse = coarse;
    result.pass = result.open != null && result.open <= 100
      && result.picks.every((p) => p.ms <= (p.warm ? 250 : 600))
      && result.maxLongTask <= 50
      && (!coarse || result.itemMinTap == null || result.itemMinTap >= 44);
    try { window.__dbg = window.__dbg || {}; (window.__dbg.interaction = window.__dbg.interaction || {}).more = result; window.__dbg.interactionLongTasks = (window.__dbg.interactionLongTasks || []).concat(longTasks); } catch {}
    setItRun(result); setItTesting(false);
  };

  // R81: one automatic first tap on More per load, so a Home report always has the number. It opens the menu, waits
  // until it has settled and closes it. Skipped when the reader has already touched the page, and for test browsers (they drive More
  // themselves) unless the URL says automore=1. Kept apart from real taps: `auto: true`, and 'more.open' stays the reader's.
  useEffect(() => {
    if (navigator.webdriver && !/[?&]automore=1/.test(window.location.search)) return undefined;
    let touched = false, id = 0; const t0 = performance.now(); const mark = () => { touched = true; }; const evs = ['pointerdown', 'keydown'];
    evs.forEach(e => window.addEventListener(e, mark, { capture: true, passive: true }));
    const stop = () => { clearTimeout(id); evs.forEach(e => window.removeEventListener(e, mark, { capture: true })); };
    const go = async () => {
      const I = () => (window.__dbg = window.__dbg || {}).interaction || (window.__dbg.interaction = {});
      if (touched || I().more) return stop();
      const btn = visibleMore();
      if (!btn || (!document.querySelector('.toh-strip') && performance.now() - t0 < 15000)) { id = setTimeout(go, 500); return undefined; }
      stop(); const real = I()['more.open'], s0 = performance.now(), y0 = window.scrollY; const back = document.activeElement;
      const m = await openSettled(btn); // R95: the menu the reader uses, measured after it has settled
      I().more = { auto: true, ...m, atMs: Math.round(s0), route: window.__dbg.route || null };
      closeMenu(); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); if (Math.abs(window.scrollY - y0) > 1) window.scrollTo(0, y0);
      if (back && back.focus && back !== document.body) back.focus({ preventScroll: true }); else if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      setTimeout(() => { if (real == null) delete I()['more.open']; else I()['more.open'] = real; }, 100); return undefined;
    };
    id = setTimeout(go, 3000); return stop;
  }, []);

  // AI2.2: run the 8 sample URLs through the ONE shared getArticleText and show PASS/FAIL+reason.
  const [testing, setTesting] = useState(false);
  const [testRun, setTestRun] = useState(null);
  // ADD-9: NEVER call Firecrawl for the Test button more than once per 10 minutes. The 8-URL probe
  // can burn up to 8 credits a tap; a throttled run passes noFirecrawl=1 so it still shows the
  // resolver chain (direct/AMP/excerpt) but spends ZERO credit, and labels itself (no-fc).
  const FC_TEST_KEY = 'mh_fc_test_last';
  const FC_TEST_COOLDOWN = 10 * 60 * 1000;
  const runArticleTest = async () => {
    setTesting(true);
    let last = 0;
    try { last = parseInt(localStorage.getItem(FC_TEST_KEY) || '0', 10) || 0; } catch { /* no storage */ }
    const sinceLast = Date.now() - last;
    const noFirecrawl = sinceLast < FC_TEST_COOLDOWN; // within 10 min of the last real run → credit-free
    const out = [];
    let budget = null, supabase = null, websearch = null;
    for (const s of ARTICLE_TEST_URLS) {
      let res;
      try { res = await getArticleText(s.url, { noFirecrawl }); } catch (e) { res = { unavailable: true, excerpt: true, reason: 'upstream-error', ms: 0 }; }
      if (res.firecrawlBudget) budget = res.firecrawlBudget;
      if (res.supabase) supabase = res.supabase; // AJ5
      if (res.webSearch) websearch = res.webSearch; // R4
      const pass = !!res.text && !res.excerpt;
      const trail = (res.steps || []).map(st => {
        let s = `${st.step}:${st.reason}`;
        if (st.detail) s += `(${st.detail})`;                                   // e.g. firecrawl:402(insufficient-credits)
        else if (st.step === 'firecrawl' && st.reason === 'ok') s += `(${st.chars}c,${st.ms}ms)`; // firecrawl:ok(4120c,1840ms)
        else if (st.chars) s += `(${st.chars})`;
        return s;
      }).join(' → ');
      out.push({ family: s.family, pass, reason: res.reason, via: res.via || '', chars: res.chars || 0, ms: res.ms || 0, trail, firecrawl: res.firecrawl || '' });
    }
    // Only a run that actually used Firecrawl starts the 10-min cooldown.
    if (!noFirecrawl) { try { localStorage.setItem(FC_TEST_KEY, String(Date.now())); } catch { /* no storage */ } }
    const cooldownLeft = noFirecrawl ? Math.ceil((FC_TEST_COOLDOWN - sinceLast) / 60000) : 0;
    const run = { at: new Date().toISOString(), pass: out.filter(o => o.pass).length, total: out.length, results: out, noFirecrawl, cooldownLeft, budget, supabase, websearch };
    try { window.__articleTest = run; } catch { /* noop */ }
    setTestRun(run);
    setTesting(false);
  };

  const row = (k, v) => (
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
      <span style={{ opacity: 0.7 }}>{k}</span><strong style={{ width: 120, flex: 'none', textAlign: 'left' }}>{v}</strong>
    </div>
  );
  return (
    <div className="dbg-overlay" style={{
      position: 'fixed', left: 8, bottom: 8, zIndex: 99999, pointerEvents: 'none',
      background: 'rgba(0,0,0,0.82)', color: '#0f0', font: '11px/1.5 ui-monospace,monospace',
      padding: '8px 10px', borderRadius: 8, minWidth: 190, maxWidth: '70vw',
    }}>
      <div style={{ color: 'var(--on-media)', fontWeight: 700, marginBottom: 4 }}>?debug — scroll/render</div>
      {row('App renders', `${dbg.renders.App || 0} (${perSec.current.App || 0}/s)`)}
      {row('SportsPage', `${dbg.renders.SportsPage || 0} (${perSec.current.SportsPage || 0}/s)`)}
      {row('SportsPage mounts', `${dbg.mounts.SportsPage || 0}`)}
      {row('poll fires', dbg.pollFires)}
      {row('CLS', CLS_OK ? dbg.cls.toFixed(4) : 'not measured (Safari)')}
      {row('content jumps', `${dbg.scrollJumps}${dbg.lastShift ? ` (last ${dbg.lastShift.px}px)` : ''}`)}
      {row('swipe navs', dbg.swipeNavs)}
      {row('swipe ignored', `${dbg.swipeIgnored}${Object.keys(dbg.swipeReasons).length ? ' (' + Object.entries(dbg.swipeReasons).map(([k, v]) => `${k}:${v}`).join(' ') + ')' : ''}`)}
      {row('long frames', dbg.longFrames)}
      {/* N6: one-tap device report → clipboard, for CB to paste back. pointerEvents re-enabled
          on the button only (the overlay itself stays click-through). */}
      <button onClick={copyReport} style={{
        pointerEvents: 'auto', marginTop: 6, width: '100%', cursor: 'pointer',
        background: copied ? 'rgba(0,160,0,0.9)' : 'rgba(0,70,40,0.9)', color: 'inherit', border: '1px solid currentColor',
        borderRadius: 5, font: 'inherit', fontWeight: 700, padding: '5px 8px',
      }}>{copied ? '✓ copied — paste to Claude' : 'Copy report'}</button>

      {/* AP11: one-tap More-menu interaction test (open + pick each item, long tasks, tap sizes). */}
      <button onClick={runInteractionTest} disabled={itTesting} style={TEST_BTN}>{itTesting ? 'measuring…' : 'Run interaction test'}</button>
      {itRun && (
        <div style={TEST_WRAP}>
          <div style={TEST_HEAD}>more interaction {itRun.pass ? '✓ AL3' : '✗ AL3'}{itRun.coarse ? ' (touch)' : ''}</div>
          {itRun.error ? <div style={TEST_TRAIL}>{itRun.error}</div> : (<>
            <div style={TEST_ROW}><span>open</span><span>{itRun.open}ms {itRun.open <= 100 ? '✓' : '✗(>100)'}</span></div>
            {itRun.picks.map((p, i) => (
              <div key={i} style={TEST_ROW}><span>{p.warm ? 'pick' : 'pick(cold)'} {p.label}</span><span>{p.ms}ms {p.ms <= (p.warm ? 250 : 600) ? '✓' : '✗'}</span></div>
            ))}
            <div style={TEST_ROW}><span>max long task</span><span>{itRun.maxLongTask}ms {itRun.maxLongTask <= 50 ? '✓' : '✗(>50)'}</span></div>
            <div style={TEST_ROW}><span>max event</span><span>{itRun.maxEventMs}ms</span></div>
            <div style={TEST_ROW}><span>item tap min</span><span>{itRun.itemMinTap}px {(!itRun.coarse || itRun.itemMinTap >= 44) ? '✓' : '✗(<44)'}</span></div>
            <div style={TEST_TRAIL}>no CPU throttle here — device run (4×) is the AL3 gate</div>
          </>)}
        </div>
      )}

      {/* AI2.2: Article-text tester — the one thing CB taps to tell us which sites fail and why. */}
      <button onClick={runArticleTest} disabled={testing} style={TEST_BTN}>{testing ? 'testing…' : 'Test article text'}</button>
      {testRun && (
        <div style={TEST_WRAP}>
          <div style={TEST_HEAD}>article text {testRun.pass}/{testRun.total}</div>
          {/* ADD-9: Firecrawl credits used today / this month, from persistent budget. */}
          {testRun.budget && !testRun.budget.off && (
            <div style={TEST_TRAIL}>
              fc credits — today {testRun.budget.dayUsed}/{testRun.budget.dayCap} · month {testRun.budget.monthUsed}/{testRun.budget.monthCap}
              {testRun.budget.persistent === false ? ' (in-mem)' : ''}
            </div>
          )}
          {testRun.budget && testRun.budget.off && <div style={TEST_TRAIL}>fc credits — off (no key)</div>}
          {/* AJ5: Supabase env status — booleans + matched variable NAMES only (never a value). */}
          {testRun.supabase && (
            <div style={TEST_TRAIL}>
              supabase — url:{testRun.supabase.urlPresent?(testRun.supabase.urlVar||'yes'):'no'} · serverKey:{testRun.supabase.serverKeyPresent?(testRun.supabase.serverKeyVar||'yes'):'no'}{testRun.supabase.serverKeyUnsafe?' · UNSAFE(VITE)':''} · {testRun.supabase.budgetMode}
              {/* AL4: plain-words next step when the budget is NOT persistent (e.g. CB's "add SUPABASE_URL"). */}
              {testRun.supabase.fix && <div style={FIX_HINT}>→ {testRun.supabase.fix}</div>}
            </div>
          )}
          {/* R4: web-search budget — provider keys present?, web cap used/left, shared fc caps, persistence. */}
          {testRun.websearch && (
            <div style={TEST_TRAIL}>
              web search — brave:{testRun.websearch.braveKey?'yes':'no'} · fc:{testRun.websearch.firecrawlKey?'yes':'no'} · web {testRun.websearch.webUsedToday}/{testRun.websearch.webCap} · fc day {testRun.websearch.firecrawlDay} mo {testRun.websearch.firecrawlMonth} · {testRun.websearch.persistent?'persistent':'in-memory'}
            </div>
          )}
          {testRun.noFirecrawl && <div style={TEST_TRAIL}>no-fc run (credit-free) · wait ~{testRun.cooldownLeft}m for a live Firecrawl test</div>}
          {testRun.results.map((o, i) => (
            <div key={i} style={TEST_ITEM}>
              <div style={TEST_ROW}>
                <span>{o.pass ? '✓' : '✗'} {o.family}</span>
                <span>{o.pass ? `${o.chars}c ${o.ms}ms` : o.reason}</span>
              </div>
              {o.trail && <div style={TEST_TRAIL}>{o.trail} · fc:{o.firecrawl || 'n/a'}</div>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
