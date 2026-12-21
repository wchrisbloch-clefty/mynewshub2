// C4 — the Energy rail "Prices" module (lazy chunk). Reads the shared quote snapshot; renders nothing
// until at least one tile has data. Tokens only (energy-prices.css).
import { useEffect, useState } from 'react';
import './energy-prices.css';
import { getMarketQuotes, subscribeMarketQuotes } from '../market/quote-cache.js';
import { priceTiles } from './index.js';

export function EnergyPrices() {
  const [q, setQ] = useState(() => getMarketQuotes());
  useEffect(() => subscribeMarketQuotes(setQ), []);
  const tiles = priceTiles(q);
  if (!tiles.length) return null;
  return (
    <section className="ep-mod rail-mod" aria-label="Energy prices" data-rail-mod="prices">
      <h2 className="ep-label">Prices</h2>
      <div className="ep-tiles">
        {tiles.map(t => (
          <div key={t.sym} className="ep-tile" data-sym={t.sym}>
            <span className="ep-name">{t.label}</span>
            <span className="ep-price tnum">${t.price.toFixed(2)}<span className="ep-unit"> {t.unit.replace('$/', '/')}</span></span>
            {t.pct != null && <span className="ep-pct tnum">{t.pct >= 0 ? '+' : '−'}{Math.abs(t.pct).toFixed(1)}%</span>}
          </div>
        ))}
      </div>
    </section>
  );
}
