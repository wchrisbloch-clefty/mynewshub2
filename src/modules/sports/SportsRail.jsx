// W3 (AV) — the Sports sidebar rail. Flat modules (1px top rule, small-caps label), each hides when
// it has no data. Built from the data the app ALREADY has: the ESPN scoreboard store (useScores) and
// the loaded feed — no new api/ file, no new fetch. Standings is omitted until the ESPN standings
// shape can be verified on device (see docs/batch-AV-report.md). Lives in the lazy SportsPage chunk.
import { useScores } from '../../state/useScores.js';
import { myTeamsSnapshot, scheduleRows, movesInjuries } from './rail-select.js';
import { TrendingEntities } from '../trending-v2/TrendingEntities.jsx';
import './SportsRail.css';

function Logo({ TeamLogo, name, league, logo }) {
  if (logo) return <img className="srail-logo" src={logo} alt="" loading="lazy" onError={e => { e.target.style.display = 'none'; }}/>;
  if (TeamLogo) return <TeamLogo name={name} league={league} size={20}/>;
  const mono = (name || '?').replace(/[^A-Za-z ]/g, '').split(/\s+/).map(w => w[0]).join('').slice(0, 3).toUpperCase() || '?';
  return <span className="srail-mono" aria-hidden="true">{mono}</span>;
}

function fmtWhen(iso) {
  try { const d = new Date(iso); return d.toLocaleDateString(undefined, { weekday: 'short' }) + ' ' + d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }); } catch { return ''; }
}

export function SportsRail({ teams = [], feedItems = [], TeamLogo, onRead, onOpenEntity, onOpenGame }) {
  const { scores } = useScores();
  const now = Date.now();
  const snapshot = myTeamsSnapshot(teams, scores, now);
  const schedule = scheduleRows(scores, teams, now, { max: 8 });
  const moves = movesInjuries(feedItems, teams, now, { max: 5 });

  const hasSnap = snapshot.length > 0;
  const hasSched = schedule.length > 0;
  const hasMoves = moves.length >= 2;

  return (
    <aside className="sidebar srail" aria-label="Sports sidebar">
      {hasSnap && (
        <section className="srail-mod">
          <div className="srail-label">My teams</div>
          {snapshot.map((s, i) => (
            <div key={i} className="srail-team">
              <Logo TeamLogo={TeamLogo} name={s.name} league={s.league} logo={s.logo}/>
              <span className="srail-team-name">{s.name}</span>
              {s.record && <span className="srail-team-rec">{s.record}</span>}
              <span className="srail-team-status">
                {s.state === 'offseason' ? 'Offseason'
                  : s.next && s.next.live ? `Live ${s.next.score}`
                  : s.next ? `${fmtWhen(s.next.when)} ${s.next.home ? 'vs' : '@'} ${s.next.oppAbbr || ''}`
                  : s.last ? `${s.last.result} ${s.last.score} vs ${s.last.oppAbbr || ''}` : ''}
              </span>
            </div>
          ))}
        </section>
      )}

      {hasSched && (
        <section className="srail-mod">
          <div className="srail-label">Scores &amp; schedule</div>
          {schedule.map((g, i) => (
            <button key={g.id || i} className="srail-game" onClick={() => onOpenGame && g.link && onOpenGame(g.link)}>
              <span className={`srail-game-state${g.state === 'in' ? ' live' : ''}`}>{g.state === 'in' ? 'LIVE' : g.state === 'pre' ? fmtWhen(g.date) : 'Final'}</span>
              <span className="srail-game-teams">{g.awayAbbr || g.awayName} {g.state !== 'pre' && <b>{g.awayScore}</b>} · {g.state !== 'pre' && <b>{g.homeScore}</b>} {g.homeAbbr || g.homeName}</span>
              {g.state === 'pre' && g.broadcast && <span className="srail-game-tv">{g.broadcast}</span>}
            </button>
          ))}
        </section>
      )}

      {hasMoves && (
        <section className="srail-mod">
          <div className="srail-label">Moves &amp; injuries</div>
          {moves.map((a, i) => (
            <button key={a.link || i} className="srail-move" onClick={() => onRead && onRead(a)} title={a.title}>{a.title}</button>
          ))}
        </section>
      )}

      <section className="srail-mod">
        <TrendingEntities label="Trending" items={feedItems} onOpen={onOpenEntity}/>
      </section>
    </aside>
  );
}
