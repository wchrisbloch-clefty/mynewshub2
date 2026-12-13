// AJ3 → AV.2 A3: the "For Me" rail module (renamed from "For You"; LAZY). Rows come precomputed from
// selectForMe (forMe.js) so their keys are registered with the composer and never repeat in Latest.
// <=5 text rows, each with a muted "because you follow X" line. Empty → renders nothing.
import './ForYouLane.css';

export function ForYouLane({ rows = [], onRead, formatDate }) {
  if (!rows.length) return null;
  return (
    <section className="foryou rail-mod" data-rail-mod="forMe" data-no-swipe aria-label="For Me">
      <div className="foryou-head"><h2 className="foryou-label">For Me</h2></div>
      <div className="foryou-list">
        {rows.slice(0, 5).map(({ item: a, because }, i) => (
          <button key={a.link || i} className="foryou-row" data-card-tier="compact" onClick={() => onRead && onRead(a)}>
            <div className="foryou-title">{a.title}</div>
            <div className="foryou-meta">
              <span className="foryou-src">{a.source}{a.pubDate && formatDate ? ' · ' + formatDate(a.pubDate) : ''}</span>
            </div>
            <div className="foryou-because">because you follow {because}</div>
          </button>
        ))}
      </div>
    </section>
  );
}
