// U4c3 — a TINY shared snapshot of the market quotes the ticker ALREADY fetched (TICKERS + INDICES
// via one /api/quote call on load). No new fetch, no new api file: the header ticker writes the
// snapshot here, and the importance context + the market-move banner read it. This bridges the
// quotes (which live in the outer header component) into FeedPage without re-plumbing props.
let snapshot = {};
const subs = new Set();

export function setMarketQuotes(q) {
  snapshot = q || {};
  for (const fn of subs) { try { fn(snapshot); } catch { /* subscriber threw — ignore */ } }
}
export function getMarketQuotes() { return snapshot; }
export function subscribeMarketQuotes(fn) { subs.add(fn); return () => subs.delete(fn); }

// The macro symbols a move on which actually moves markets / the news agenda.
const WATCH = [
  { sym: '^GSPC', label: 'S&P 500' },
  { sym: '^DJI',  label: 'Dow' },
  { sym: '^IXIC', label: 'Nasdaq' },
  { sym: 'CL=F',  label: 'Oil' },
  { sym: 'NG=F',  label: 'Nat gas' },
];

// PURE (unit-tested): is the market "moving" enough to (a) turn on the importance market boost and
// (b) show the banner? An index move ≥1% or a commodity move ≥3% counts. Returns the movers, biggest
// magnitude first, so the banner can name them.
export function marketMove(q = snapshot, { indexPct = 1, commodityPct = 3 } = {}) {
  const moves = [];
  for (const w of WATCH) {
    const d = q && q[w.sym];
    if (!d || !Number.isFinite(d.pct)) continue;
    const thr = /=F$/.test(w.sym) ? commodityPct : indexPct;
    if (Math.abs(d.pct) >= thr) moves.push({ sym: w.sym, label: w.label, pct: d.pct });
  }
  moves.sort((a, b) => Math.abs(b.pct) - Math.abs(a.pct));
  return { moving: moves.length > 0, moves };
}
