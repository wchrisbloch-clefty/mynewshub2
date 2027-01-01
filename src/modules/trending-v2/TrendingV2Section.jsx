// AJ2 + AL2: Trending surface (LAZY). Two labelled lanes — "In your world" and "Beyond your
// world" — each chip with its WHY, a US|World region toggle (persisted), Follow / Not-interested.
// AL2: NEVER silent — skeleton while loading; a retry + our own "Heating up" clusters when every
// external signal fails; an honest message when a lane is empty. A ?debug block (per-signal
// ok/count/ms, lane sizes, region, cache age) is published to window.__tv2debug and the Copy report.
// variant="strip" (Home) or "page" (the full Trending page). Fetches after first paint; no polling.
import { useEffect, useRef, useState, useCallback } from 'react';
import { registerSpeakable } from '../listen/registry.js'; // R47
import { topicRowsGen } from '../threads/topics.js'; // R66
import { useSliced } from '../perf/useSliced.js'; // R68
import { noteTrendRows } from '../search-chips/index.js'; // R88
import { matchesInterests, assignLane } from './engine.js';
import { topPost } from '../voices-page/model.js'; // R100
import { isAlt } from '../ranking';
import { ListenButton } from '../listen/ListenStub.jsx';
import './TrendingV2Section.css';
import { runSliced } from '../perf/sliced.js';
import { limit, MAX } from '../subject/index.js';
import { buildTrendsGen, termKey, trendDropReason, laneTopicRows, finalStripRows, rankStrip, keepVoice, pageLanes, TRENDING_MAX, TRENDING_PHONE_FIRST, notePageReject, pageRejectedKeys } from './index.js';
import { wikipediaTop, hackerNewsTop, signalCacheAgeMin, SIGNAL_CACHE_KEYS } from './signals.js';
import { clusterKey } from '../clustering';
import { outletFamily } from '../ranking/family.js';
import { get as voicesNow, subscribe as onVoices } from '../voices-page/store.js'; // R48
import { trendingStatus, heatingUp, cacheAgeMin, TRENDING_COPY } from './view.js';

export const HEAD_FITS = true; // R173: the heading and its four controls fit the narrow right column

let HOME = null; // R100: the topic rows Home last showed → the Trending page lists the same ones
const WORLD_GEOS = ['US', 'GB', 'CA', 'AU', 'IN', 'DE', 'JP', 'BR', 'MX'];
const ld = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } };
const sv = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private */ } };

// V2.4: human label for a trend's category lane (matches the app's CATS labels). A `catLabel` prop
// overrides it; this default keeps the one-file change self-contained for every call site.
const CAT_LANE = { general: 'News', world: 'World', sports: 'Sports', business: 'Business', finance: 'Markets', bloom: 'Energy', tech: 'AI & Tech', popculture: 'Pop Culture', comedy: 'Comedy', health: 'Health' };

function clustersFromArticles(articles) {
  const by = new Map();
  for (const a of articles || []) {
    const k = clusterKey ? clusterKey(a.title) : (a.title || '').slice(0, 48).toLowerCase();
    const c = by.get(k) || { key: k, title: a.title || '', outlets: new Set(), cat: a.cat || null, at: 0 };
    // AV.2 J2: outlets = OUTLET FAMILIES (ESPN NFL + ESPN NBA = ESPN; aggregators count 0), incl. a
    // cluster rep's members and same-title copies.
    for (const m of [a, ...(a._clusterMembers || []), ...(a._dups || [])]) { const f = outletFamily(m && m.source, m && m.title); if (f) c.outlets.add(f); const at = Date.parse(m && m.pubDate); if (at > c.at && at < Date.now() + 36e5) c.at = at; }
    if (!c.cat && a.cat) c.cat = a.cat; // V2.4: carry the cluster's category so a trend shows its lane
    by.set(k, c);
  }
  return [...by.values()].map((c) => ({ key: c.key, title: c.title, outlets: c.outlets.size, cat: c.cat || null, newestAt: c.at }));
}

// Time one signal fetch → { ok, count, ms }.
async function timed(fn) {
  const t0 = (typeof performance !== 'undefined' ? performance.now() : Date.now());
  try { const r = await fn(); const arr = Array.isArray(r) ? r : []; return { ok: true, count: arr.length, ms: Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0), data: arr }; }
  catch { return { ok: false, count: 0, ms: Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0), data: [] }; }
}

export function TrendingV2Section({ articles = [], interests = [], onFollow, onMute, onSeeAll, onSetInterests, variant = 'strip', exclude, keyOf: keyOfItem, cap = TRENDING_MAX, catLabel, laneCat = null, onOpenTopic = null }) {
  const [, voicesTick] = useState(0); useEffect(() => onVoices(() => voicesTick(n => n + 1)), []); // R48
  const [expanded, setExpanded] = useState(false); // R45: phone "+N more"
  // AV.2 J2 (D5): the page's used-set is keyed on ARTICLES (storyKey reads a.title), but trends were
  // checked with keyOf(term-string) → '' → the main↔rail dedupe never fired. Wrap the string as an item.
  const keyOf = keyOfItem ? (s => keyOfItem({ title: s })) : null;
  const laneLabelOf = (t) => { const c = t && t.cat; if (!c) return null; return (catLabel ? catLabel(c) : null) || CAT_LANE[c] || null; };
  // W5: on a CATEGORY page (laneCat set), drop trends that belong to a different category lane — an
  // off-lane Hacker-News AI item no longer shows on Energy. On Home (laneCat null) nothing is dropped.
  // Also drop a Wikipedia-only trend with no matched news cluster: a bare "+368%" spike with no linked
  // headline / outlet count is not a context line.
  // R10: EVERY drop is explained in trendingRejected[] (term, page, reason) — not only R4's verdicts —
  // so a candidate like "Oil Surges as Iran Intensifies Attacks" that never renders says why.
  const page = variant === 'page' ? 'trending' : laneCat || 'general'; // R100: what Home rejected ("already on the page") says nothing about this page
  const logRej = (t, reason) => { try { const W = typeof window !== 'undefined' && window.__dbg; if (W && t) { const r = (W.trendingRejected = W.trendingRejected || []); if (!r.some(x => x.term === String(t.term).slice(0, 70) && x.page === page)) r.push({ term: String(t.term).slice(0, 70), page, reason }); } } catch { /* debug only */ } };
  // R10: one gate for every lane — returns true to keep, else logs the reason.
  const onPage = []; // R19 (b): in-lane rows dropped only because their story is already on the page
  const rejectedKeys = new Set(); // R38: every term rejected on this page — it never renders
  const gate = (t, strong) => {
    const reason = trendDropReason(t, { exclude, keyOf, laneCat, strong });
    if (reason) notePageReject(page, termKey(t.term), reason); // R51: page-level, every reason
    if (reason) { logRej(t, reason); rejectedKeys.add(termKey(t.term)); }
    if (reason === 'already-on-page' && !strong) onPage.push(t);
    return !reason;
  };
  const [region, setRegion] = useState(() => ld('tv2_region', 'US'));
  const [lanes, setLanes] = useState(null);           // { in, beyond } or null (loading)
  const [status, setStatus] = useState('loading');     // 'loading' | 'ok' | 'error'
  const [debug, setDebug] = useState(null);
  const [muted, setMuted] = useState(() => new Set(ld('tv2_muted', [])));
  const [nonce, setNonce] = useState(0);               // retry
  const abortRef = useRef(null);

  const run = useCallback(async () => {
    const ctrl = new AbortController(); abortRef.current = ctrl;
    const signal = ctrl.signal;
    setStatus('loading');
    const fetchJson = async (u) => { const r = await fetch(u, { signal }); return r.ok ? r.json() : null; };
    const proxyTerms = async (geo) => {
      const u = `/api/feed?url=${encodeURIComponent(`https://trends.google.com/trending/rss?geo=${geo}`)}`;
      const r = await fetch(u, { signal }); if (!r.ok) throw new Error('gt');
      const j = await r.json(); return (j.items || []).map((i) => ({ term: i.title, geo }));
    };
    try {
      const geos = region === 'World' ? WORLD_GEOS.slice(0, 5) : ['US'];
      const [gt, wiki, hn] = await Promise.all([
        timed(() => Promise.all(geos.map(proxyTerms)).then((l) => l.flat())),
        timed(() => wikipediaTop({ fetchJson, signal })),
        timed(() => hackerNewsTop({ fetchJson, signal })),
      ]);
      if (signal.aborted) return;
      const clusters = clustersFromArticles(articles);
      let ring = []; try { ring = JSON.parse(sessionStorage.getItem('tv2_ring') || '[]'); } catch { /* */ }
      const built = await runSliced(buildTrendsGen({ signals: { gtrends: gt.data, wikipedia: wiki.data, hn: hn.data }, clusters, interests, ring, caps: { beyond: 6 } }), { label: 'trending-signals' }); if (!built) return; // R76
      // AP10: honest per-signal state — `empty` (ok but 0 items) is NOT `ok`; a ≤3ms fetch is a
      // sessionStorage cache hit → `cached` + its age; `gdelt` always listed (disabled by default).
      const stateOf = (r, cacheKey) => { if (!r.ok) return 'fail'; if ((r.count || 0) === 0) return 'empty'; if (cacheKey && r.ms <= 3) return 'cached'; return 'ok'; };
      const sig = {
        googleTrends: { ok: gt.ok, state: stateOf(gt, null), count: gt.count, ms: gt.ms },
        wikipedia: { ok: wiki.ok, state: stateOf(wiki, SIGNAL_CACHE_KEYS.wikipedia), count: wiki.count, ms: wiki.ms, cacheAgeMin: wiki.ms <= 3 ? signalCacheAgeMin(SIGNAL_CACHE_KEYS.wikipedia) : null },
        hn: { ok: hn.ok, state: stateOf(hn, SIGNAL_CACHE_KEYS.hn), count: hn.count, ms: hn.ms, cacheAgeMin: hn.ms <= 3 ? signalCacheAgeMin(SIGNAL_CACHE_KEYS.hn) : null },
        gdelt: { ok: false, state: 'disabled', count: 0, ms: 0 },
      };
      const st = trendingStatus(sig);
      const inLane = built.in.filter((t) => !muted.has(t.term));
      const beyondLane = built.beyond.filter((t) => !muted.has(t.term));
      // When every external signal failed, carry the lanes with our own clusters so the surface
      // is never empty (the "Heating up" fallback).
      const heating = st === 'error' ? heatingUp(clusters) : [];
      // AQ6: candidate-set sizes + the WHY of each In item, so the report explains a thin lane.
      const dbg = { status: st, signals: sig, region, laneIn: inLane.length, laneBeyond: beyondLane.length, heating: heating.length, cacheAgeMin: cacheAgeMin(Number(sessionStorage.getItem('tv2_at')) || null), candidates: built._candidates || null, inWhy: inLane.slice(0, 6).map((t) => ({ term: t.term, why: t.why, via: t.qualifiedVia || (t.signals || []).join('+') })) };
      try { sessionStorage.setItem('tv2_at', String(Date.now())); } catch { /* */ }
      if (typeof window !== 'undefined') window.__tv2debug = dbg;
      setDebug(dbg); setStatus(st);
      setLanes({ in: inLane, beyond: beyondLane, heating });
    } catch { if (!signal.aborted) { setStatus('error'); setLanes({ in: [], beyond: [], heating: heatingUp(clustersFromArticles(articles)) }); } }
  }, [region, articles, interests, muted, nonce]);

  useEffect(() => {
    const id = setTimeout(run, 50);
    const onHide = () => { if (document.hidden && abortRef.current) abortRef.current.abort(); };
    document.addEventListener('visibilitychange', onHide);
    return () => { clearTimeout(id); abortRef.current && abortRef.current.abort(); document.removeEventListener('visibilitychange', onHide); };
  }, [run]);

  const mute = (term) => { setMuted((p) => { const n = new Set(p); n.add(term); sv('tv2_muted', [...n]); return n; }); if (onMute) onMute(term); };
  const pickRegion = (r) => { setRegion(r); sv('tv2_region', r); };
  const [menuFor, setMenuFor] = useState(null); // W2: which row's ⋯ overflow menu is open

  // W2: ONE sleek row per trend — [rank numeral] · [title ≤2 lines, word-boundary clamp] · [one-line
  // meta: "Energy · 12 outlets" / "Wikipedia · +368%"] · [one trailing 44×44 "⋯" overflow, always
  // visible at 40% opacity, opening Follow topic / Not interested]. No per-row ☆/✕, no flame/heat icons.
  const Row = (t, canMute, rank) => {
    const open = menuFor === t.term;
    return (
    <div key={t.term} className={`tv2-row${open ? ' tv2-row-menu-open' : ''}`}>
      <span className="tv2-row-rank" aria-hidden="true">{rank}</span>
      <button className="tv2-row-main" onClick={() => (t.post ? window.open(t.link, '_blank', 'noopener') : t._topic && onOpenTopic ? onOpenTopic(t) : onFollow && onFollow(t))} title={t.why || t.label}>
        <span className="tv2-row-term">{t.term}</span>
        <span className="tv2-row-ctx">{t.via === 'voices' && <span className="tv2-voices">{t.alt ? 'Voices · Alt view' : 'Voices'}</span>}{(() => { const ln = laneLabelOf(t); return ln ? `${ln} · ${t.why}` : t.why; })()}</span>
      </button>
      <button className="tv2-ovf" aria-label={`More options for ${t.term}`} aria-haspopup="menu" aria-expanded={open}
        onClick={(e) => { e.stopPropagation(); setMenuFor(open ? null : t.term); }}>⋯</button>
      {open && (
        <div className="tv2-ovf-menu" role="menu">
          {!t.post && <button role="menuitem" onClick={(e) => { e.stopPropagation(); setMenuFor(null); onFollow && onFollow(t); }}>Follow topic</button>}
          {(canMute || t._topic || t.post) && <button role="menuitem" onClick={(e) => { e.stopPropagation(); setMenuFor(null); mute(t.compact || t.term); /* R80: the topic, not today's wording of it */ }}>Not interested</button>}
        </div>
      )}
    </div>
    );
  };
  const RowList = (items, canMute) => (
    <div className="tv2-rows">{items.map((t, i) => Row(t, canMute, i + 1))}</div>
  );

  const Skeleton = () => (
    <div className="tv2-rows" aria-hidden="true">{[0,1,2,3].map((i) => <div key={i} className="tv2-row tv2-sk-row"/>)}</div>
  );

  // AR4.1/AR4.2 + U3: dedupe against higher-priority modules (Top Stories + Developing), drop
  // adult/non-English noise, and — U3 item 3 — DROP any trend with no context line (no `why`), so
  // every rendered row carries a context line. Beyond/Heating keep the stronger corroboration gate.
  const inLane = (lanes ? lanes.in : []).filter((t) => gate(t, false));
  const beyondLane = (lanes ? lanes.beyond : []).filter((t) => gate(t, true)).slice(0, TRENDING_MAX); // R45: was 6
  const heating = (lanes ? (lanes.heating || []) : []).filter((t) => gate(t, true));
  // U3 item 4: the strip is ONE flat ranked rail (In first, then Beyond), deduped by term, up to
  // `cap` rows. W5: on Home, break ties toward outlet breadth (a ≥3-outlet cluster outranks a bare
  // wiki spike) so a widely-covered serious story leads over a thin discovery item.
  const _seen = new Set();
  const outletsOf = (t) => (t && t.detail && typeof t.detail.velocity === 'number' ? t.detail.velocity : 0) + (/(\d+)\s*outlet/.exec(t && t.why || '') ? Number(/(\d+)\s*outlet/.exec(t.why)[1]) : 0);
  // R56: news-derived TOPIC rows (same engine as Sports) — every page gets real trending topics from its
  // own window; they rank with the signal rows by outlets × velocity.
  // R66: rows are TOPICS (threads/topics.js), computed once per story set and off the render path (R68).
  const topicRes = useSliced(function* () {
    const rejected = []; const rows = yield* topicRowsGen(articles, { isAlt, rejected, max: variant === 'page' ? 30 : TRENDING_MAX + 5, boost: (r) => (matchesInterests(`${r.term} ${r.lead}`, interests) ? 1.35 : 1) });
    return { rows, rejected };
  }, [articles, interests, variant], { label: 'trending', initial: null }) || { rows: [], rejected: [], wait: true };
  if (variant === 'strip' && !laneCat && topicRes.rows.length) HOME = { rows: topicRes.rows, at: Date.now() };
  const topicRows = topicRes.rows.filter((t) => !muted.has(t.compact || t.term));
  useEffect(() => { for (const r of topicRes.rejected) logRej(r, r.reason); if (variant === 'strip' && !laneCat && topicRes.rows.length) noteTrendRows(topicRes.rows); }, [topicRes]); // eslint-disable-line react-hooks/exhaustive-deps
  // an outside signal about a story that already sits in a topic is that topic, not a second row
  const topicOf = (t) => { const m = String(t.matchedTitle || '').replace(/\s+[-–|]\s+[^-–|]{2,40}$/, '').replace(/\s+/g, ' ').trim().toLowerCase(); return m ? topicRows.find((r) => r.titles.has(m)) : null; };
  const own = (list) => list.filter((t) => { const r = topicOf(t); if (r) { logRej(t, `collapsed-into:${r.term}`); return false; } return true; });
  const inLaneOwn = own(inLane), beyondOwn = own(beyondLane);
  // R48: rows CB's confirmed voices earned (rules in voices-page/model.js) — through the SAME gates and cap.
  // A term already on the strip keeps its row and gains the Voices chip.
  const voiceRows = variant === 'strip' || variant === 'page' ? voicesNow().trends.filter((t) => !muted.has(t.term) && gate(t, false)) : [];
  const voiced = new Map(voiceRows.map(t => [termKey(t.term), t]));
  for (const [k, v] of [...voiced]) { const r = topicRows.find((x) => x.words.includes(k) || [...x.titles].some((s) => s.includes(String(v.term).toLowerCase()))); if (r) { voiced.delete(k); voiced.set(termKey(r.term), v); voiceRows.splice(voiceRows.indexOf(v), 1); } }
  let stripRows = [...inLaneOwn, ...beyondOwn, ...topicRows].map((t) => { const v = voiced.get(termKey(t.term)); return v ? { ...t, via: 'voices', voices: v.voices, alt: v.alt, why: `${v.voices[0]} · ${t.why}` } : t; }).concat(voiceRows).filter((t) => { const k = termKey(t.term); /* J2: near-identical terms are one row */ if (_seen.has(k)) return false; _seen.add(k); return true; });
  stripRows = rankStrip(stripRows, { laneCat, scoreOf: (t) => t._score || outletsOf(t) });
  // R19 (b): a category page whose lane stories are all on the page shows their TOPICS, not "Nothing".
  if (laneCat && !stripRows.length && onPage.length) stripRows = laneTopicRows(onPage, { laneCat, cap });
  // R38: lane topic rows are a deliberate re-admission; everything else that was rejected stays out
  stripRows = stripRows.map(t => (t && t.topic ? { ...t, readmittedBy: 'lane-topic' } : t));
  for (const k of pageRejectedKeys(page)) rejectedKeys.add(k); // R51: the page's ONE reject list
  stripRows = finalStripRows(stripRows, { rejectedKeys });
  if (variant === 'strip' && !laneCat) { const { kept, left } = limit(stripRows, MAX.trending, { min: 3 }); stripRows = kept; for (const t of left) logRej(t, 'subject-limit'); } // R142: Home, two rows a subject
  // R100: Home (and the Trending page) always keep one row for Voices: a topic a voice earned, else the top post of the last 24 h.
  const post = laneCat || topicRes.wait ? null : topPost(voicesNow().posts, { muted }), max = Math.min(cap, TRENDING_MAX);
  const stripShown = laneCat || variant !== 'strip' ? stripRows.slice(0, max) : keepVoice(stripRows, post, { cap: max }); // R45: cap ≤ TRENDING_MAX
  if (variant === 'strip') for (const t of stripRows) if (!stripShown.includes(t)) logRej(t, 'over-cap');
  const warm = !!HOME && Date.now() - HOME.at < 9e5, opened = useRef({}); if (opened.current.interests !== interests) opened.current = { interests, n: 0 }; // R110: opened from Home, the first lane never grows under the reader; a thinner topic waits for the next visit
  const lanesShown = variant === 'page' ? pageLanes({ capIn: opened.current.n || TRENDING_MAX, home: HOME && Date.now() - HOME.at < 9e5 ? HOME.rows.filter((t) => !muted.has(t.compact || t.term)) : [], topics: topicRows, voiced, voiceRows, inside: inLaneOwn, outside: beyondOwn, post, laneOf: (t) => assignLane({ term: t.term, matchedTitle: t.lead || t.matchedTitle }, { interests }) }) : null;
  if (lanesShown && warm && !topicRes.wait && !opened.current.n) opened.current.n = lanesShown.in.length;
  const pageRows = lanesShown ? [...lanesShown.in, ...lanesShown.beyond] : stripShown;
  // X6: publish exactly what the strip RENDERS (term + real category + why), scoped to this lane, so
  // the report's trendingRendered reconciles against the DOM (vs the raw __tv2debug pool).
  useEffect(() => {
    if (typeof window === 'undefined' || !window.__dbg) return;
    try { ((window.__dbg = window.__dbg || {}).__pageOf = window.__dbg.__pageOf || {}).trendingRendered = (laneCat || 'general'); window.__dbg.trendingRendered = { laneCat: laneCat || null, variant, input: topicRes.rejected.input || null, /* R90: same hash = same stories */ rows: pageRows.map((t) => ({ term: t.term, cat: t.cat || null, why: t.why || null, stories: t.stories ?? null, outlets: t.outlets ?? (outletsOf(t) || null), newestAgeH: t.newestAgeH ?? null, threadId: t.threadId || null, mergedFrom: t.mergedFrom || (t.threadId ? [t.threadId] : []), seeded: !!t.seeded, ...(t.via ? { via: t.via, voices: t.voices } : {}) })) }; } catch { /* */ }
  });

  // R47: Trending list read-out — the rows the strip renders, each term + its context line.
  const spRef = useRef([]); spRef.current = variant === 'strip' ? stripShown : [];
  useEffect(() => { if (variant !== 'strip') return undefined; return registerSpeakable('module:trending', 'Trending', 'module', () => ({ title: 'Trending', max: 10,
    items: (spRef.current || []).map(t => ({ id: t.term, kind: 'trend', text: `${t.term}.${t.why ? ` ${t.why}.` : ''}` })) })); }, [variant]);
  // R38: minimum rows = 0 — prefer no row to an off-topic one; an empty strip is hidden (no blank module)
  // R66: news topics never wait for Google Trends / Wikipedia / Hacker News, and a refresh never puts the grey
  // skeleton back over rows that are already there (each arriving feed used to restart the wait).
  const view = variant === 'page' ? (topicRes.wait || (!pageRows.length && status === 'loading') ? 'loading' : 'ok') : variant === 'strip' && (topicRows.length > 0 || (status === 'loading' && lanes)) ? 'ok' : status;
  if (variant === 'strip' && view === 'ok' && stripShown.length === 0) return null;
  return (
    <section className={`tv2 tv2-${variant}`} data-no-swipe>
      <div className={HEAD_FITS ? 'tv2-head tv2-fit' : 'tv2-head'}>
        <span className="section-label">Trending</span>{/* W1: count removed */}
        <div className="tv2-head-controls">
          <div className="tv2-region" role="tablist" aria-label="Trending region">
            <button className={region === 'US' ? 'on' : ''} role="tab" aria-selected={region === 'US'} onClick={() => pickRegion('US')}>US</button>
            <button className={region === 'World' ? 'on' : ''} role="tab" aria-selected={region === 'World'} onClick={() => pickRegion('World')}>World</button>
          </div>
          {variant === 'strip' && stripShown.length > 0 && <ListenButton target="module:trending"/>}
          {variant === 'strip' && onSeeAll && <button className="tv2-seeall" onClick={onSeeAll}>See all →</button>}
        </div>
      </div>

      {view === 'loading' && <Skeleton/>}

      {view === 'error' && (
        <div className="tv2-lane">
          <div className="tv2-error">{TRENDING_COPY.errorRetry} <button className="tv2-retry" onClick={() => setNonce((n) => n + 1)}>Retry</button></div>
          {heating.length > 0 && (
            <>
              <div className="tv2-lane-label">Heating up</div>
              {RowList(heating.slice(0, cap), false)}
            </>
          )}
        </div>
      )}

      {/* R45: every row stays in the DOM (trendingRendered === DOM rows); on phone, rows past the first
          TRENDING_PHONE_FIRST are hidden by CSS until "+N more" expands in place (below — nothing above
          the strip moves). ≥768 the button is hidden and all rows show, two columns where width allows. */}
      {view === 'ok' && variant === 'strip' && stripShown.length > 0 && (
        <>
          <div className={`tv2-rows tv2-strip-rows${expanded ? '' : ' tv2-collapsed'}`}>{stripShown.map((t, i) => Row(t, true, i + 1))}</div>
          {!expanded && stripShown.length > TRENDING_PHONE_FIRST && (
            <button type="button" className="tv2-more" onClick={() => setExpanded(true)}>+{stripShown.length - TRENDING_PHONE_FIRST} more</button>
          )}
        </>
      )}
      {/* R10: never a header over a blank body — one honest line instead (rails.trending rows 0). */}
      {view === 'ok' && variant === 'strip' && stripShown.length === 0 && <div className="tv2-empty tv2-empty-strip">{TRENDING_COPY.stripEmpty}</div>}

      {view === 'ok' && variant === 'page' && (
        <>
          {[['In your world', lanesShown.in], ['Beyond your world', lanesShown.beyond]].map(([name, items], i) => items.length > 0 && (
            <div className="tv2-lane" key={name}>
              <div className="tv2-lane-label">{name}</div>
              {RowList(items, i > 0)}
            </div>
          ))}
          {pageRows.length === 0 && (
            <div className="tv2-lane">
              <div className="tv2-empty">{TRENDING_COPY.pageEmpty}</div>
              {onSetInterests && <button className="tv2-setint" onClick={onSetInterests}>Choose topics</button>}
            </div>
          )}
        </>
      )}

      {variant === 'page' && debug && typeof window !== 'undefined' && window.location && /[?&]debug=1/.test(window.location.search) && (
        <pre className="tv2-debug">{`trending · region ${debug.region} · in ${debug.laneIn} · beyond ${debug.laneBeyond}`}
{`google-trends: ${debug.signals.googleTrends.state} ${debug.signals.googleTrends.count} ${debug.signals.googleTrends.ms}ms`}
{`wikipedia: ${debug.signals.wikipedia.state} ${debug.signals.wikipedia.count} ${debug.signals.wikipedia.ms}ms${debug.signals.wikipedia.cacheAgeMin != null ? ` (${debug.signals.wikipedia.cacheAgeMin}m)` : ''}`}
{`hacker-news: ${debug.signals.hn.state} ${debug.signals.hn.count} ${debug.signals.hn.ms}ms${debug.signals.hn.cacheAgeMin != null ? ` (${debug.signals.hn.cacheAgeMin}m)` : ''}`}
{`gdelt: ${debug.signals.gdelt.state} ${debug.signals.gdelt.count} ${debug.signals.gdelt.ms}ms`}
{`cache age: ${debug.cacheAgeMin == null ? '—' : debug.cacheAgeMin + 'm'}`}</pre>
      )}
    </section>
  );
}
