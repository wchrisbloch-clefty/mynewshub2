// C4 — Energy "Prices" tiles (Energy rail only). NO new fetch and no new api/ file: the header ticker
// already fetches these symbols through /api/quote and publishes them to the shared quote snapshot
// (market/quote-cache.js) — this module only reads it. Symbols are the ones the ticker ALREADY uses:
//   CL=F  (TICKERS, "Crude Oil")    → WTI crude
//   NG=F  (INDICES, "Natural Gas")  → Henry Hub natural gas
// Brent (BZ=F) is NOT used by the ticker and could not be verified from the sandbox → NEEDS-CB, not shown.
// ERCOT: no verified data source exists in the app → NEEDS-CB, not shown. A tile with no data is hidden.
export const PRICE_TILES = [
  { sym: 'CL=F', label: 'WTI crude', unit: '$/bbl' },
  { sym: 'NG=F', label: 'Henry Hub gas', unit: '$/MMBtu' },
];
export const NEEDS_CB = [{ label: 'Brent', why: 'not a ticker symbol; unverified' }, { label: 'ERCOT', why: 'no verified data source' }];
export function priceTiles(quotes = {}) {
  return PRICE_TILES.map(t => { const q = quotes && quotes[t.sym]; return q && Number.isFinite(q.price) && q.price > 0 ? { ...t, price: q.price, pct: Number.isFinite(q.pct) ? q.pct : null } : null; }).filter(Boolean);
}
