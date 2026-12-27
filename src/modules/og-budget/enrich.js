// Pictures for stories whose feed had none (AQ4, S2, T5, V3.3, W7, X6). Moved out of App.jsx in R133: it only runs after the
// page is drawn, so it is loaded then. Nothing in it changed.
import { ogBudgetTake, ogBudgetState, ogNoteCached } from './index.js';
import { publishImages } from '../perf/imageBatch.js';
import { busy } from '../perf/sliced.js';
const SK = 'v26_';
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
function ogKnownBad(link) { return !link || !/^https:\/\//i.test(link) || OG_BAD_HOST.test(_ogHost(link)) || _ogFail.has(link); }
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
async function waitEnrichUnpaused() { try { while (typeof window !== 'undefined' && (window.__menuYieldUntil > Date.now() || window.__pauseEnrich > Date.now() || busy())) await new Promise(r => setTimeout(r, 100)); } catch {} }
async function enrichImage(link, fetchWithTimeout) {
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

export function enrich({ cat, imgless, setArts, usable, active, fetchWithTimeout, dlog }) {
  const eligible = imgless.filter(a => !ogKnownBad(a.link));
  const cachedRows = eligible.filter(a => ogCached(a.link));
  const uncachedRows = eligible.filter(a => !ogCached(a.link)).sort((x, y) => new Date(y.pubDate || 0) - new Date(x.pubDate || 0)); // B7: freshest (top of the view) first
  const budgeted = ogBudgetTake(uncachedRows.length, cat); // V3.3: per-category ≤8; W7: uncached only
  dlog('set', 'ogBudget', ogBudgetState());
  const toEnrich = [...cachedRows, ...uncachedRows.slice(0, budgeted)];
  dlog('images', cat, toEnrich, imgless);
  const enrichPaused = typeof window !== 'undefined' && window.__pauseEnrich > Date.now(); // S3.3
  if (toEnrich.length && !enrichPaused) {
    // S2: a small lowest-priority concurrency pool (max 4) so enrichment never delays first paint
    // or the More menu; each result carries a reason for the histogram.
    const POOL = 4; let idx = 0; const out = [];
    const _qStart = (typeof performance !== 'undefined' ? performance.now() : Date.now()); // V4: enrich-queue timing
    const worker = async () => { while (idx < toEnrich.length) { await waitEnrichUnpaused(); const a = toEnrich[idx++]; const r = await enrichImage(a.link, fetchWithTimeout); out.push({ link: a.link, ...r }); } }; // R39: yield to an opening menu
    Promise.all(Array.from({ length: Math.min(POOL, toEnrich.length) }, worker)).then(waitEnrichUnpaused).then(() => {
      const map = {}; let got = 0; const hist = {};
      for (const r of out) { hist[r.reason] = (hist[r.reason] || 0) + 1; if (r.img) { map[r.link] = r.img; got++; } }
      if (got) publishImages(cat, map, { setArts, usable, urgent: active() }); // R76: all categories' pictures in one update
      dlog('enriched', { cat, got, out, hist, queueMs: Math.round(performance.now() - _qStart) });
    }).catch(() => {});
  }
}
