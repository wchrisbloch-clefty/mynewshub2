// R105 — "Your topics", right above the Latest list on seven pages: what CB follows here (tap one for its sources), up to four
// suggestions with the reason, and Edit. At most two lines of chips (one on a wide screen) until CB opens it. Lazy; the page keeps its space.
import { useLayoutEffect, useRef, useState } from 'react';
import { addTopic, addTeam, topicsOn, suggestTopics, notInterested } from './model.js';
import { norm } from './catalog.js';
import { useHub, useOpens } from './useHub.jsx';
import { SourcesFor, sourceCount } from './SourcesFor.jsx';
import { R102_EDITOR } from './flags.js';
import { nameTopics } from '../names/index.js'; // R130
import './hub.css';

const MAX = 6;
const TEAMS = [['Houston Texans', 'nfl'], ['Houston Astros', 'mlb'], ['Houston Rockets', 'nba']];
export function YourTopics({ ctx, page }) {
  const { act, bar } = useHub(ctx), opened = useOpens(ctx), s = ctx.get(), [open, setOpen] = useState(''), [all, setAll] = useState(false), [fit, setFit] = useState(MAX), [fresh, setFresh] = useState(''), box = useRef(null), sports = page === 'sports';
  const mine = [...(sports ? ctx.followedTeams.map(t => ({ label: t.name, league: t.league })) : []), ...topicsOn(s, page, opened).map(label => ({ label }))];
  const teams = sports ? TEAMS.filter(([n, l]) => !ctx.isTeamFollowed(n, l) && !ctx.followedTeams.some(t => t.league === l && norm(n).endsWith(norm(t.name))) && !(s.hub.no || []).includes(norm(n))).map(([label, league]) => ({ label, league, why: 'Houston team' })) : [];
  const sug = [...teams, ...suggestTopics(s, page, { opened, trending: nameTopics(ctx.trending, ctx.arts) })].slice(0, 4).map(x => ({ ...x, add: true }));
  // At most six: followed first, but two places stay for suggestions so the block never stops suggesting.
  const lead = mine.slice(0, sug.length ? Math.max(MAX - sug.length, 4) : MAX), chips = all ? [...mine, ...sug] : [...lead, ...sug].slice(0, MAX), more = mine.length + sug.length > Math.min(fit, chips.length), shown = all ? chips : chips.slice(0, fit);
  useLayoutEffect(() => { const el = box.current; if (all || !el || fit <= 1) return; const tops = new Set([...el.children].map(c => c.offsetTop)); if (tops.size > (matchMedia('(min-width:1101px)').matches ? 1 : 2)) setFit(f => Math.min(f, shown.length) - 1); }); // drop chips until they fit on two lines (one beside the rail)
  const pick = c => { if (!c.add) return setOpen(open === c.label ? '' : c.label); const ok = c.league ? act(addTeam(s, { name: c.label, league: c.league }, ctx.teamKey), `${c.label} added`) : act(addTopic(s, c.label, page), `${c.label} added`); if (ok) setFresh(c.label); };
  const cur = mine.find(c => c.label === open), n = fresh ? sourceCount(fresh, (mine.find(c => c.label === fresh) || {}).league, ctx) : 0;
  return (
    <section className="yt" aria-label="Your topics" data-page={page}>
      <div className="yt-h"><h2>Your topics</h2>{R102_EDITOR && <button type="button" className="hb-l" onClick={() => ctx.edit(sports ? 'teams' : 'topics', page)} aria-label="Edit my hub">Edit</button>}</div>
      {chips.length ? <div className="yt-c" ref={box}>
        {shown.map(c => <button key={(c.add ? '+' : '') + c.label} type="button" className={`yt-chip${c.add ? ' yt-add' : ''}`} aria-expanded={c.add ? undefined : open === c.label} aria-label={c.add ? `Add ${c.label}. ${c.why}` : `${c.label}: sources for this`} onClick={() => pick(c)}><span>{c.add ? '+ ' : ''}{c.label}</span>{c.add && <small>{c.why}</small>}</button>)}
        {(more || all) && <button type="button" className="yt-chip yt-all" aria-expanded={all} onClick={() => { setAll(a => !a); setFit(MAX); }}>{all ? 'Show less' : 'Show all'}</button>}
      </div> : <button type="button" className="hb-l" onClick={() => ctx.edit(sports ? 'teams' : 'topics', page)}>Add a topic for this page</button>}
      {fresh && n > 0 && open !== fresh && <button type="button" className="hb-l" onClick={() => { setOpen(fresh); setFresh(''); }}>{n} suggested source{n === 1 ? '' : 's'} for {fresh}</button>}
      {cur && <SourcesFor key={cur.label} label={cur.label} league={cur.league} ctx={ctx} page={page} act={act}/>}
      {bar}
    </section>
  );
}
// For Me with no match: three topics to add, in the same place, instead of an empty hole.
export function ForMeEmpty({ ctx }) {
  const { act, bar } = useHub(ctx), opened = useOpens(ctx), [done, setDone] = useState([]), first = useRef(null); if (!first.current) first.current = suggestTopics(ctx.get(), null, { opened, trending: nameTopics(ctx.trending, ctx.arts), max: 3 });
  const rows = first.current; if (!rows.length) return <p className="hb-m">No story matches what you follow right now.</p>;
  return <><p className="hb-m">No story matches what you follow right now. Add a topic:</p>{rows.map(r => { const on = done.includes(r.label); return <div key={r.label} className="hb-row"><span className="hb-n">{r.label}<small>{r.why}</small></span><button type="button" className="hb-b" disabled={on} aria-label={`Add ${r.label}`} onClick={() => { if (act(addTopic(ctx.get(), r.label), `${r.label} added`)) setDone(d => [...d, r.label]); }}>{on ? 'Added' : 'Add'}</button>{!on && <button type="button" className="hb-l" aria-label={`Not interested in ${r.label}`} onClick={() => { act(notInterested(ctx.get(), r.label), `${r.label} will not be suggested again`, true); first.current = rows.filter(x => x !== r); }}>Not interested</button>}</div>; })}{bar}</>;
}
