// Moved out of App.jsx in R76 (lazy): the "+ Add" box, opened by a tap.
import { useState, useMemo } from 'react';
import { Star } from 'lucide-react';

export function FollowAdd({ TEAM_CHIPS, TeamBadge, isFollowingTeam, isTopicFollowed, onAddTeam, onAddTopic, onClose }) {
  const [q, setQ] = useState('');
  const ql = q.trim().toLowerCase();
  const teamResults = useMemo(() => {
    if (!ql) return [];
    const out = [];
    for (const [league, names] of Object.entries(TEAM_CHIPS)) {
      for (const name of names) if (name.toLowerCase().includes(ql)) out.push({ name, league });
    }
    return out.slice(0, 6);
  }, [ql]);
  return (
    <div className="follow-add" onClick={e => e.stopPropagation()}>
      <input autoFocus className="follow-add-input" placeholder="Search teams, or type a topic…" value={q}
        onChange={e => setQ(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter' && q.trim()) { onAddTopic(q.trim()); setQ(''); } else if (e.key === 'Escape') onClose(); }}/>
      {ql && (
        <div className="follow-add-results">
          {teamResults.map((t, i) => (
            <button key={`t-${i}`} className="follow-add-item" onClick={() => onAddTeam(t)}>
              <TeamBadge name={t.name} league={t.league} size={20}/>
              <span className="follow-add-name">{t.name}</span>
              <span className="follow-add-league">{t.league.toUpperCase()}</span>
              <span className="follow-add-star"><Star size={12} aria-hidden="true" fill={isFollowingTeam(t)?'currentColor':'none'}/></span>
            </button>
          ))}
          <button className="follow-add-item follow-add-topic" onClick={() => { onAddTopic(q.trim()); setQ(''); }}>
            <span className="follow-add-name">Follow topic “{q.trim()}”</span>
            <span className="follow-add-star"><Star size={12} aria-hidden="true" fill={isTopicFollowed(q.trim())?'currentColor':'none'}/></span>
          </button>
        </div>
      )}
    </div>
  );
}
