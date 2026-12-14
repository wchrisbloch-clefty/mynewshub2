// W2 (AV) — Sports Trending entity list (LAZY-safe, tiny). A ranked list of the people/teams/events
// actually driving the day, each with a thin proportional bar — not a keyword pill cloud. No ☆, no
// dashed borders. Reuses the sleek tv2 row rhythm. Clicking a row searches that entity.
import { rankTrendingEntities } from './entities.js';
import './TrendingEntities.css';

export function TrendingEntities({ items = [], label = 'Trending', onOpen, max = 5 }) {
  const rows = rankTrendingEntities(items, { max });
  if (rows.length < 2) return null; // not worth a module for <2
  return (
    <div className="trend-ent" data-no-swipe>
      <div className="trend-ent-head"><span className="section-label">{label}</span></div>
      <div className="trend-ent-rows">
        {rows.map((r, i) => (
          <button key={r.key} className="trend-ent-row" onClick={() => onOpen && onOpen(r.key)} title={r.term}>
            <span className="trend-ent-rank" aria-hidden="true">{i + 1}</span>
            <span className="trend-ent-term">{r.term}</span>
            {/* AV.2 A6: the REAL mention count (a thin bar of 2-vs-3 stories carried no information) */}
            <span className="trend-ent-count">{r.count} stories</span>
          </button>
        ))}
      </div>
    </div>
  );
}
