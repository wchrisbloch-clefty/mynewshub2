import { useState, useEffect } from 'react';
import { ChevronDown } from 'lucide-react';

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
