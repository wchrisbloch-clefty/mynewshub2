// C4 — the Energy rail "Prices" module (lazy chunk). Reads the shared quote snapshot; renders nothing
// until at least one tile has data. Tokens only (energy-prices.css).
import { useEffect, useState, useRef } from 'react';
import { registerSpeakable } from '../listen/registry.js'; // R47
import { ListenButton } from '../listen/ListenStub.jsx';
import './energy-prices.css';
import { getMarketQuotes, subscribeMarketQuotes } from '../market/quote-cache.js';
import { priceTiles } from './index.js';

export function EnergyPrices() {
  const [q, setQ] = useState(() => getMarketQuotes());
  useEffect(() => subscribeMarketQuotes(setQ), []);
  const tiles = priceTiles(q);
  // R44: publish exactly what renders (or why nothing does) for the booth's energyPrices report field
  useEffect(() => { if (typeof window === 'undefined' || !window.__dbg) return; window.__dbg.energyPrices = { rendered: tiles.length > 0, hiddenReason: tiles.length ? null : 'no-quote-data', tiles: tiles.map(t => ({ label: t.label, price: t.price, change: t.pct, stale: null })) }; });
  // R47: price read-out — numbers spoken with units ("seventy-one point four dollars per barrel").
  const tilesRef = useRef(tiles); tilesRef.current = tiles;
  useEffect(() => registerSpeakable('module:energy-prices', 'Energy prices', 'module', () => ({ title: 'Energy prices', max: 4,
    items: (tilesRef.current || []).map(t => ({ id: t.sym, kind: 'price', text: `${t.label} ${/MMBtu/i.test(t.unit) ? `$${t.price.toFixed(2)}/MMBtu` : `$${t.price.toFixed(2)} per ${/bbl/i.test(t.unit) ? 'barrel' : String(t.unit).replace('$/', '')}`}${t.pct != null ? `, ${t.pct >= 0 ? '+' : '-'}${Math.abs(t.pct).toFixed(1)}%` : ''}.` })) })), []);
  if (!tiles.length) return null;
  return (
    <section className="ep-mod rail-mod" aria-label="Energy prices" data-rail-mod="prices">
      <div className="ep-head"><h2 className="ep-label">Prices</h2><ListenButton target="module:energy-prices"/></div>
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
