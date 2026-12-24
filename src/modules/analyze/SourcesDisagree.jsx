// Moved out of App.jsx in R76 (lazy): it shows only after /api/contradictions finds a real conflict.
import { useState, useEffect } from 'react';
import { TIER_LABEL } from '../provenance';
import { checkConflicts } from '../briefing/check.js'; // R107

async function fetchContradictions(topic, items) {
  try {
    const r = await fetch('/api/contradictions', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ topic, items }),
      signal: AbortSignal.timeout(20000),
    });
    if (!r.ok) return { consensus: '', conflicts: [] };
    return await r.json();
  } catch { return { consensus: '', conflicts: [] }; }
}

export function SourcesDisagree({ topic, items }) {
  const [data, setData] = useState(null);
  const [expanded, setExpanded] = useState(false);
  useEffect(() => {
    let alive = true;
    if (!topic || !items || items.length < 3) { setData(null); return () => { alive = false; }; }
    const payload = items.slice(0, 10).map(a => ({
      title: a.title, summary: (a.desc || '').slice(0, 220),
      source: a.source || '', tier: a._tier || a.tier || 'reported',
    }));
    fetchContradictions(topic, payload).then(r => { if (alive) setData(checkConflicts(r, payload)); });
    return () => { alive = false; };
  }, [topic, items]);
  if (!data || !Array.isArray(data.conflicts) || data.conflicts.length === 0) return null;
  // Denser cluster: show the consensus + the top conflict; collapse the rest under
  // a single expand (Google-News tightness).
  const shown = expanded ? data.conflicts : data.conflicts.slice(0, 1);
  return (
    <div className="disagree-panel">
      <div className="disagree-head"><span className="disagree-dot"/> Sources disagree</div>
      {data.consensus && <div className="disagree-consensus"><strong>Most agree:</strong> {data.consensus}</div>}
      {shown.map((c, i) => (
        <div key={i} className="disagree-conflict">
          <div className="disagree-issue">{c.issue}</div>
          {c.positions.map((p, j) => (
            <div key={j} className={`disagree-pos tier-${p.tier}`}>
              <span className="disagree-tier">{TIER_LABEL[p.tier] || p.tier}</span>
              <span className="disagree-claim">{p.claim}</span>
              {p.sources && p.sources.length > 0 && <span className="disagree-src">— {p.sources.join(', ')}</span>}
            </div>
          ))}
        </div>
      ))}
      {data.conflicts.length > 1 && (
        <button className="cluster-more" onClick={() => setExpanded(e => !e)}>
          {expanded ? 'Show less ▴' : `See ${data.conflicts.length - 1} more ▾`}
        </button>
      )}
    </div>
  );
}
