// AI4.1 — COVERAGE STACK (Google News "Top stories" / CNBC hero + sub-links). The top card of a
// page shows the lead headline, then 2–3 stacked sub-lines from OTHER outlets in the SAME cluster
// (publisher · minute time + trust tier), an "N outlets" chip and a "Full coverage" tap. TEXT-ONLY
// (GLOBAL RULE A: no images/logos) so it is safe on phone; phone shows 2 sub-lines, iPad/desktop 3.
// Alt-perspective sources are NOT shown here (coverage is real-outlet breadth only; rules unchanged).
import './coverage-stack.css';
import { otherOutlets } from './select.js';
export { otherOutlets };

export function CoverageStack({ item, breadth, relTime, onFull, isAlt, tierLabel }) {
  const { others, distinct } = otherOutlets(item, { isAlt, breadth });
  if (!others.length) return null;
  return (
    <div className="cov-stack" data-no-swipe>
      {others.slice(0, 3).map((o, i) => (
        <span key={i} className={`cov-stack-row cov-stack-row-${i}`}>
          <span className="cov-stack-src">{o.source}</span>
          {o.tier && o.tier !== 'reported' && <span className={`cov-stack-tier tier-${o.tier}`}>{tierLabel ? tierLabel(o.tier) : o.tier}</span>}
          <span className="cov-stack-dot" aria-hidden="true">·</span>
          <span className="cov-stack-time tnum">{relTime ? relTime(o.pubDate) : ''}</span>
        </span>
      ))}
      {onFull && (
        <button className="cov-stack-full" onClick={onFull}>
          {distinct} outlets · Full coverage →
        </button>
      )}
    </div>
  );
}
