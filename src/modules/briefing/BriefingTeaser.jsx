// R143 — moved out of App.jsx as it was.
// BRIEFING TEASER — v24a — compact preview of the morning briefing for use
// on the General homepage. Shares the same 3-tier methodology as the full
// MorningBriefingInline (Tier 1 priority sources + Tier 2 deduped per-cat),
// but renders only:
//   • The synthesized paragraph (if available)
//   • Up to 3 bullets (vs 5-7 in full)
//   • "View full briefing →" CTA that opens the dedicated BriefingPage
// Generates its own copy independently from the full briefing — they auto-
// share state via the same fetchAISummary cache when the prompt matches.
// Time-aware: regenerates if >90min stale, like the full version.
import { useEffect, useState } from 'react';

export default function BriefingTeaser({onOpenFull, ld}) {
  const [body, setBody]       = useState('');
  const [bullets, setBullets] = useState([]);
  const [ts, setTs]           = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState('');

  // F4: the Home teaser NEVER generates — it reflects the SAME cached briefing the
  // Briefing page produces on its button press (no auto-generation, no double-spend).
  // It re-reads on focus so a briefing generated in the Briefing tab shows up here.
  useEffect(() => {
    const load = () => { try { const c = ld('briefingCache', null); if (c && c.date === new Date().toDateString()) { setBody(c.body || ''); setBullets(c.bullets || []); setTs(c.ts || null); } else { setBody(''); setBullets([]); setTs(null); } } catch {} };
    load();
    window.addEventListener('focus', load);
    return () => window.removeEventListener('focus', load);
  }, []);

    // L3: "Today's Briefing (only when one exists)" — the sidebar module renders ONLY
    // when there's a cached briefing (or one is actively loading). When none exists it
    // renders nothing, instead of a standing "No briefing yet" placeholder row.
    const hasContent = bullets.length > 0 || !!body;
    if (!hasContent && !loading && !error) return null;
    return (
      <div className="sidebar-section">
        <div className="sidebar-sec-head">
          <button className="sidebar-sec-collapse" style={{cursor:'default',userSelect:'none'}}>
            <span className="sidebar-sec-label">Today's Briefing</span>
          </button>
          <button className="sidebar-sec-action" onClick={onOpenFull}>View all →</button>
        </div>
        {loading && !body && <div style={{fontSize:'var(--fs-label)',color:'var(--text3)',fontStyle:'italic',padding:'4px 0'}}>Synthesizing headlines…</div>}
        {error && <div style={{fontSize:'var(--fs-label)',color:'var(--text3)',padding:'4px 0'}}>{error}</div>}
        {bullets.length > 0
          ? bullets.slice(0, 5).map((b, i) => (
              <div key={i} className="briefing-sb-row" onClick={onOpenFull}>
                <span className="briefing-sb-num">{i + 1}</span>
                <span className="briefing-sb-text" dangerouslySetInnerHTML={{__html: b.replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>').replace(/^[A-Za-z &]+:\s*/,'<em class="briefing-sb-cat">$&</em>')}}/>
              </div>
            ))
          : body && (
              <p className="briefing-sb-body" onClick={onOpenFull}
                dangerouslySetInnerHTML={{__html: body.replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>').slice(0,220)+'…'}}/>
            )
        }
      </div>
    );
}
