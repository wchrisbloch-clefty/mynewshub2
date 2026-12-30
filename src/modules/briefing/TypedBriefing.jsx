// R103 — Morning, Full day and Industry, each with its own saved copy and its own time. The list always comes from the
// feeds, with no AI; the paragraph on top is AI. Only the type that opens by default may write one by itself, under the
// same 90-minute rule as before. The others wait for a tap, and switching never makes a call.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { briefingAutoPlan } from './fiveThings.js';
import { TYPES, MAX_PICKS, defaultType, industries, buildBriefGen, boxItems, changedSince, anchorsFor, aiItems, promptFor, cacheOk } from './types.js';
import { runBriefing, noteSkipped } from './run.js';
import { gather, withLate, relist, fiveMoved, MOVED, GATHER_MS } from './wait.js'; // R115
import { EDITOR_ON, adopt } from '../editor/labels.js'; // R123
import { feedCounts, onFeedsIn } from '../feed-fetch/feeds-in.js';
import { useSlicedMemo } from '../perf/useSliced.js';
import { SourcePicker, CategoryPicker } from './Controls.jsx';
import { R104_MAILBOX } from '../hub/flags.js';
import '../customize/CustomizePanel.css';
import './TypedBriefing.css';

const EMPTY = { items: [], groups: [], watch: [], notes: [] };
const LIST = { morning: '5 things', full: 'Since midnight' }, KEY = t => `briefing_${t}`;
const Bold = ({ text }) => String(text).split(/\*\*([^*]+)\*\*/g).map((s, i) => (i % 2 ? <strong key={i}>{s}</strong> : s));
// R134: without a paragraph, each story has one line from its own feed
const oneLine = d => (/^.{40,}?[.!?](?=\s+[A-Z"“])/.exec(d) || [d])[0];
const Row = ({ a, onRead, say }) => <li><a href={a.link} target="_blank" rel="noopener noreferrer" onClick={onRead && a.cat !== 'mailbox' ? e => { if (!e.metaKey && !e.ctrlKey) { e.preventDefault(); onRead(a); } } : undefined}>{a.title}</a> <span className="briefing-quick-src">{a.source}{a.label ? ` · ${a.label}` : ''}{a.claim ? ' · Check this claim' : ''}</span>{say && a.desc ? <span className="tb-say">{oneLine(a.desc)}</span> : null}</li>;
const ageText = ts => { const m = (Date.now() - ts) / 6e4; return m < 1 ? 'just now' : m < 60 ? `${Math.floor(m)}m ago` : `${Math.floor(m / 60)}h ago`; };

// R162 — the box keeps room for a two-sentence paragraph, no more. A longer one that arrives while the list is on screen is cut at
// that height with "Show all", so the list never moves under the reader. `room` = the height already on screen when a refresh began.
export const SNUG = true;
function Room({ body, wait, room }) {
  const box = useRef(null), text = useRef(null), [cut, setCut] = useState(false);
  const over = () => { const b = box.current, p = text.current; return !!p && p.scrollHeight + parseFloat(getComputedStyle(b).paddingTop) > parseFloat(getComputedStyle(b).minHeight) + 1; };
  useLayoutEffect(() => {
    if (!body) { setCut(false); return undefined; }
    const b = box.current.getBoundingClientRect(); setCut(over() && b.top + parseFloat(getComputedStyle(box.current).minHeight) < window.innerHeight);
    const fit = () => setCut(c => c && over()); window.addEventListener('resize', fit); return () => window.removeEventListener('resize', fit);
  }, [body]); // eslint-disable-line react-hooks/exhaustive-deps
  return <div ref={box} className={`tb-hold tb-snug${cut ? ' tb-cut' : ''}`} style={room ? { minHeight: room, '--room': `${room}px` } : undefined}>
    {body ? <p key="text" ref={text} className="briefing-inline-body"><Bold text={body}/></p> : <p key="wait" className="briefing-inline-empty" role="status">{wait}</p>}
    {cut && <button type="button" className="tb-all" aria-expanded="false" onClick={() => setCut(false)}>Show all</button>}
  </div>;
}

export function TypedBriefing({ arts, excludeCats, CATS, briefingSourceList, allSources, fetchAISummary, loadCat, loading: feedsBusy, late, kw, teams, onRead, ld, sv, hub, setHub, onView }) {
  const cfg = (hub && hub.briefing) || {}, save = p => setHub({ briefing: { ...cfg, ...p } }), today = new Date().toDateString();
  const first = useRef(null); if (!first.current) first.current = defaultType(Date.now(), { pin: cfg.pin, last: ld('briefingLast', '') });
  const [type, setType] = useState(first.current), [edit, setEdit] = useState(false), [ver, setVer] = useState(0), [busy, setBusy] = useState(''), [errs, setErrs] = useState({}), [slow, setSlow] = useState(false), [mail, setMail] = useState(null), tried = useRef(false), room = useRef({}), panel = useRef(null);
  const own = cfg[type] || {}, picks = (own.picks || []).slice(0, MAX_PICKS), exclude = own.exclude || excludeCats, sources = own.sources && own.sources.length ? own.sources : briefingSourceList();
  const cats = useMemo(() => industries(CATS, R104_MAILBOX), [CATS]), labels = useMemo(() => ({ general: CATS.general.label, ...Object.fromEntries(cats) }), [cats, CATS]);
  const read = t => { const c = ld(KEY(t), null); if (cacheOk(c, t, today, ((cfg[t] || {}).picks || []).slice(0, MAX_PICKS))) return c; const old = t === first.current && t !== 'industry' ? ld('briefingCache', null) : null; return old && !old.type && old.date === today && (old.body || (old.bullets || []).length) ? old : null; }; // `old` = a briefing saved before this update: it still opens
  const saved = useMemo(() => read(type), [type, ver, today, picks.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  const pick = t => { if (SNUG) { held.current[t] = false; room.current[t] = 0; } setType(t); setEdit(false); sv('briefingLast', t); };

  useEffect(() => { if (!busy) { setSlow(false); return undefined; } const id = setTimeout(() => setSlow(true), 8000); return () => clearTimeout(id); }, [busy]);
  useEffect(() => { if (type !== 'industry') return; for (const c of picks) if (c === 'mailbox') { if (!mail) import('../mailbox/MailboxPage.jsx').then(async m => { const d = await m.loadMailbox(), f = await import('../mailbox/feeds.js'), r = f.mailRows(d.byUrl, 'all'); setMail([...r.rows, ...r.rest]); }).catch(() => setMail([])); } else if (!(arts[c] || []).length) loadCat(c); }, [type, picks.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  // R115: the list is worked out again as feeds arrive (in slices, off the render path); it is CHOSEN once they are in.
  const [, tick] = useState(0), t0 = useRef(Date.now()), ck = `${type}|${type === 'industry' ? picks.join() : ''}`, chosen = useRef({}), redone = useRef({}), held = useRef({}), [ed, setEd] = useState(EDITOR_ON ? 0 : 2);
  useEffect(() => { const on = () => tick(n => n + 1), off = onFeedsIn(on), id = setTimeout(on, GATHER_MS + 20); return () => { off(); clearTimeout(id); }; }, []);
  const all = useMemo(() => withLate(arts, late), [arts, late]), exKey = exclude.join(), pickKey = picks.join();
  const made = useSlicedMemo(function* () { return { of: all, ed, brief: yield* buildBriefGen(type, all, { exclude, picks, mailbox: mail || [], labels, ctx: { kw, teams, keywords: Object.values(kw || {}).flat(), followedTeams: teams || [] } }) }; }, [type, all, exKey, pickKey, mail, labels, kw, teams, ed], { label: 'briefing', resetKey: `${type}|${exKey}|${pickKey}` });
  const live = made ? made.brief : EMPTY, g = gather({ cats: type === 'industry' ? picks.filter(c => c !== 'mailbox') : Object.keys(CATS).filter(c => !exclude.includes(c)), counts: feedCounts(), loading: feedsBusy, waitedMs: Date.now() - t0.current }), current = !!made && made.of === all && made.ed === ed;
  // R123: the news is in. Up to six more seconds for the AI editor's labels, then the list is chosen with or without them.
  useEffect(() => { if (ed || !g.ready || !current) return; setEd(1); const next = () => { adopt(); setEd(2); }; import('../editor/run.js').then(m => m.judgeSoon(all, { first: live.items, cats: Object.keys(CATS).filter(c => !exclude.includes(c)) })).then(next, next); }, [ed, g.ready, current]); // eslint-disable-line react-hooks/exhaustive-deps
  if (g.ready && ed > 1 && current && !chosen.current[ck]) chosen.current[ck] = { in: g.in, of: g.of, all: g.all, waitedMs: Date.now() - t0.current };
  const ready = !!chosen.current[ck], report = p => { if (typeof window !== 'undefined' && window.__dbg) window.__dbg.briefingGather = { ...(window.__dbg.briefingGather || {}), ...p }; };
  useEffect(() => { if (ready) report({ type, list: chosen.current[ck], homeTopNotInFive: live.missed || null }); }, [ready, type, live]); // eslint-disable-line react-hooks/exhaustive-deps
  const brief = saved || live, changed = useMemo(() => (type === 'full' && brief.items ? changedSince(brief.items, read('morning')) : null), [type, brief, ver]); // eslint-disable-line react-hooks/exhaustive-deps
  const none = type === 'industry' && !picks.length;

  const keep = c => { // one copy, one set of stories: the paragraph and the list are saved together
    sv(KEY(c.type), c); const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); // Home's "Today's Briefing" box reads this copy as HTML
    // R116.5: before noon the box shows the Morning five; after it, the five highest-ranked of the briefing that opens by itself
    const am = new Date().getHours() < 12, box = am && c.type !== 'morning' ? cacheOk(ld(KEY('morning'), null), 'morning', today) : false;
    if ((c.type === first.current && !box) || (am && c.type === 'morning')) sv('briefingCache', { type: c.type, date: today, ts: c.ts, body: esc(c.body), bullets: boxItems(c).map(a => esc(a.title)) });
  };
  const generate = async (trigger = 'manual') => {
    if (busy || none || !ready || !current) return; const t = type, at = { in: g.in, of: g.of, all: g.all, trigger }, startedAt = Date.now(), dateStr = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
    if (!live.items.length) { noteSkipped('no-new-stories'); return; }
    report({ ai: at });
    if (SNUG && saved && saved.body) { const h = panel.current.querySelector('.briefing-inline-head'), q = panel.current.querySelector('.briefing-quick'); if (h && q) room.current[t] = Math.round(q.getBoundingClientRect().top - h.getBoundingClientRect().bottom - parseFloat(getComputedStyle(h).marginBottom)) - 10; }
    setBusy(t); setErrs(e => ({ ...e, [t]: '' }));
    const items = aiItems(t, live, anchorsFor(t, all, sources, { picks })), prompt = promptFor(t, items), sortMs = Date.now() - startedAt;
    const out = !items.length ? (noteSkipped('headlines-say-it-all'), { body: '', headlinesOnly: true }) : await runBriefing({ type: t, trigger, prompt, items, dateStr, fetchAISummary, startedAt, sortMs, stories: live.items.length });
    if (!out.error) {
      keep({ type: t, date: today, ts: Date.now(), checked: true, partial: !at.all, sources: [at.in, at.of], body: out.body, lines: out.lines, headlinesOnly: out.headlinesOnly, groups: live.groups, items: live.items, watch: live.watch, notes: live.notes, picks });
    } else setErrs(e => ({ ...e, [t]: out.error }));
    setBusy(''); setVer(v => v + 1);
  };
  const has = ready && current && live.items.length > 0;
  useEffect(() => {
    if (tried.current || type !== first.current || none) return; const c = read(type), plan = briefingAutoPlan({ cache: c && { ...c, body: c.body || 'x' }, today, now: Date.now(), lastAutoAt: Number(ld('briefingAutoAt', 0)) || 0 });
    if (!plan.run) { tried.current = true; noteSkipped(plan.reason); } else if (has) { tried.current = true; sv('briefingAutoAt', Date.now()); generate('auto'); }
  }, [has, type, none]); // eslint-disable-line react-hooks/exhaustive-deps
  // Written from what had arrived after 12 s, and now the rest is in: the list is chosen again without AI. Two or more of
  // the five changed → the AI writes it once more, once.
  useEffect(() => {
    if (busy || !saved || !saved.partial || saved.type !== type || !g.all || !current || !live.items.length) return;
    const moved = fiveMoved(saved.items || [], live.items); report({ redo: { moved, in: g.in, of: g.of } }); keep(relist(saved, live, type)); setVer(v => v + 1);
    if (moved >= MOVED && !redone.current[type]) { redone.current[type] = true; generate('rest-arrived'); }
  }, [busy, saved, g.all, current, live, type]); // eslint-disable-line react-hooks/exhaustive-deps

  const name = type === 'industry' && picks.length ? picks.map(p => labels[p] || p).join(' + ') : TYPES.find(x => x[0] === type)[1], err = errs[type], loading = busy === type, title = `${name} briefing`;
  useEffect(() => { onView({ type, title, body: brief.body || '', items: brief.items || [], ready: ready || !!saved }); }, [type, title, brief, ready, !!saved]); // eslint-disable-line react-hooks/exhaustive-deps
  // The paragraph's place is kept from the start, so the list never jumps when it arrives.
  const coming = !saved && type === first.current && !err && (!tried.current || loading); if (coming || loading) held.current[type] = true; else if (err || brief.headlinesOnly) held.current[type] = false;
  const listKey = (brief.items || []).map(a => a.link).join('|');
  const src = [...new Set(Object.values(allSources || {}).flat().map(f => f.name))];
  return (
    <section className="briefing-inline tb" data-type={type}>
      <div className="tb-tabs" role="tablist" aria-label="Briefing type">
        {TYPES.map(([k, l]) => <button key={k} type="button" role="tab" id={`tb-${k}`} aria-selected={type === k} aria-controls="tb-panel" className="tb-tab" onClick={() => pick(k)}>{l}</button>)}
        <button type="button" className="tb-tab tb-edit" aria-expanded={edit} onClick={() => setEdit(e => !e)}>{edit ? 'Done' : 'Edit'}</button>
      </div>
      <div id="tb-panel" ref={panel} role="tabpanel" aria-labelledby={`tb-${type}`}>
        {(edit || none) && <div className="tb-form">
          {type === 'industry' ? <><p className="tb-l">Pick one to three industries</p><CategoryPicker cats={cats} on={picks} max={MAX_PICKS} onToggle={(c, yes) => save({ industry: { ...own, picks: yes ? picks.filter(x => x !== c) : [...picks, c] } })}/></>
            : <><p className="tb-l">Sections in this briefing</p><CategoryPicker cats={[['general', CATS.general.label], ...cats.filter(c => c[0] !== 'mailbox')]} on={Object.keys(CATS).filter(c => !exclude.includes(c))} onToggle={(c, yes) => save({ [type]: { ...own, exclude: yes ? [...exclude, c] : exclude.filter(x => x !== c) } })}/></>}
          {edit && <details><summary>Anchor sources</summary><SourcePicker names={src} value={own.sources || []} defaults={briefingSourceList()} onChange={v => save({ [type]: { ...own, sources: v } })}/></details>}
          {edit && <label className="tb-pin"><input type="checkbox" checked={cfg.pin === type} onChange={() => save({ pin: cfg.pin === type ? '' : type })}/> Always open {TYPES.find(x => x[0] === type)[1]} first</label>}
        </div>}
        {!none && <>
          <div className="briefing-inline-head">
            <div className="briefing-inline-label-row"><span className="briefing-inline-label">{name}</span>
              {saved && saved.ts && <span className="briefing-inline-ts"><span className={`briefing-inline-ts-dot ${Date.now() - saved.ts >= 18e5 ? 'stale' : ''}`}/><span><span className="tb-wide">Briefing </span>generated {ageText(saved.ts)}</span></span>}{!saved && held.current[type] && <span className="briefing-inline-ts">not written yet</span>}</div>
            <button type="button" className="briefing-inline-refresh-btn" onClick={() => generate('manual')} disabled={!!busy || !has}>{loading ? 'Generating…' : saved ? <><RefreshCw size={12} aria-hidden="true"/> Refresh briefing</> : 'Generate briefing'}</button>
          </div>
          {held.current[type] && SNUG ? <Room key={type} body={brief.body} room={room.current[type]} wait={ready ? 'Writing the summary...' : 'Gathering the news...'}/> : held.current[type] ? <div className="tb-hold">{brief.body ? <p className="briefing-inline-body"><Bold text={brief.body}/></p> : <p className="briefing-inline-empty" role="status">{ready ? 'Writing the summary...' : 'Gathering the news...'}</p>}</div> : brief.body && <p className="briefing-inline-body"><Bold text={brief.body}/></p>}
          {!brief.items && (brief.bullets || []).length > 0 && <ul className="briefing-inline-bullets">{brief.bullets.map((b, i) => <li key={i}><Bold text={b}/></li>)}</ul>}
          {(brief.items || !saved) && <div className="briefing-quick">
            <div className="briefing-quick-head">{type === 'industry' ? 'Top stories' : LIST[type]}{!saved && !ready && !held.current[type] ? ' — Gathering the news...' : loading ? (slow ? ' — AI summary still generating…' : '') : err ? ` — ${err}` : ''}{err && !loading && <button type="button" className="sport-retry-inline" onClick={() => generate('manual')}>Retry</button>}</div>
            <div key={listKey} className={!saved && !ready ? 'tb-gather' : undefined}>{(brief.groups || []).map(g => <div key={g.cat || 'all'} className="briefing-quick-cat" data-cat={g.cat}>{g.cat && <span className="briefing-quick-label">{labels[g.cat] || g.cat}</span>}<ol className="briefing-quick-list briefing-five">{g.items.map(a => <Row key={a.link} a={a} onRead={onRead} say={brief.headlinesOnly}/>)}</ol></div>)}</div>
            {(saved || ready ? brief.notes || [] : []).map(n => <p key={n} className="briefing-inline-empty" role="status">{n}</p>)}
          </div>}
          {type === 'industry' && brief.items && brief.items.length > 0 && <div className="briefing-quick" data-tb="watch"><div className="briefing-quick-head">What to watch</div>{(brief.watch || []).length ? <ol className="briefing-quick-list">{brief.watch.map(a => <Row key={a.link} a={a} onRead={onRead}/>)}</ol> : <p className="briefing-inline-empty">No dated event in these stories.</p>}</div>}
          {changed && <div className="briefing-quick" data-tb="changed"><div className="briefing-quick-head">What changed since this morning</div>{changed.length ? <ol className="briefing-quick-list">{changed.map(a => <Row key={a.link} a={a} onRead={onRead}/>)}</ol> : <p className="briefing-inline-empty">Nothing new since the morning briefing.</p>}</div>}
          {type === 'industry' && picks.includes('mailbox') && <p className="briefing-inline-empty">Mailbox Money: the last 7 days. Education and opinion, not financial advice.</p>}
        </>}
      </div>
    </section>
  );
}
