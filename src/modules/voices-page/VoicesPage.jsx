// R48 — the Voices page: the category-page anatomy (Top now / Latest / Also moving) with CB's confirmed
// voices as the sources, then what he may be missing. Text only. Each platform says what it really is:
// YouTube is live, X is on tap, LinkedIn and Instagram are link-only.
import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { get, subscribe, sync, radar, dismiss, keepQuiet, retry, canRetry, ytState, rendered } from './store.js';
import { CHIPS, PLATFORMS, inChip, isConfirmed, layoutPosts, profileUrl } from './model.js';
import { ImportBox } from './ImportBox.jsx';
import { RecentPosts } from './RecentPosts.jsx';
import { KNOWN, splitNeeds } from './people.js';
import { isAlt } from '../ranking/rank.js';
import { isNewSince, getSessionLastVisit, useSeenAfterView } from '../since/index.js';
import { registerSpeakable } from '../listen/registry.js';
import { ListenButton } from '../listen/ListenStub.jsx';
import { LinkBox, PostSummary } from '../links/LinkBox.jsx'; // R106
import { R106_LINKS } from '../hub/flags.js';
import './VoicesPage.css';

const ROLE = { person: 'Person', org: 'Organization', team: 'Team' };
const PL = Object.fromEntries(PLATFORMS.map(([k, l, g]) => [k, { l, g }]));
const ago = d => { const m = Math.max(1, Math.round((Date.now() - new Date(d)) / 6e4)); return m < 60 ? `${m}m` : m < 1440 ? `${Math.round(m / 60)}h` : `${Math.round(m / 1440)}d`; };
const n2 = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
const LATEST_N = 10, NEEDS_N = 5;

function Post({ p, ctx }) {
  const fresh = isNewSince(p.pubDate, getSessionLastVisit()); const [ref, seen] = useSeenAfterView(fresh, p.link);
  return (
    <article className="vp-row" ref={ref} data-post={p.id}>
      <div className="vp-meta">{fresh && !seen && <span className="vp-dot" role="img" aria-label="New since your last visit"/>}<b>{p.voice}</b><span className="vp-chip">{ROLE[p.type] || 'Person'}</span>{p.alt && <span className="vp-chip vp-alt">Alt view</span>}<span className="vp-plat" title={PL[p.platform].l}>{PL[p.platform].g}</span><span>{ago(p.pubDate)}</span>{p.stale && <span className="vp-cached">{p.cachedAt ? `cached ${ago(p.cachedAt)} ago` : 'cached'}</span>}</div>
      <a className="vp-text" href={p.link} target="_blank" rel="noreferrer">{p.title}</a>
      {p.news && <a className="vp-news" href={p.news.link} target="_blank" rel="noreferrer">On the news: {p.news.title} · {n2(p.news.outlets, 'outlet')}</a>}
      {R106_LINKS && <PostSummary p={p} ctx={ctx}/>}
    </article>
  );
}
function Voice({ v, children }) {
  return <div className="vp-voice"><div className="vp-voice-main"><b>{v.name}</b><span className="vp-chip">{KNOWN[v.name] || ROLE[v.type] || 'Person'}</span>{isAlt(v.name) && <span className="vp-chip vp-alt">Alt view</span>}</div><div className="vp-acts">{children}</div></div>;
}
// R78: a list that starts short — `n` rows, then "Show all"
function Names({ list, n, render }) {
  const [all, setAll] = useState(false);
  return <>{(all ? list : list.slice(0, n)).map(render)}{!all && list.length > n && <button type="button" className="vp-btn" onClick={() => setAll(true)}>Show all {list.length}</button>}</>;
}
const WHY = { 'not-found': 'YouTube says this channel does not exist', 'no-feed': 'YouTube gave no video list for this channel', 'rate-limited': 'YouTube is busy. Retry in a minute', timeout: 'YouTube took too long', unreachable: 'YouTube could not be reached' };
const Sec = ({ title, note, children, ...rest }) => <section className="vp-sec" {...rest}><h2 className="section-label">{title}</h2>{note && <p className="vp-note">{note}</p>}{children}</section>;

export function VoicesPage({ voices, artsByCat, seeds = [], isTracked, onTrack, onResolve, onImport, onRemove, onDropYouTube, onRadar, interests, onSave, isSaved }) {
  const [, bump] = useReducer(x => x + 1, 0); useEffect(() => subscribe(bump), []);
  const arts = useMemo(() => Object.values(artsByCat || {}).flat(), [artsByCat]);
  useEffect(() => { sync({ voices, arts, isTracked }); }, [voices, arts]); // eslint-disable-line react-hooks/exhaustive-deps
  const [chip, setChip] = useState('all'); const [plat, setPlat] = useState(null); const [more, setMore] = useState(false); const [asked, setAsked] = useState([]);
  const s = get(), linkCtx = { interests, onSave, isSaved };
  const ok = useMemo(() => voices.filter(isConfirmed), [voices]);
  const mine = ok.filter(v => inChip(v.category, chip));
  const posts = s.posts.filter(p => inChip(p.cat, chip) && (!plat || p.platform === plat));
  const L = layoutPosts(posts); const latest = more ? L.latest : L.latest.slice(0, LATEST_N);
  const r = useMemo(() => radar(arts), [s.posts, s.answers, voices, arts, s]); // eslint-disable-line react-hooks/exhaustive-deps
  const count = L.top.length + latest.length + L.also.length;
  const sp = useRef([]); sp.current = [...L.top, ...latest];
  useEffect(() => registerSpeakable('module:voices', 'Voices', 'module', () => ({ title: 'Voices', max: 10, items: sp.current.slice(0, 10).map(p => ({ id: p.link, kind: 'voice', text: `${p.voice}: ${p.title}.` })) })), []);
  const on = p => (!plat || plat === p) ? mine.filter(v => v.handles[p]) : [];
  const ys = ytState(), yt = ys.length, nOf = k => ys.filter(x => x.state === k).length, bad = ys.filter(x => x.state === 'attention'); // R77
  const ytLine = [`${nOf('read')} read`, nOf('cached') && `${nOf('cached')} cached`, bad.length && `${bad.length} ${bad.length === 1 ? 'needs' : 'need'} attention`].filter(Boolean).join(', ');
  const wait = yt > 0 && (s.status === 'idle' || s.status === 'loading') && !s.posts.length; // hold the page so nothing jumps when posts land
  const have = new Set(ok.map(v => v.id));
  const pend = voices.filter(v => !isConfirmed(v)); const pid = new Set(pend.map(v => v.id));
  const { people, orgs } = useMemo(() => splitNeeds([...pend, ...seeds.filter(v => !pid.has(v.id) && !have.has(v.id))].filter(v => inChip(v.category, chip)), ok), [voices, seeds, chip]); // eslint-disable-line react-hooks/exhaustive-deps
  const needNames = people.map(v => v.name).join('|'), orgNames = orgs.map(v => v.name).join('|');
  useEffect(() => { rendered(count, r, needNames ? needNames.split('|') : [], orgNames ? orgNames.split('|') : []); }, [count, r, needNames, orgNames]);
  const blind = r.blind.map(p => PL[p].l), quiet = r.quiet.filter(q => inChip(q.category, chip) && (!plat || plat === 'youtube')); // R85
  return (
    <div className="page voices-page">
      <header className="vp-head"><h1>Voices</h1>{count > 0 && <ListenButton target="module:voices"/>}</header>
      <p className="vp-note" role="status">{s.status === 'loading' ? 'Reading YouTube…' : yt ? `YouTube: ${ytLine}` : ok.length ? 'No YouTube voices yet' : 'No voices yet. Import or add one.'}{ok.length > 0 && ' · X on tap · LinkedIn and Instagram link only'}
        {s.status !== 'loading' && s.status !== 'idle' && canRetry() && <button type="button" className="vp-btn" onClick={retry}>Retry</button>}</p>
      {onImport && <ImportBox voices={voices} onSave={onImport}/>}
      {R106_LINKS && <LinkBox ctx={linkCtx}/>}
      <div className="vp-chips vp-chips--cat" role="group" aria-label="Category" data-no-swipe>{CHIPS.map(([k, l]) => <button key={k} type="button" className="vp-filter" aria-pressed={chip === k} onClick={() => setChip(k)}>{l}</button>)}</div>
      <div className="vp-chips" role="group" aria-label="Platform" data-no-swipe>{[PLATFORMS[1], PLATFORMS[0], PLATFORMS[2], PLATFORMS[3]].map(([k, l]) => <button key={k} type="button" className="vp-filter" aria-pressed={plat === k} onClick={() => setPlat(p => (p === k ? null : k))}>{l}</button>)}</div>

      {wait ? <div className="vp-wait" aria-hidden="true">{[0, 1, 2, 3, 4].map(i => <div key={i}/>)}</div> : <>
      {L.top.length > 0 && <Sec title="Top now">{L.top.map(p => <Post key={p.id} p={p} ctx={linkCtx}/>)}</Sec>}
      {latest.length > 0 && <Sec title="Latest">{latest.map(p => <Post key={p.id} p={p} ctx={linkCtx}/>)}{L.latest.length > latest.length && <button type="button" className="vp-btn" onClick={() => setMore(true)}>Show {L.latest.length - latest.length} more</button>}</Sec>}
      {L.also.length > 0 && <Sec title="Also moving">{L.also.map(p => <Post key={p.id} p={p} ctx={linkCtx}/>)}</Sec>}
      {ok.length > 0 && !posts.length && (!plat || plat === 'youtube') && s.status !== 'loading' && <p className="vp-note">{s.status === 'error' ? `YouTube could not be read (${s.error}).` : 'No posts loaded for this filter.'}</p>}

      {bad.length > 0 && s.status !== 'loading' && <Sec title={`Needs attention (${bad.length})`} data-vp="attention">{bad.map(({ v, a }) => <Voice key={v.id} v={v}><span className="vp-note">{WHY[(a && a.code) || 'unreachable']}</span>{a && (a.code === 'not-found' || a.code === 'no-feed') && <button type="button" className="vp-btn" onClick={() => onResolve(v)}>Fix handle</button>}{a && a.code === 'not-found' && onDropYouTube && <button type="button" className="vp-btn" onClick={() => onDropYouTube(v)}>Remove</button>}</Voice>)}</Sec>}
      {on('x').length > 0 && <Sec title={`On X (${on('x').length})`} note="Nothing loads from X until you tap.">{on('x').map(v => <Voice key={v.id} v={v}><RecentPosts url={profileUrl('x', v.handles.x)} name={v.name}/></Voice>)}</Sec>}
      {['linkedin', 'instagram'].map(p => on(p).length > 0 && <Sec key={p} title={`On ${PL[p].l} (${on(p).length})`} note="Link only.">{on(p).map(v => <Voice key={v.id} v={v}><a className="vp-btn" href={profileUrl(p, v.handles[p])} target="_blank" rel="noreferrer">Open on {PL[p].l}</a></Voice>)}</Sec>)}

      <Sec title="Not on your radar" data-vp="gaps" note={!ok.length ? 'No voices yet, so nothing can be checked. Import or add one.' : `Topics your voices are on that no story here covers.${blind.length ? ` ${blind.join(', ')} not read this load.` : ''}`}>
        {r.gaps.map(g => <div key={g.key} className="vp-voice"><div className="vp-voice-main"><a className="vp-text" href={g.link} target="_blank" rel="noreferrer">{g.topic}</a><span>{g.voices.join(', ')} · {ago(g.pubDate)}</span></div><div className="vp-acts"><button type="button" className="vp-btn" onClick={() => onTrack(g.topic)}>Track</button></div></div>)}
        {!r.gaps.length && s.posts.length > 0 && <p className="vp-note">Every topic in the {s.posts.length} YouTube posts read is covered. The other platforms were not checked.</p>}
      </Sec>
      <Sec title="Voices worth following" data-vp="suggest" note="People the news keeps quoting this week. Office-holders are left out.">
        {asked.filter(n => voices.some(v => v.name === n && !isConfirmed(v))).map(n => <p key={n} className="vp-note" role="status">{n} is saved by name only. No handle confirmed yet.</p>)}
        {r.suggested.filter(x => inChip(x.category, chip)).map(x => (
          <div key={x.name} className="vp-voice vp-sug"><div className="vp-voice-main"><b>{x.name}</b><span className="vp-chip">{(CHIPS.find(c => c[0] === x.category) || [0, 'News'])[1]}</span><span>{x.roleCue}</span></div>
            <p className="vp-note">Quoted in {n2(x.stories, 'story', 'stories')} by {n2(x.outlets, 'outlet')} this week</p>
            <ul>{x.links.map(l => <li key={l.link}><a href={l.link} target="_blank" rel="noreferrer">{l.title}</a></li>)}</ul>
            <div className="vp-acts"><button type="button" className="vp-btn" onClick={() => { setAsked(a => [...a, x.name]); onResolve({ name: x.name, type: 'person', category: x.category }); }}>Add as voice</button><button type="button" className="vp-btn" onClick={() => dismiss(x.name)}>Not interested</button></div></div>))}
        {!r.suggested.length && <p className="vp-note">Nobody new has been quoted often enough yet.</p>}
      </Sec>
      {quiet.length > 0 && <details className="vp-sec vp-quiet" data-vp="quiet"><summary className="section-label">Quiet voices ({quiet.length})</summary><p className="vp-note">No YouTube post in the last 7 days. X, LinkedIn and Instagram cannot be measured.</p>{quiet.map(q => <div key={q.id} className="vp-voice"><div className="vp-voice-main"><b>{q.name}</b><span>last post {q.days}d ago{q.cached ? ' (cached)' : ''}</span></div>{q.ask && <div className="vp-acts"><button type="button" className="vp-btn" onClick={() => keepQuiet(q.id)}>Keep</button><button type="button" className="vp-btn" onClick={() => onRemove(q.id)}>Drop</button></div>}</div>)}</details>}
      <button type="button" className="vp-btn vp-out" onClick={onRadar}>Sources you may be missing</button>
      {people.length > 0 && <Sec title={`Needs a handle: People (${people.length})`} data-vp="needs" note="Names only. They post nothing here until you confirm a handle."><Names list={people} n={NEEDS_N} render={v => <Voice key={v.id} v={v}><button type="button" className="vp-btn" onClick={() => onResolve(v)}>Find handle</button></Voice>}/></Sec>}
      {orgs.length > 0 && <Sec title={`Organizations and outlets (${orgs.length})`} data-vp="orgs" note="Not voices: these are sources."><Names list={orgs} n={NEEDS_N} render={v => <p key={v.id} className="vp-org">{v.name}</p>}/></Sec>}
      </>}
    </div>
  );
}
