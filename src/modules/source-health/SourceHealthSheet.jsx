// AQ2 — the "N sources unavailable" pill opens THIS sheet (lazy) instead of a full-width warning row.
// Lists each failing/stale source with its reason and a Retry. Never fabricates; reads the live
// feedHealth the page already computed.
import './SourceHealthSheet.css';

const REASON_LABEL = {
  timeout: 'timed out', network: 'network error', blocked: 'blocked (unsafe redirect)',
  'too-large': 'response too large', parse: 'could not parse', empty: 'returned 0 items',
  skipped: 'paused after repeated failures', exception: 'server error', stale: 'showing cached',
};
const label = (reason) => {
  if (!reason) return 'returned 0 items';
  if (/^stale/.test(reason)) return reason.replace(/^stale\((\d+)m\)/, 'cached $1m ago');
  if (/^http-/.test(reason)) return reason.toUpperCase().replace('HTTP-', 'HTTP ');
  return REASON_LABEL[reason] || reason;
};

export function SourceHealthSheet({ sources = [], onClose, onRetryAll, onRetrySource }) {
  const down = sources.filter((s) => s.status === 'down');
  const stale = sources.filter((s) => s.status === 'stale');
  return (
    <div className="shs-overlay" onClick={onClose} role="presentation">
      <div className="shs" role="dialog" aria-label="Source health" onClick={(e) => e.stopPropagation()}>
        <div className="shs-head">
          <span className="shs-title">Sources — {down.length} unavailable{stale.length ? `, ${stale.length} cached` : ''}</span>
          <button className="shs-close" aria-label="Close" onClick={onClose}>✕</button>
        </div>
        <ul className="shs-list">
          {[...down, ...stale].map((s, i) => (
            <li key={i} className={`shs-row shs-${s.status}`}>
              <span className="shs-name">{s.name}</span>
              <span className="shs-reason">{label(s.reason)}</span>
              <button className="shs-retry" onClick={() => onRetrySource && onRetrySource(s)}>Retry</button>
            </li>
          ))}
          {down.length === 0 && stale.length === 0 && <li className="shs-row shs-ok"><span className="shs-name">All sources loaded.</span></li>}
        </ul>
        {(down.length + stale.length) > 0 && <button className="shs-retry-all" onClick={onRetryAll}>Retry all</button>}
      </div>
    </div>
  );
}
