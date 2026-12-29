// R102 — "Edit my hub": Topics, Teams, Leagues, Bottom bar. Every tap is saved at once and synced; removals can be undone for
// five seconds. The search box is the same FollowAdd the Following row uses. Lazy, inside the Customize chunk.
import { useEffect, useRef, useState } from 'react';
import { FollowAdd } from '../interests/FollowAdd.jsx';
import { TEAM_CHIPS } from '../sports/team-chips.js'; // R143
import { addTopic, removeTopic, notInterested, move, addTeam, removeTeam, orderTeams, LEAGUES, leagueOrder, setLeague, BAR, barKeys, setBar, resetTab, suggestTopics } from './model.js';
import { norm, pageOf, PAGES } from './catalog.js';
import { useHub, useOpens } from './useHub.jsx';
import { SourcesFor, sourceCount } from './SourcesFor.jsx';
import { quietTopic } from '../interests/topic-watch.js'; // R129
import { R105_TOPICS } from './flags.js';
import { nameTopics } from '../names/index.js'; // R130
import './hub.css';

const TABS = [['topics', 'Topics'], ['teams', 'Teams'], ['leagues', 'Leagues'], ['bar', 'Bottom bar']];
const LG = Object.fromEntries(LEAGUES);
export function HubEditor({ ctx, initialTab, page, onClose }) {
  const [tab, setTab] = useState(TABS.some(t => t[0] === initialTab) ? initialTab : 'topics'), [src, setSrc] = useState(''), [fresh, setFresh] = useState(''), [sure, setSure] = useState(false), box = useRef(null);
  const { act, bar } = useHub(ctx), opened = useOpens(ctx), s = ctx.get(), key = ctx.teamKey, teams = ctx.followedTeams, order = leagueOrder(s.hub), hid = s.hub.hideL || [], bars = barKeys(s.hub);
  useEffect(() => { const from = document.activeElement; box.current.focus(); const k = e => { if (e.key === 'Escape') onClose(); else if (e.key === 'Tab') { const f = [...box.current.querySelectorAll('button:not(:disabled),input,select,a[href]')].filter(x => x.offsetParent); if (!f.length) return; const a = document.activeElement, last = f[f.length - 1]; if (e.shiftKey && (a === f[0] || a === box.current)) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && a === last) { e.preventDefault(); f[0].focus(); } } }; document.addEventListener('keydown', k); return () => { document.removeEventListener('keydown', k); if (from && from.focus) from.focus(); }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!sure) return undefined; const t = setTimeout(() => setSure(false), 4000); return () => clearTimeout(t); }, [sure]);
  const go = t => { setTab(t); setSrc(''); setFresh(''); setSure(false); };
  const topic = l => { if (act(addTopic(ctx.get(), l, page), `${l} added`)) setFresh(l); };
  const team = t => { if (act(addTeam(ctx.get(), t, key), `${t.name} added`)) setFresh(t.name); };
  const back = e => { const el = e.currentTarget; requestAnimationFrame(() => el.focus()); }; // the row moves, the finger or the keyboard stays on its button
  const arrows = (name, i, n, on) => <span className="cp-reorder-group"><button type="button" className="cp-reorder" disabled={!i} aria-label={`Move ${name} up`} onClick={e => { on(-1); back(e); }}>↑</button><button type="button" className="cp-reorder" disabled={i === n - 1} aria-label={`Move ${name} down`} onClick={e => { on(1); back(e); }}>↓</button></span>;
  const followed = ({ id, label, sub, league, i, n, onMove, onRemove }) => { const c = R105_TOPICS && fresh === label ? sourceCount(label, league, ctx) : 0, quiet = !league && quietTopic(label); return <li key={id}><div className="hb-row">{arrows(label, i, n, onMove)}<span className="hb-n">{label}<small>{sub}</small></span>{R105_TOPICS && <button type="button" className="hb-l" aria-expanded={src === label} aria-label={`Sources for ${label}`} onClick={() => setSrc(src === label ? '' : label)}>Sources</button>}<button type="button" className="hb-b" aria-label={`Remove ${label}`} onClick={onRemove}>Remove</button></div>{quiet && src !== label && <p className="hb-m">No story in 14 days. <button type="button" className="hb-l" onClick={() => setSrc(label)}>Suggest sources</button></p>}{c > 0 && !quiet && src !== label && <button type="button" className="hb-l" onClick={() => { setSrc(label); setFresh(''); }}>{c} suggested source{c === 1 ? '' : 's'}</button>}{src === label && <SourcesFor label={label} league={league} ctx={ctx} page={page} act={act}/>}</li>; };
  const suggested = (rows, onAdd) => rows.length > 0 && <><h3 className="hb-h">Suggested</h3><ul>{rows.map(r => <li key={r.label} className="hb-row"><span className="hb-n">{r.label}<small>{r.why}</small></span>{r.no !== false && <button type="button" className="hb-l" aria-label={`Not interested in ${r.label}`} onClick={() => act(notInterested(ctx.get(), r.label), `${r.label} will not be suggested again`, true)}>Not interested</button>}<button type="button" className="hb-b" aria-label={`Add ${r.label}`} onClick={() => onAdd(r)}>Add</button></li>)}</ul></>;
  const pool = Object.values(ctx.arts || {}).flat().filter(a => a && ctx.opened.has(a.link)), no = s.hub.no || [];
  const teamSug = Object.entries(TEAM_CHIPS).flatMap(([league, names]) => names.map(name => ({ label: name, name, league }))).filter(t => !ctx.isTeamFollowed(t.name, t.league) && !teams.some(f => f.league === t.league && norm(t.name).endsWith(norm(f.name))) && !no.includes(norm(t.name)))
    .map(t => ({ ...t, hits: pool.filter(a => norm(a.title).includes(norm(t.name))).length })).filter(t => t.hits || /houston|louisville|kentucky/i.test(t.name)).sort((a, b) => b.hits - a.hits).slice(0, 5).map(t => ({ ...t, why: t.hits ? `You opened ${t.hits} ${t.hits === 1 ? 'story' : 'stories'}` : `${LG[t.league] || t.league}, close to home` }));
  const slot = (i, k) => act(setBar(ctx.get(), bars.map((b, j) => (j === i ? k : b))), 'Bottom bar changed', true), full = b => b[3] || b[1];
  return (
    <div className="cp-overlay" onClick={onClose}>
      <div className="cp-panel hb" role="dialog" aria-modal="true" aria-label="Edit my hub" tabIndex={-1} ref={box} onClick={e => e.stopPropagation()}>
        <div className="cp-head"><span className="cp-title">Edit my hub</span><button type="button" className="hb-l" onClick={onClose}>Done</button></div>
        <div className="hb-tabs" role="tablist" aria-label="What to edit">{TABS.map(([k, l]) => <button key={k} type="button" role="tab" id={`hb-${k}`} aria-selected={tab === k} aria-controls="hb-panel" onClick={() => go(k)}>{l}</button>)}</div>
        <div className="hb-body" id="hb-panel" role="tabpanel" aria-labelledby={`hb-${tab}`}>
          {tab === 'topics' && <>
            <h3 className="hb-h">You follow {s.myTopics.length}</h3>
            {s.myTopics.length ? <ul>{s.myTopics.map((l, i) => followed({ id: l, label: l, sub: (PAGES.find(p => p[0] === (pageOf(l, s.hub.tc) || 'general')) || [0, ''])[1], i, n: s.myTopics.length, onMove: d => act({ myTopics: move(ctx.get().myTopics, i, d) }, `${l} moved`), onRemove: () => act(removeTopic(ctx.get(), l), `${l} removed`, true) }))}</ul> : <p className="hb-m">No topics yet.</p>}
            {suggested(suggestTopics(s, null, { opened, trending: nameTopics(ctx.trending, ctx.arts), max: 6 }), r => topic(r.label))}
            <h3 className="hb-h">Search or type your own</h3>
            <FollowAdd inline TEAM_CHIPS={{}} placeholder="Type a topic…" isTopicFollowed={t => s.myTopics.some(x => norm(x) === norm(t))} onAddTopic={topic} onClose={() => {}}/>
          </>}
          {tab === 'teams' && <>
            <h3 className="hb-h">You follow {teams.length}</h3>
            {teams.length ? <ul>{teams.map((t, i) => followed({ id: `${t.slug}|${t.league}`, label: t.name, league: t.league, sub: LG[t.league] || t.league.toUpperCase(), i, n: teams.length, onMove: d => act(orderTeams(ctx.get(), teams, i, d, key), `${t.name} moved`), onRemove: () => act(removeTeam(ctx.get(), t, key), `${t.name} removed`, true) }))}</ul> : <p className="hb-m">No teams yet.</p>}
            {suggested(teamSug, team)}
            <h3 className="hb-h">Search all teams</h3>
            <FollowAdd inline teamsOnly TEAM_CHIPS={TEAM_CHIPS} placeholder="Search teams…" leagues={LEAGUES.slice(0, 5)} isFollowingTeam={t => ctx.isTeamFollowed(t.name, t.league)} onAddTeam={t => (ctx.isTeamFollowed(t.name, t.league) ? act(removeTeam(ctx.get(), t, key), `${t.name} removed`, true) : team(t))} onClose={() => {}}/>
          </>}
          {tab === 'leagues' && <>
            <p className="hb-m">These show as tabs in Sports and in the scores strip. A followed team's game always shows, even when its league is hidden.</p>
            <h3 className="hb-h">Showing</h3>
            <ul>{order.filter(k => !hid.includes(k)).map((k, i, list) => <li key={k} className="hb-row">{arrows(LG[k], i, list.length, d => act({ hub: { ...ctx.get().hub, leagues: [...move(list, i, d), ...hid] } }, `${LG[k]} moved`))}<span className="hb-n">{LG[k]}</span><button type="button" className="hb-b" aria-label={`Remove ${LG[k]}`} onClick={() => act(setLeague(ctx.get(), k, false), `${LG[k]} hidden`, true)}>Remove</button></li>)}</ul>
            {suggested(order.filter(k => hid.includes(k)).map(k => ({ label: LG[k], k, why: 'You hid this one', no: false })), r => act(setLeague(ctx.get(), r.k, true), `${r.label} added`))}
          </>}
          {tab === 'bar' && <>
            <p className="hb-m">The bar at the bottom of the phone. Home stays first and More stays last. Pick the three in the middle.</p>
            <ul>{bars.map((k, i) => { const b = BAR.find(x => x[0] === k) || BAR[0]; return <li key={i} className="hb-row">{arrows(full(b), i, 3, d => act(setBar(ctx.get(), move(bars, i, d)), `${full(b)} moved`))}<svg className="hb-ic" viewBox="0 0 24 24" aria-hidden="true"><path d={b[2]}/></svg><select className="cp-input" aria-label={`Slot ${i + 2}`} value={k} onChange={e => slot(i, e.target.value)}>{BAR.filter(x => x[0] === k || !bars.includes(x[0])).map(x => <option key={x[0]} value={x[0]}>{full(x)}</option>)}</select></li>; })}</ul>
            {!bars.includes('search') && <p className="hb-m">Search moves to the top of the More sheet.</p>}
          </>}
          <button type="button" className="hb-l hb-reset" onClick={() => { if (!sure) return setSure(true); setSure(false); act(resetTab(ctx.get(), tab, ctx.DEFAULT_TEAMS), `${TABS.find(t => t[0] === tab)[1]} reset`, true); }}>{sure ? `Tap again to reset ${TABS.find(t => t[0] === tab)[1]}` : 'Reset to default'}</button>
        </div>
        {bar}
      </div>
    </div>
  );
}
