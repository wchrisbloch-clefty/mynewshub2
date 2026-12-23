// Moved out of App.jsx in R76 (lazy): AI & Tech page only.
import { useState } from 'react';
import { X as XIcon } from 'lucide-react';

// ─── GITHUB SIGNAL (Batch B item 3c) ──────────────────────────────────────────
// Click-to-load "Trending on GitHub" street signal, AI & Tech only. Mirrors XPulse:
// nothing fetches until tapped; fail-soft (empty → renders nothing); governed as an
// INFERRED signal, never mixed with the verified/reported feed. Server does the fetch
// + caching (api/github-signal.js).
export function GithubSignal() {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [repos, setRepos] = useState(null);
  const [done, setDone] = useState(false);
  const load = async (e) => {
    e && e.stopPropagation();
    if (done) { setOpen(o => !o); return; }
    setOpen(true); setLoading(true);
    try {
      const r = await fetch('/api/signals?kind=github', { signal: AbortSignal.timeout(9000) });
      if (r.ok) { const d = await r.json(); setRepos(Array.isArray(d?.repos) ? d.repos : []); }
      else setRepos([]);
    } catch { setRepos([]); }
    finally { setLoading(false); setDone(true); }
  };
  if (!open) return (
    <button className="ghs-trigger" onClick={load}>
      <span className="ghs-badge">◆ GitHub</span>
      <span className="ghs-trigger-label">See what’s trending on GitHub · alternative perspective</span>
    </button>
  );
  return (
    <div className="ghs" onClick={e => e.stopPropagation()}>
      <div className="ghs-head">
        <span className="ghs-badge">◆ GitHub</span>
        <span className="ghs-note">alternative perspective · inferred, unverified street signal</span>
        <button className="ghs-close" onClick={() => setOpen(false)} aria-label="Hide GitHub signal"><XIcon size={16} aria-hidden="true"/></button>
      </div>
      {loading && <div className="ghs-loading">Checking GitHub…</div>}
      {!loading && repos && repos.length > 0 && (
        <div className="ghs-list">
          {repos.map((r, i) => (
            <a key={i} className="ghs-item" href={r.url} target="_blank" rel="noreferrer" onClick={e => e.stopPropagation()}>
              <span className="ghs-name">{r.name}</span>
              {r.language && <span className="ghs-lang">{r.language}</span>}
              <span className="ghs-stars">★ {typeof r.stars === 'number' ? r.stars.toLocaleString() : r.stars}</span>
            </a>
          ))}
        </div>
      )}
      {!loading && repos && repos.length === 0 && <div className="ghs-empty">No trending repos right now.</div>}
    </div>
  );
}
