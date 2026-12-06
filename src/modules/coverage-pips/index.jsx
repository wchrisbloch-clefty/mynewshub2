// AI5.4: signature element — "coverage pips" + a freshness dot. Pips = how many DISTINCT real outlets
// carry the story (filled, capped at 5); alt-only coverage never fills a pip. The freshness dot is a
// STILL dot (no animation, no polling) whose colour fades from --signal to --signal-dim over 90 min
// based on the item's age at render time. Tokens only; never red (red is Breaking).
import './coverage-pips.css';

// 0..1 freshness given age in minutes (fresh=1 at 0 min → 0 at >=90 min).
const freshFrac = (ageMin) => { if (ageMin == null || !isFinite(ageMin)) return 0; return Math.max(0, Math.min(1, 1 - ageMin / 90)); };

export function CoveragePips({ outlets = 0, ageMin = null, max = 5 }) {
  const n = Math.max(0, Math.min(max, Math.round(outlets)));
  if (n <= 0 && ageMin == null) return null;
  const f = freshFrac(ageMin);
  // Discrete freshness buckets (no inline style): f3 fresh → f0 stale, mixed from --signal/--signal-dim
  // in CSS. A 4-step fade reads as "fading" without an inline color.
  const fc = f > 0.66 ? 'f3' : f > 0.33 ? 'f2' : f > 0 ? 'f1' : 'f0';
  return (
    <span className="cov-pips" aria-label={n ? `${outlets} outlets` : undefined} title={n ? `${outlets} outlets` : undefined}>
      {ageMin != null && <span className={`cov-fresh ${fc}`} aria-hidden="true"/>}
      {n > 0 && (
        <span className="cov-dots" aria-hidden="true">
          {Array.from({ length: max }, (_, i) => <span key={i} className={`cov-dot ${i < n ? 'on' : ''}`}/>)}
        </span>
      )}
    </span>
  );
}
