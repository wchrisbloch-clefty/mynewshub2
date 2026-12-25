// ─── X PULSE — client component ───────────────────────────────────────────────
// Inline "street-level" X (Twitter) sentiment for a topic string, as an EXPLICIT,
// USER-TRIGGERED layer: nothing is fetched until the reader taps the collapsed
// trigger (cost control — it never auto-fires per feed item). Once tapped it fetches
// (50s cap) and shows the takes, or one plain line that says what went wrong —
// it never blocks whatever it's embedded in.
//
// Governance: everything here is tier INFERRED, labeled "alternative perspective",
// never mixed unlabeled with verified/reported sources, never used to raise a story's
// confidence — only to show contrast.
//
// Props:
//   topic     (string)  required — the headline of the story to read the room on (R112), or a plain subject
//   story     (object?)  the article itself: its outlet count goes along (R120)
//   variant   (string?) 'reader' tightens spacing for use inside a modal
//   endpoint  (string?) serverless route; defaults to the unified '/api/signals?kind=xpulse'
//
// Server half: api/signals.js (kind=xpulse) — the street-signal endpoints were merged
// into one Vercel function to stay under the Hobby plan's 12-function cap. Needs only
// XAI_API_KEY in the env. Styling: co-located XPulse.css.

import { useState, useEffect, useRef } from 'react';
import { xHidden, xTap, xResult, X_CAP_MSG } from '../links/xstate.js'; // R106: one device count, one "hidden" state
import { registeredCount } from '../importance/index.js'; // R120: the outlet number the page shows for this story
import { wordsFor } from '../editor/labels.js'; // R125
import './XPulse.css';

export function XPulse({ topic, story, variant, endpoint = '/api/signals?kind=xpulse' }) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState(null);
  const [done, setDone] = useState(false);
  const [err, setErr] = useState('');
  const now = useRef(topic); if (!open) now.current = topic; const about = now.current; // R112: an open answer keeps its own story when the page's lead changes

  // The component is reused across feed positions and the reader — reset when the
  // topic changes so a new story starts collapsed (and never inherits stale takes).
  useEffect(() => { setLoading(false); setData(null); setDone(false); setErr(''); }, [about]);
  useEffect(() => { if (variant === 'reader') setOpen(false); }, [topic]); // eslint-disable-line react-hooks/exhaustive-deps -- another article in the reader is another story

  if (!topic || (xHidden() && !open)) return null; // the model in use cannot read X: no dead button (the debug report says why)

  async function load(e) {
    e && e.stopPropagation();
    if (done) { setOpen(o => !o); return; }   // already fetched — just toggle
    setOpen(true); setErr('');
    if (!xTap()) { setErr(X_CAP_MSG); return; }
    setLoading(true); let ok = false;
    const ctrl = new AbortController();
    const to = setTimeout(() => ctrl.abort(), 50000);
    try {
      const sep = endpoint.includes('?') ? '&' : '?'; // endpoint may already carry ?kind=xpulse
      const n = story ? registeredCount(story) || story.clusterSize || story._clusterSize || 0 : 0;
      const r = await fetch(`${endpoint}${sep}about=story&outlets=${n}&topic=${encodeURIComponent(about)}${wordsFor(about) ? `&find=${encodeURIComponent(wordsFor(about))}` : ''}`, { signal: ctrl.signal });
      const d = r.ok ? await r.json() : { error: `The server answered with an error (${r.status})` };
      xResult(d); if (window.__dbg) window.__dbg.xPulse = { story: about, outlets: n, searched: d.searched || null, found: d.found ?? null, shown: (d.takes || []).length, reason: d.reason || null, refused: d.refused || [] };
      if (Array.isArray(d.takes) && d.takes.length) { setData(d); ok = true; } else setErr(`${d.error || 'No matching posts were found'}.`);
    } catch (e) { setErr(e && e.name === 'AbortError' ? 'X took too long to answer.' : 'No connection to the server.'); }
    finally { clearTimeout(to); setLoading(false); setDone(ok); }
  }

  // Collapsed affordance — NO network call until this is tapped.
  if (!open) {
    return (
      <button className={`xp-trigger ${variant === 'reader' ? 'x-pulse-reader' : ''}`} onClick={load}>
        <span className="xp-badge">𝕏 Pulse</span>
        <span className="xp-trigger-label">What X says about: {topic} <i>alternative perspective</i></span>
      </button>
    );
  }

  const s = data?.sentiment || 'n/a';
  const sentClass = s === 'bullish' ? 'xp-bull' : s === 'bearish' ? 'xp-bear' : 'xp-neutral';
  const sentLabel = s === 'bullish' ? 'Bullish' : s === 'bearish' ? 'Bearish' : s === 'mixed' ? 'Mixed' : 'Neutral';
  return (
    <div className={`x-pulse ${variant === 'reader' ? 'x-pulse-reader' : ''}`} onClick={e => e.stopPropagation()}>
      <div className="xp-head">
        <span className="xp-badge">𝕏 Pulse</span>
        {data && <span className={`xp-sent ${sentClass}`}>{sentLabel}</span>}
        <span className="xp-note">alternative perspective · inferred, unverified street signal</span>
        <button className="xp-close" onClick={() => setOpen(false)} aria-label="Hide X Pulse">×</button>
      </div>
      <div className="xp-about">What X says about: {about}</div>
      {loading && <div className="xp-loading">Reading X. This can take up to a minute…</div>}
      {!loading && data && (
        <div className="xp-takes">
          {data.takes.slice(0, 3).map((t, i) => (
            <a key={i} className="xp-take" href={t.url} target="_blank" rel="noreferrer" onClick={e => e.stopPropagation()}>
              <span className="xp-handle">{t.handle || '@x'}</span>
              <span className="xp-text">{t.text}</span>
            </a>
          ))}
        </div>
      )}
      {!loading && !data && <div className="xp-empty" role="alert">{err || 'Nothing read.'} {err !== X_CAP_MSG && !/^Nothing useful/.test(err) && !xHidden() && <button type="button" className="xp-retry" onClick={load}>Try again</button>}</div>}
    </div>
  );
}
