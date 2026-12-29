// Moved out of App.jsx in R76 (lazy): the "+ Add" box, opened by a tap.
import { useState, useMemo } from 'react';
import { Star } from 'lucide-react';
import { TEAM_CHIPS as ALL_TEAMS } from '../sports/team-chips.js';
import { TeamBadge } from '../sports/TeamBadge.jsx'; // R143

export function FollowAdd({ TEAM_CHIPS = ALL_TEAMS, isFollowingTeam, isTopicFollowed, onAddTeam, onAddTopic, onClose, inline, teamsOnly, leagues = [], placeholder = 'Search teams, or type a topic…' }) {
  const [q, setQ] = useState(''), [lg, setLg] = useState('nfl'); // R102: Edit my hub uses this box too (inline; teamsOnly = a typed team gets a league)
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
    <div className={inline ? 'follow-in' : 'follow-add'} onClick={e => e.stopPropagation()}>
      <input autoFocus={!inline} className="follow-add-input" aria-label={placeholder.replace('…', '')} placeholder={placeholder} value={q}
        onChange={e => setQ(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter' && q.trim() && !teamsOnly) { onAddTopic(q.trim()); setQ(''); } else if (e.key === 'Escape' && !inline) onClose(); }}/>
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
          {teamsOnly && q.trim().length > 2 && !teamResults.some(t => t.name.toLowerCase() === ql) && <div className="follow-own"><select className="cp-input" aria-label="League" value={lg} onChange={e => setLg(e.target.value)}>{leagues.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select><button type="button" className="hb-b" onClick={() => { onAddTeam({ name: q.trim(), league: lg }); setQ(''); }}>Add “{q.trim()}”</button></div>}
          {!teamsOnly && <button className="follow-add-item follow-add-topic" onClick={() => { onAddTopic(q.trim()); setQ(''); }}>
            <span className="follow-add-name">Follow topic “{q.trim()}”</span>
            <span className="follow-add-star"><Star size={12} aria-hidden="true" fill={isTopicFollowed(q.trim())?'currentColor':'none'}/></span>
          </button>}
        </div>
      )}
    </div>
  );
}
