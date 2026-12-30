// Everything the ?debug=1 report learns from App.jsx, written to window.__dbg. R101: moved out of App.jsx so a
// normal page view never downloads it; App calls it through dlog(), which loads this file only under ?debug=1.
import { laneMixDetail } from '../clustering/index.js';
import { hasUsableImage } from '../source-image/detect.js';
import { storyBreadth, countOutlets, expandMembers } from '../importance/index.js';
import { outletFamily } from '../ranking/family.js';
import { laneVerdict } from '../lanes/index.js';
import { laneForPage } from '../top-headlines/select.js';
import { runSliced } from '../perf/sliced.js';
import { OG_BUDGET_MAX } from '../og-budget/index.js';
import { houstonLocalSignal } from '../houston.js';

const pageOf = () => (window.__dbg.__pageOf = window.__dbg.__pageOf || {});

// R101: "top importance" is said only when the lead's score IS the highest shown; otherwise the report names why not.
export function heroReport(rows) {
  const h = rows[0], n = Math.round(h.importance), skipped = [...(h._heroSkipped || [])];
  for (const x of rows.slice(1)) if (Math.round(x.importance) > n && !skipped.some(s => s.title === x.title.slice(0, 90))) skipped.push({ title: x.title.slice(0, 90), reason: `score ${Math.round(x.importance)}, rose after the page was shown; the order holds until the next refresh` });
  const passed = skipped.some(s => /^score/.test(s.reason));
  const why = String(h._heroWhy || 'top importance').replace(/, score \d+$/, '').replace('top importance', passed ? 'best allowed lead' : 'top importance');
  return { why: `${why}, score ${n}`, skipped };
}
export function topStories({ cat, arts, mkt, topStoryItems, liveTopStoryItems, topStoriesHeld, topStoriesCommitted, poolSize, impWhy, storyKey }) {
  window.__dbg.heldTopStories = topStoriesHeld; window.__dbg.topStoriesCommitted = topStoriesCommitted; window.__dbg.topStoriesLive = liveTopStoryItems.length; window.__dbg.topStoriesWithImg = liveTopStoryItems.filter(a => hasUsableImage(a.img)).length;
      // V4: per-Top-Story importance the booth can audit — rank (visual slot), title, score, the full
      // component breakdown, the cluster members that earned the breadth, and rendered=true (this IS the
      // rendered Top Stories list). marketMode records the market-dominance state that fed the scores.
      const _now = Date.now();
      pageOf().importance = cat; { const h = topStoryItems[0]; window.__dbg.__pageOf.heroInfo = cat; window.__dbg.heroInfo = h ? { title: (h.title || '').slice(0, 90), ...heroReport(topStoryItems), source: outletFamily(h.source, h.title) || h.source, outlets: storyBreadth(h).n, outletCountSource: { from: 'stories loaded on this device this session', storiesLoaded: poolSize(arts), categoriesLoaded: Object.values(arts).filter(l => (l || []).length).length, why: 'phone and iPad run the same sources and the same count; they differ only when one has loaded more categories' }, myTeamsLabel: false, myTeamsTeam: null } : null; } // R31
      window.__dbg.importance = topStoryItems.map((a, i) => ({
        rank: i + 1,
        rendered: true,
        key: storyKey(a),
        title: (a.title || '').slice(0, 70),
        membersTotal: (a._members || expandMembers(a)).length,
        score: a.importance,
        why: impWhy(a._impParts, a),
        components: a._impParts || null,
        members: (a._members || []).filter((m, i, arr) => arr.findIndex(x => (outletFamily(x.source, x.title) || x.source) === (outletFamily(m.source, m.title) || m.source)) === i).map(m => ({ /* R29: a source counts once */ title: String(m.title || '').slice(0, 90), /* R53: the booth sees what is inside a cluster */ source: m.source, ageMin: m.pubDate ? Math.round((_now - new Date(m.pubDate).getTime()) / 60000) : null, cat: m.cat, opinion: !!m._opinion, stale: m._stale ? true : undefined })), // R8: last-good items from a failing source still count
      }));
      window.__dbg.marketMode = { active: !!mkt.active, moving: !!mkt.moving, session: mkt.session || null, recap: !!mkt.recap, spx: mkt.spx ?? null, dow: mkt.dow ?? null, nasdaq: mkt.nasdaq ?? null, oil: mkt.oil ?? null, gas: mkt.gas ?? null };
      // V4: imagesRendered — what the eye actually sees up top. heroKind is 'image' only when slot 1
      // rendered a real photo (pickHero/hasUsableImage), else 'text'; thumbs counts the Top Stories
      // that rendered with a usable image. Lets the booth reconcile "blank slot" reports against truth.
      pageOf().imagesRendered = cat; window.__dbg.imagesRendered = { heroKind: hasUsableImage((topStoryItems[0] || {}).img) ? 'image' : 'text', thumbs: topStoryItems.filter(a => hasUsableImage(a.img)).length, topStories: topStoryItems.length };
}
export function breakingCounts(breakingItems, ns) {
    const byTitle = new Map((breakingItems || []).map((b, k) => [b.title, ns[k]]));
    for (const r of window.__dbg.breaking || []) { const n = byTitle.get(r.title); if (n != null) { r.why = typeof r.why === 'string' ? r.why.replace(/^\d+ outlets/, `${n} outlets`) : r.why; if (r.detail) r.detail.outlets = n; } }
    for (const r of window.__dbg.breakingRaw || []) { const b = (breakingItems || []).find(x => (x.title || '').slice(0, 70) === r.title); if (b) { r.outlets = b._breakingOutlets; r.why = b._breakingWhy; } }
}
export function headlineRejects(cat, rejected) { // R9
  window.__dbg.topHeadlinesDropped = rejected.slice(0, 40).map(x => ({ title: String(x.title || '').slice(0, 60), reason: x.reason })); pageOf().headlineRejects = cat; window.__dbg.headlineRejects = rejected.filter(x => /^quality:|^obscure-outlet$|^ai-model-not-energy$/.test(x.reason)).map(x => ({ title: String(x.title || '').slice(0, 90), reason: x.reason, rule: x.rule || x.reason, outlet: x.outlet || null })); /* R42: outlet + rule on every entry */
}
export async function rival({ live, cat, isHome, arts, topStoryItems, topHeadlines }) {
  const m = await import('../rival-delta/index.js'); if (!live()) return;
  const rd = await runSliced(m.rivalDeltaGen({ cat: isHome ? 'general' : cat, items: arts[isHome ? 'general' : cat] || [], ours: [...topStoryItems, ...topHeadlines.map(r => ({ ...(r.item || {}), title: r.title }))], dropped: [...(window.__dbg.topStoriesDropped || []), ...(window.__dbg.headlineRejects || window.__dbg.topHeadlinesDropped || []), ...(window.__dbg.importanceOmitted || [])], merged: window.__dbg.mergedEvents || [], laneOk: a => laneVerdict(a, laneForPage(cat, isHome), {}).ok }), { label: 'rival-delta', cancelled: () => !live() }); if (!live() || rd === undefined) return; pageOf().rivalDelta = cat; window.__dbg.rivalDelta = rd;
}
export function headlines({ cat, isHome, mkt, thLane, thPending, topHeadlines, breakingItems, catBreaking, topStoryKeys, topStoryClaim, storyKey }) {
  const MR = /\b(s&p|nasdaq|dow|fed|federal reserve|rate (?:hike|cut)|interest rate|inflation|cpi|tariff|oil price|gas price|recession|yields?|stocks?|wall street|jerome powell)\b/i;
  pageOf().breakingRendered = cat; const _br = topHeadlines.filter(r => r.breaking), _bc = isHome ? (breakingItems || []) : catBreaking; const _placed = _bc.filter(b => topStoryKeys.has(storyKey(b)) || topStoryClaim.has(b)); window.__dbg.breakingRendered = { cat, marketActive: !!mkt.active, candidates: _bc.length, hiddenReason: _br.length ? null : !_bc.length ? 'no-candidates' : _placed.length === _bc.length ? 'same-as-top-stories' : _placed.length ? `same-as-top-stories:${_placed.length}, below-the-cut:${_bc.length - _placed.length}` : 'below-the-cut', rows: _br.map(r => ({ title: (r.title || '').slice(0, 70), source: r.source, why: r.why, macro: MR.test(r.title || '') })) };
  pageOf().topHeadlines = cat; window.__dbg.topHeadlines = { cat, lane: thLane, pending: thPending, rows: topHeadlines.map(r => ({ title: (r.title || '').slice(0, 70), source: r.source, outlets: r.outlets, core: r.core, ageMin: r.ageMin, breaking: r.breaking, developing: r.developing, myTeam: r.myTeam, why: r.why })) };
}
export function omitted(cat, omittedTop, mergedEvents, topDropped) { // R7: mergedEvents[] = every R2c same-event merge
  pageOf().importanceOmitted = cat; window.__dbg.importanceOmitted = omittedTop; pageOf().mergedEvents = cat; window.__dbg.mergedEvents = mergedEvents; window.__dbg.topStoriesDropped = topDropped;
}
export function breaking(q, _rej) {
  window.__dbg.breaking = q.map(b => ({ title: b.title, source: b.source, why: b._breakingWhy, detail: b._breakingWhyDetail ? { ...b._breakingWhyDetail, outlets: countOutlets({ ...b, _members: b._clusterMembers }) } : null, /* R35: the ONE registered count */ sources: b._clusterSources || [] })); window.__dbg.breakingRejected = _rej.slice(0, 40);
    // V4: breakingRaw = the full qualified global pool before per-page relevance/dedupe filtering,
    // so the booth can see what was available vs. what each page actually rendered (breakingRendered).
    window.__dbg.breakingRaw = q.map(b => ({ title: (b.title || '').slice(0, 70), source: b.source, why: b._breakingWhy, outlets: Number.isFinite(b._breakingOutlets) ? b._breakingOutlets : countOutlets({ ...b, _members: b._clusterMembers }) })); /* R58: same authority as the row */
}
export function houston(arts, houstonItems, HOUSTON_SOURCES, houstonGateOpen) {
  const src = Object.values(arts || {}).flat().filter(a => HOUSTON_SOURCES.includes(a.source)), loc = src.filter(houstonLocalSignal); window.__dbg.houstonPool = { fromHoustonSources: src.length, local: loc.length, items: houstonItems.length, inMainFeed: loc.filter(houstonGateOpen).length };
}
export function slowFeeds(cat, slowRep) {
  window.__dbg.slowFeeds = [...(window.__dbg.slowFeeds||[]).filter(x=>x.cat!==cat), ...slowRep];
}
export function sources(cat, srcDbg) {
  const s = window.__dbg.sources = window.__dbg.sources || {}; s[cat] = srcDbg.slice().sort((a,b)=>(a.status==='ok'?1:0)-(b.status==='ok'?1:0));
}
export function imagesInFeed(cat, clean) {
  (window.__dbg.imagesInFeed = window.__dbg.imagesInFeed || {})[cat] = { total: clean.length, withImage: clean.filter(a => hasUsableImage(a.img)).length };
}
export function imageless(cat, imgless, fromGnews) {
  const sp = window.__dbg.imagelessSplit = window.__dbg.imagelessSplit || {}; sp[cat] = { imageless: imgless.length, fromGnewsFallback: fromGnews, feedNoImage: imgless.length - fromGnews };
}
export function images(cat, toEnrich, imgless) {
  const IMG = (window.__dbg.images = window.__dbg.images || {}); IMG[cat] = { attempted: toEnrich.length, enriched: 0, failed: 0, skipped: imgless.length - toEnrich.length, reasonHistogram: {} }; IMG._total = (IMG._total || { attempted: 0, max: OG_BUDGET_MAX }); IMG._total.attempted += toEnrich.length;
}
export function timing({ cat, t0, done, startMs, ms, srcDbg, on }) {
  (window.__dbg.categoryFirstPaintMs = window.__dbg.categoryFirstPaintMs || {})[cat] = done-t0;
  // R64: where that time went. startMs = page load → this category's turn; queueMs = the slowest source's wait for a fetch slot; fetchMs = the slowest single fetch; parseMs = client work; renderMs = commit → next frame.
  const live=srcDbg.filter(x=>x.fetchMs>0), T=(window.__dbg.categoryTiming = window.__dbg.categoryTiming || {}), row=T[cat]={ startMs: startMs, queueMs: live.length?Math.max(...live.map(x=>x.queueMs)):0, fetchMs: live.length?Math.max(...live.map(x=>x.fetchMs)):0, batchMs: ms, parseMs: done-t0-ms, renderMs: null, totalMs: done-t0, sources: on.length };
  requestAnimationFrame(()=>setTimeout(()=>{ row.renderMs=Date.now()-done; },0));
}
export function enriched({ cat, got, out, hist, queueMs }) {
  if (!window.__dbg.images || !window.__dbg.images[cat]) return;
    const im = window.__dbg.images[cat]; im.enriched = got; im.failed = out.length - got; im.reasonHistogram = hist;
    // AR4.4: enriched images now exist in the feed — reflect them in the imagesInFeed total.
    if (window.__dbg.imagesInFeed && window.__dbg.imagesInFeed[cat]) window.__dbg.imagesInFeed[cat].withImage += got;
    // V4: queueMsByCategory — wall time this category's og-enrichment pool took, with how many
    // links it drained, so the booth can see which category's enrichment is slow (not just that
    // images are missing). Guarded by DEBUG; zero cost in production.
    const qm = (window.__dbg.queueMsByCategory = window.__dbg.queueMsByCategory || {});
    qm[cat] = { ms: queueMs, drained: out.length };
}
export function laneMix(homeClusters) { const l = laneMixDetail(homeClusters); window.__dbg.clusterLaneMix = l.length; window.__dbg.clusterLaneMixDetail = l.slice(0, 10); }
// one value (and, with a page, whose value it is)
export function set(key, value, page) { window.__dbg[key] = value; if (page) pageOf()[key] = page; }
export function quiet(name, st, cat) { const q = window.__dbg.quietSources = window.__dbg.quietSources || {}, e = q[name] || { quiet: 0, down: 0, cat }; e[st]++; q[name] = e; }
export function badge(src, st) { (window.__dbg.teamBadgeLoads = window.__dbg.teamBadgeLoads || {})[src] = st; }
export function geo(p) { console.log('[geo-mix] promoted:', (p.title || '').slice(0, 60)); }
export function satire(all, rest, held) {
  console.log(`[satire] before ${all.length} → after ${rest.length} (held back ${held.length}):`);
  for (const s of held) console.log(`[satire]   "${s.title}" — source: ${s.source || 'unknown'} (${s.link || ''})`);
}
let wired = false;
export function interaction(label, t0, t1) { // H3: tap → painted, and every long task after the first tap
  if (!wired && typeof PerformanceObserver !== 'undefined') {
    wired = true;
    try { new PerformanceObserver(l => { const a = window.__dbg.longtasks = window.__dbg.longtasks || []; for (const e of l.getEntries()) a.push(Math.round(e.duration)); }).observe({ entryTypes: ['longtask'] }); } catch { /* */ }
  }
  (window.__dbg.interaction = window.__dbg.interaction || {})[label] = Math.round(t1 - t0);
}
// moved out of App.jsx (first bundle) with R148, unchanged
export function label(title, v) { (window.__dbg.labels = window.__dbg.labels || {})[title] = v; }
// seeds synthetic "new" general stories so the pill can be exercised headlessly
export function stageDemo(setPendingNew) {
  window.__stageDemo = (n = 2) => {
    const now = Date.now();
    setPendingNew(p => ({ ...p, general: Array.from({ length: n }, (_, i) => ({
      title: `Freshly staged story ${i + 1}`, link: `https://ex.com/new/${now}/${i}`, source: 'Reuters',
      cat: 'general', pubDate: new Date(now - i * 60000).toISOString() })) }));
  };
}
// X6: the active route (so the report's DOM-scoped blocks name their page) + a floor for queueMsByCategory, so EVERY category
// reports {ms,drained:0} when nothing drained: a missing key must never read as a stall
export function route(tab, cats) {
  window.__dbg.route = tab; const qm = (window.__dbg.queueMsByCategory = window.__dbg.queueMsByCategory || {});
  for (const c of Object.keys(cats || {})) if (!qm[c]) qm[c] = { ms: 0, drained: 0 };
}
// Frame-gap sampler (debug only): the longest gap between two animation frames in the first 8 s. Safari has no
// Long Task API, so `longTasks` is Chromium-only — this is the number to read on an iPad / iPhone.
export function sampleFrameGaps(ms = 8000) {
  if (typeof requestAnimationFrame === 'undefined' || typeof document === 'undefined') return;
  let last = 0, start = 0;
  const f = t => {
    if (!start) start = t; const W = window.__dbg || (window.__dbg = {});
    if (last && !document.hidden) { const g = Math.round(t - last); if (g > (W.maxFrameGapMs || 0)) { W.maxFrameGapMs = g; W.maxFrameGapAtMs = Math.round(last); } }
    last = document.hidden ? 0 : t; if (t - start < ms) requestAnimationFrame(f); else W.frameSampleDone = true;
  };
  requestAnimationFrame(f);
}
// M4: each completed swipe gesture: a real category navigation, or an ignore + why
export function swipe(fire, reason) {
  const dbg = window.__dbg;
  if (fire) { dbg.swipeNavs++; }
  else { dbg.swipeIgnored++; dbg.swipeReasons[reason] = (dbg.swipeReasons[reason] || 0) + 1; }
  // eslint-disable-next-line no-console
  console.log(`[debug] swipe ${fire ? 'NAV ' + fire : 'ignored (' + reason + ')'} — navs ${dbg.swipeNavs} / ignored ${dbg.swipeIgnored}`);
}
// R157, moved from App.jsx: the last 20 events on the More button and its menu
export function moreTrace(entry) { const a = window.__dbg.moreTrace = window.__dbg.moreTrace || []; a.push(entry); while (a.length > 20) a.shift(); }
