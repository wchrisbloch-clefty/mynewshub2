// AG3 → AV.2 A3: "Also moving" rail module — up to 5 behind-the-scenes stories, plain rows (no
// bordered chip). The "inferred" label is a tooltip on the heading; the why ("3 outlets", "Your
// keyword: X") is muted meta text. Lazy. Rows come from selectAlsoMoving in FeedPage so their keys
// are registered with the composer. Empty → renders nothing (no empty box).
export { selectAlsoMoving } from './select.js';
import './AlsoMoving.css';

export function AlsoMoving({ rows = [], onRead, formatDate }) {
  if (!rows.length) return null;
  return (
    <section className="almv rail-mod" data-rail-mod="alsoMoving" aria-label="Also moving">
      <div className="almv-head"><h2 className="almv-label" title="Inferred — picked by coverage and your follows; never affects ranking">Also moving</h2></div>
      {rows.slice(0, 5).map(({ item, why }, i) => (
        <button key={item.link || i} className="almv-row" data-card-tier="compact" onClick={() => onRead(item)}>
          <span className="almv-title">{item.title}</span>
          <span className="almv-foot"><span className="almv-src">{item.source}{formatDate ? ' · ' + formatDate(item.pubDate) : ''}</span>{why && <span className="almv-why"> · {why}</span>}</span>
        </button>
      ))}
    </section>
  );
}
