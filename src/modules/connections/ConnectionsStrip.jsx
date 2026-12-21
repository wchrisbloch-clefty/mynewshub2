// ─── CONNECTIONS STRIP (G6) ───────────────────────────────────────────────────
// Compact sidebar module: up to 3 cross-category bridges, divided-row style (no
// images, no new card type). Each row: bridge label + shared entities + lead
// headline + outlet count. Empty = render nothing. ?debug=1 shows why each matched.
import './ConnectionsStrip.css';

export function ConnectionsStrip({ connections = [], onRead, formatDate, debug = false }) {
  if (!connections || !connections.length) return null;
  return (
    <div className="sidebar-section conn-section">
      <div className="sidebar-sec-head">
        <span className="sidebar-sec-label">Connections</span>
      </div>
      <div className="conn-list">
        {connections.slice(0, 3).map((c, i) => (
          <button key={c.key || i} className="conn-row" onClick={() => onRead?.(c.lead)}>
            <span className="conn-title">{c.lead.title}</span>
            {/* AV.2 A4b: one meta line (bridge · shared · outlets) so a rail row stays ≤64px */}
            <span className="conn-meta meta-split"><span className="meta-lead"><span className="conn-bridge">{c.bridge}</span> · {c.shared.join(', ')}</span><span className="meta-count"> · {c.outlets} outlets</span></span>
            {debug && (
              <span className="conn-debug">
                why: {c.shared.join(' + ')} · {c.members.length} stories · {c.categories.join(' / ')}
              </span>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}
