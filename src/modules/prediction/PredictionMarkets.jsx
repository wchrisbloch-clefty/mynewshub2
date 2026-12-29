import { useState, useEffect } from 'react';
import { ChevronDown } from 'lucide-react';
import { TREND_STOP } from '../clustering';
import { useSlicedMemo } from '../perf/useSliced.js';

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

export function PredictionMarkets({ keywords, ld, sv }) {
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

// R147: the side column's copy finds its own words (the reader's keywords and what the page's headlines repeat). App did this
// on every page, before anything was drawn, for a box that is closed until it is tapped.
const NONE = [];
function* trendingTopicsGen(arts, limit = 10) { // R76: sliced at startup (it ran inside every App render that brought stories)
  const counts = {}; let n = 0;
  for (const a of Object.values(arts).flat()) {
    if (++n % 50 === 0) yield;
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
  }
  yield;
  return Object.entries(counts)
    .filter(([, v]) => v >= 1.5)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([k]) => k);
}
export function RailPredictions({ catArts, catKws, cat, ld, sv }) {
  const topicItems = useSlicedMemo(function* () { // R76: 80 ms in one piece on an iPad; an update now arrives in slices
    const autoTopics = yield* trendingTopicsGen(catArts, 14);
    // Case-insensitive dedup so "Houston" (keyword) and "houston" (auto-topic)
    // collapse to one tag; user-keyword casing wins (listed first).
    const seen = new Set();
    const allLabels = [];
    for (const t of [...catKws, ...autoTopics]) {
      const key = String(t).toLowerCase();
      if (!seen.has(key)) { seen.add(key); allLabels.push(t); }
    }
    const low = [], rows = []; for (const a of catArts) { low.push((a.title+' '+(a.desc||'')).toLowerCase()); if (!(low.length % 50)) yield; }
    for (const t of allLabels) { yield; rows.push({
      label: t,
      count: low.filter(x => x.includes(t.toLowerCase())).length,
      isSaved: catKws.includes(t),
    }); }
    return rows.filter(t => t.count > 0).sort((a,b) => b.count - a.count).slice(0, 16);
  }, [catArts, catKws], { label: `rail-topics:${cat}`, resetKey: cat, now: v => !v || !v.length, pending: NONE });
  return <PredictionMarkets keywords={topicItems.map(t => t.label)} ld={ld} sv={sv}/>;
}
