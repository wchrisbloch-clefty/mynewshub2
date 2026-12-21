// W2 (AV) — Sports Trending entity list (LAZY-safe, tiny). A ranked list of the people/teams/events
// actually driving the day, each with a thin proportional bar — not a keyword pill cloud. No ☆, no
// dashed borders. Reuses the sleek tv2 row rhythm. Clicking a row searches that entity.
import { useEffect } from 'react';
import { rankTrendingEntities } from './entities.js';
import './TrendingEntities.css';

export function TrendingEntities({ items = [], label = 'Trending', onOpen, max = 5 }) {
  const rows = rankTrendingEntities(items, { max });
  // R38 (d): trendingRendered on EVERY page — Sports' entity list publishes exactly what it renders
  useEffect(() => { if (typeof window === 'undefined' || !window.__dbg) return; try { ((window.__dbg = window.__dbg || {}).__pageOf = window.__dbg.__pageOf || {}).trendingRendered = 'sports'; window.__dbg.trendingRendered = { laneCat: 'sports', variant: 'entities', rows: rows.length < 2 ? [] : rows.map(r => ({ term: r.term, why: r.reason || null })) }; } catch { /* */ } });
  if (rows.length < 2) return null; // not worth a module for <2
  return (
    <div className="trend-ent" data-no-swipe>
      <div className="trend-ent-head"><span className="section-label">{label}</span></div>
      <div className="trend-ent-rows">
        {rows.map((r, i) => (
          <button key={r.key} className="trend-ent-row" onClick={() => onOpen && onOpen(r.key)} title={r.term}>
            <span className="trend-ent-rank" aria-hidden="true">{i + 1}</span>
            <span className="trend-ent-main"><span className="trend-ent-term">{r.term}</span><span className="trend-ent-why">{r.reason}</span></span>
            {/* AV.2 B8: near-identical bars carried no information and a count is noise (no count text) — the ranked order is the signal. */}
          </button>
        ))}
      </div>
    </div>
  );
}
