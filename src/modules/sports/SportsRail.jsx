// W3 (AV) / X1 (CB) — the Sports sidebar rail. Flat modules (1px top rule, small-caps label), each
// hides when it has no data. Built from the data the app ALREADY has: the ESPN scoreboard store
// (useScores), followed-team logos resolved once (team-logos.js), and the loaded feed — no new api/
// file. X1 order (top → bottom): Moves & injuries → Trending → Connections (only when real) →
// My Teams (last). The Scores & Schedule module is gone — the top scores strip is the only schedule
// surface — and My Teams rows are just logo + name + record (no next-game text). Lives in the lazy
// SportsPage chunk.
import { useScores } from '../../state/useScores.js';
import { myTeamsSnapshot, teamLogoKey } from './rail-select.js';
import { TrendingEntities } from '../trending-v2/TrendingEntities.jsx';
import './SportsRail.css';

function Logo({ TeamLogo, name, league, logo }) {
  if (logo) return <img className="srail-logo" src={logo} alt="" loading="lazy" onError={e => { e.target.style.display = 'none'; }}/>;
  if (TeamLogo) return <TeamLogo name={name} league={league} size={24}/>;
  const mono = (name || '?').replace(/[^A-Za-z ]/g, '').split(/\s+/).map(w => w[0]).join('').slice(0, 3).toUpperCase() || '?';
  return <span className="srail-mono" aria-hidden="true">{mono}</span>;
}

// X5.5f: compact age label for a moves/injuries row ("3h", "20m").
// A6: one short status for a followed team — LIVE score, the next game, the last result, else record.
function teamStatus(s) {
  if (!s) return '';
  if (s.next && s.next.live) return `LIVE ${s.next.score || ''}${s.next.oppAbbr ? ' vs ' + s.next.oppAbbr : ''}`.trim();
  if (s.next && s.next.when) { const d = new Date(s.next.when); const t = Number.isFinite(d.getTime()) ? d.toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' }) : ''; return `Next ${s.next.home ? 'vs' : 'at'} ${s.next.oppAbbr || ''}${t ? ' · ' + t : ''}`; }
  if (s.last) return `${s.last.result} ${s.last.score}${s.last.oppAbbr ? ' vs ' + s.last.oppAbbr : ''}`;
  return s.record || '';
}
function ago(pubDate, now) {
  const t = new Date(pubDate).getTime();
  if (!Number.isFinite(t)) return '';
  const m = Math.max(0, Math.round((now - t) / 60000));
  return m < 60 ? `${m}m` : `${Math.round(m / 60)}h`;
}

// AV.2 A3: Moves & injuries as its own module — shared by the wide rail and the narrow column (where it
// sits right after Top Headlines). Rows come from the composer (keys registered, never repeated).
export function MovesModule({ rows = [], onRead }) {
  const now = Date.now();
  if (!rows || rows.length < 2) return null;
  return (
    <section className="srail-mod" data-rail-mod="moves">
      <div className="srail-label">Moves &amp; injuries</div>
      {rows.map((a, i) => (
        <button key={a.link || i} className="srail-move" onClick={() => onRead && onRead(a)} title={a.title}>
          <span className="srail-move-title">{a.title}</span>
          <span className="srail-move-meta">{[a.source, ago(a.pubDate, now)].filter(Boolean).join(' · ')}</span>
        </button>
      ))}
    </section>
  );
}

// AV.2 A3 rail order: Top Headlines → Moves & injuries → For Me → Also Moving → Trending → Connections
// → My Teams (last). Empty modules render nothing.
export function SportsRail({ teams = [], feedItems = [], connections = [], TeamLogo, onRead, onOpenEntity, topHeadlines = null, moves = [], forMe = null, alsoMoving = null, teamNews = {} }) {
  const { scores, logos = {} } = useScores();
  const now = Date.now();
  const snapshot = myTeamsSnapshot(teams, scores, now);
  const conns = (connections || []).slice(0, 3);

  const hasSnap = snapshot.length > 0;
  const hasConns = conns.length > 0;

  return (
    <aside className="sidebar srail" aria-label="Sports sidebar">
      {topHeadlines /* AV.2 A2: Top Headlines leads the Sports rail */}
      <MovesModule rows={moves} onRead={onRead}/>
      {forMe}
      {alsoMoving}
      <section className="srail-mod">
        <TrendingEntities label="Trending" items={feedItems} onOpen={onOpenEntity}/>
      </section>

      {hasConns && (
        <section className="srail-mod">
          <div className="srail-label">Connections</div>
          {conns.map((c, i) => (
            <button key={(c.lead && c.lead.link) || i} className="srail-conn" onClick={() => c.lead && onRead && onRead(c.lead)} title={c.lead && c.lead.title}>
              <span className="srail-conn-bridge">{c.bridge}</span>
              <span className="srail-conn-title">{c.lead && c.lead.title}</span>
            </button>
          ))}
        </section>
      )}

      {hasSnap && (
        <section className="srail-mod">
          <div className="srail-label">My teams</div>
          {/* AV.2 A6 (D9-4): per team — logo, name, next/last game status, and the latest headline
              (one line, tappable). This box carries what the removed middle My Teams list showed. */}
          {snapshot.map((s, i) => {
            const a = teamNews[String(s.name || '').toLowerCase()] || null;
            const status = teamStatus(s);
            return (
              <button key={i} type="button" className="srail-team" onClick={() => a && onRead && onRead(a)} disabled={!a} title={a ? a.title : s.name}>
                <Logo TeamLogo={TeamLogo} name={s.name} league={s.league} logo={s.logo || logos[teamLogoKey(s)] || ''}/>
                <span className="srail-team-body">
                  <span className="srail-team-top"><span className="srail-team-name">{s.name}</span>{status && <span className="srail-team-rec">{status}</span>}</span>
                  {a && <span className="srail-team-hl">{a.title}</span>}
                </span>
              </button>
            );
          })}
        </section>
      )}
    </aside>
  );
}
