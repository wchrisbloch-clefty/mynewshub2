// AI4.3 — LOCAL TEAMS panel (Yahoo Sports). For each default (Rockets, Texans, Astros, Stars) +
// followed team, its 2 latest headlines from the already-loaded sports feed. TEXT-ONLY (no logos
// fetched, GLOBAL RULE A). Collapsible on phone, open on iPad/desktop. Lazy. No scores here (the
// SportsScoreStrip handles those); if the feed has no team news the panel simply doesn't list it.
import { useState } from 'react';
import './local-teams.css';
import { localTeamHeadlines, localTeamList } from './select.js';
export { localTeamHeadlines, localTeamList };

export function LocalTeamsPanel({ items, followed, onRead, fmtAge }) {
  const [open, setOpen] = useState(false);
  const teams = localTeamList(followed);
  const data = localTeamHeadlines(items, teams, { max: 2 });
  if (!data.length) return null;
  return (
    <section className={`lt-panel${open ? ' lt-open' : ''}`} aria-label="Local teams">
      <button className="lt-head" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <span className="eyebrow lt-label">Local teams</span>
        <span className="lt-toggle" aria-hidden="true">{open ? '–' : '+'}</span>
      </button>
      <div className="lt-body">
        {data.map((t, i) => (
          <div key={i} className="lt-team">
            <div className="lt-team-name">{t.team}</div>
            <ul className="lt-heads">
              {t.headlines.map((h, j) => (
                <li key={j}>
                  <button className="lt-link" onClick={() => onRead && onRead(h._item)}>
                    <span className="lt-title">{h.title}</span>
                    {h.ageMin != null && <span className="lt-time tnum">{fmtAge ? fmtAge(h.ageMin) : `${h.ageMin}m`}</span>}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
