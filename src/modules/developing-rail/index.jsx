// AI4.2 — DEVELOPING RAIL (CNN "Developing" / CNBC "Latest news"): a compact 3–5 row list of the
// NEWEST core-outlet items in the last 90 min, with minute timestamps. TEXT-ONLY (GLOBAL RULE A:
// no images/logos). Only Breaking rows get the red tint. One tap opens the item. Lazy — not first
// paint. It is a recency view of the SAME items the page already loaded (no extra fetch, no rank).
import './developing-rail.css';
import { developingItems } from './select.js';
export { developingItems };

export function DevelopingRail({ items, onRead, isCore, keyOf, max = 5, now, exclude }) {
  const rows = developingItems(items, { isCore, keyOf, max, now: now || Date.now(), exclude });
  if (rows.length < 3) return null; // only worth showing with a few fresh items
  return (
    <section className="dev-rail" aria-label="Developing">
      <div className="dev-rail-head"><span className="eyebrow dev-rail-label">Developing</span></div>
      <ul className="dev-rail-list">
        {rows.map((r, i) => (
          <li key={i} className={`dev-rail-row${r.breaking ? ' dev-rail-breaking' : ''}`}>
            <button className="dev-rail-link" onClick={() => onRead && onRead(r._item)} title={`Developing — ${r.why}`}>
              {r.breaking && <span className="dev-rail-brk">Breaking</span>}
              <span className="dev-rail-title">{r.title}</span>
              {/* AP7: show the independent source count (corroboration), then the age. */}
              {r.outlets > 1 && <span className="dev-rail-src">{r.outlets} sources</span>}
              <span className="dev-rail-time tnum">{r.ageMin < 1 ? 'now' : `${r.ageMin}m`}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
