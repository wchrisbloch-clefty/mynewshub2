// AO5 — SmartBrief "From your inbox" card (lazy). Shows the latest newsletter headlines (link out),
// ≤8, grouped by publisher with a received time. NEVER fabricates: when the read path returns
// nothing it shows a truthful empty state (only to the owner/CB — hidden for other viewers), with a
// link to the setup doc. `fetchNewsletters` returns [{publisher,subject,received_at,items:[…]}].
import { useEffect, useState } from 'react';
import './smartbrief.css';

const relTime = (iso) => {
  if (!iso) return '';
  const ms = Date.now() - new Date(iso).getTime();
  if (!isFinite(ms) || ms < 0) return '';
  const m = Math.round(ms / 60000);
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60); if (h < 24) return `${h}h ago`;
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

export function SmartBriefCard({ fetchNewsletters, isOwner = false, max = 8, compact = false, setupHref = 'docs/smartbrief-inbound.md' }) {
  const [state, setState] = useState({ loading: true, data: [] });
  useEffect(() => {
    let live = true;
    Promise.resolve(fetchNewsletters ? fetchNewsletters() : []).then((d) => { if (live) setState({ loading: false, data: Array.isArray(d) ? d : [] }); })
      .catch(() => { if (live) setState({ loading: false, data: [] }); });
    return () => { live = false; };
  }, [fetchNewsletters]);

  if (state.loading) return null; // no skeleton flash for a slow, optional surface
  const data = state.data;

  if (!data.length) {
    // Empty: show ONLY to the owner (CB) — other viewers see nothing (no fake data).
    if (!isOwner) return null;
    return (
      <section className="sb-card sb-empty" aria-label="From your inbox">
        <div className="sb-head"><span className="eyebrow sb-label">From your inbox</span></div>
        <p className="sb-empty-msg">No newsletter received yet. Inbound email isn’t set up.
          {' '}<a className="sb-setup" href={setupHref}>Set it up →</a></p>
      </section>
    );
  }

  // Flatten to ≤max items, keeping publisher context on each.
  const rows = [];
  for (const nl of data) {
    for (const it of (nl.items || [])) {
      rows.push({ ...it, publisher: nl.publisher, received_at: nl.received_at });
      if (rows.length >= max) break;
    }
    if (rows.length >= max) break;
  }
  const top = data[0];
  return (
    <section className={`sb-card${compact ? ' sb-compact' : ''}`} aria-label="From your inbox">
      <div className="sb-head">
        <span className="eyebrow sb-label">From your inbox</span>
        <span className="sb-src">{top.publisher}</span>
        <span className="sb-time tnum">{relTime(top.received_at)}</span>
      </div>
      <ul className="sb-list">
        {rows.map((r, i) => (
          <li key={i} className="sb-item">
            <a className="sb-link" href={r.url} target="_blank" rel="noopener noreferrer">
              <span className="sb-title">{r.headline}</span>
              {r.section && <span className="sb-section">{r.section}</span>}
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
