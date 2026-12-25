// R103 — Morning, Full day and Industry, each with its own saved copy and its own time. The list always comes from the
// feeds, with no AI; the paragraph on top is AI. Only the type that opens by default may write one by itself, under the
// same 90-minute rule as before. The others wait for a tap, and switching never makes a call.
import { useEffect, useMemo, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { briefingAutoPlan } from './fiveThings.js';
import { TYPES, MAX_PICKS, defaultType, industries, buildBrief, changedSince, anchorsFor, aiItems, promptFor, cacheOk } from './types.js';
import { runBriefing, noteSkipped } from './run.js';
import { SourcePicker, CategoryPicker } from './Controls.jsx';
import { R104_MAILBOX } from '../hub/flags.js';
import '../customize/CustomizePanel.css';
import './TypedBriefing.css';

const LIST = { morning: '5 things', full: 'Since midnight' }, KEY = t => `briefing_${t}`;
const Bold = ({ text }) => String(text).split(/\*\*([^*]+)\*\*/g).map((s, i) => (i % 2 ? <strong key={i}>{s}</strong> : s));
const Row = ({ a, onRead }) => <li><a href={a.link} target="_blank" rel="noopener noreferrer" onClick={onRead && a.cat !== 'mailbox' ? e => { if (!e.metaKey && !e.ctrlKey) { e.preventDefault(); onRead(a); } } : undefined}>{a.title}</a> <span className="briefing-quick-src">{a.source}{a.label ? ` · ${a.label}` : ''}{a.claim ? ' · Check this claim' : ''}</span></li>;
const ageText = ts => { const m = (Date.now() - ts) / 6e4; return m < 1 ? 'just now' : m < 60 ? `${Math.floor(m)}m ago` : `${Math.floor(m / 60)}h ago`; };

export function TypedBriefing({ arts, excludeCats, CATS, briefingSourceList, allSources, fetchAISummary, loadCat, onRead, ld, sv, hub, setHub, onView }) {
  const cfg = (hub && hub.briefing) || {}, save = p => setHub({ briefing: { ...cfg, ...p } }), today = new Date().toDateString();
  const first = useRef(null); if (!first.current) first.current = defaultType(Date.now(), { pin: cfg.pin, last: ld('briefingLast', '') });
  const [type, setType] = useState(first.current), [edit, setEdit] = useState(false), [ver, setVer] = useState(0), [busy, setBusy] = useState(''), [errs, setErrs] = useState({}), [slow, setSlow] = useState(false), [mail, setMail] = useState(null), tried = useRef(false);
  const own = cfg[type] || {}, picks = (own.picks || []).slice(0, MAX_PICKS), exclude = own.exclude || excludeCats, sources = own.sources && own.sources.length ? own.sources : briefingSourceList();
  const cats = useMemo(() => industries(CATS, R104_MAILBOX), [CATS]), labels = useMemo(() => ({ general: CATS.general.label, ...Object.fromEntries(cats) }), [cats, CATS]);
  const read = t => { const c = ld(KEY(t), null); if (cacheOk(c, t, today, ((cfg[t] || {}).picks || []).slice(0, MAX_PICKS))) return c; const old = t === first.current && t !== 'industry' ? ld('briefingCache', null) : null; return old && !old.type && old.date === today && (old.body || (old.bullets || []).length) ? old : null; }; // `old` = a briefing saved before this update: it still opens
  const saved = useMemo(() => read(type), [type, ver, today, picks.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  const pick = t => { setType(t); setEdit(false); sv('briefingLast', t); };

  useEffect(() => { if (!busy) { setSlow(false); return undefined; } const id = setTimeout(() => setSlow(true), 8000); return () => clearTimeout(id); }, [busy]);
  useEffect(() => { if (type !== 'industry') return; for (const c of picks) if (c === 'mailbox') { if (!mail) import('../mailbox/MailboxPage.jsx').then(async m => { const d = await m.loadMailbox(), f = await import('../mailbox/feeds.js'), r = f.mailRows(d.byUrl, 'all'); setMail([...r.rows, ...r.rest]); }).catch(() => setMail([])); } else if (!(arts[c] || []).length) loadCat(c); }, [type, picks.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  const live = useMemo(() => buildBrief(type, arts, { exclude, picks, mailbox: mail || [], labels, ctx: { keywords: Object.values(ld('kw', {}) || {}).flat(), followedTeams: ld('teams', []) || [] } }), [type, arts, exclude.join(), picks.join(), mail, labels]); // eslint-disable-line react-hooks/exhaustive-deps
  const brief = saved || live, changed = useMemo(() => (type === 'full' && brief.items ? changedSince(brief.items, read('morning')) : null), [type, brief, ver]); // eslint-disable-line react-hooks/exhaustive-deps
  const none = type === 'industry' && !picks.length;

  const generate = async (trigger = 'manual') => {
    if (busy || none) return; const t = type, startedAt = Date.now(), dateStr = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
    if (!live.items.length) { noteSkipped('no-new-stories'); return; }
    setBusy(t); setErrs(e => ({ ...e, [t]: '' }));
    const items = aiItems(t, live, anchorsFor(t, arts, sources, { picks })), prompt = promptFor(t, items), sortMs = Date.now() - startedAt;
    const out = !items.length ? (noteSkipped('headlines-say-it-all'), { body: '', headlinesOnly: true }) : await runBriefing({ type: t, trigger, prompt, items, dateStr, fetchAISummary, startedAt, sortMs, stories: live.items.length });
    if (!out.error) {
      const c = { type: t, date: today, ts: Date.now(), checked: true, body: out.body, headlinesOnly: out.headlinesOnly, groups: live.groups, items: live.items, watch: live.watch, notes: live.notes, picks }; sv(KEY(t), c);
      const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); // Home's "Today's Briefing" box reads this copy as HTML
      if (t === first.current) sv('briefingCache', { type: t, date: today, ts: c.ts, body: esc(out.body), bullets: c.items.slice(0, 5).map(a => esc(a.title)) });
    } else setErrs(e => ({ ...e, [t]: out.error }));
    setBusy(''); setVer(v => v + 1);
  };
  const has = live.items.length > 0; // the feeds may still be on their way when the page opens
  useEffect(() => {
    if (tried.current || type !== first.current || none) return; const c = read(type), plan = briefingAutoPlan({ cache: c && { ...c, body: c.body || 'x' }, today, now: Date.now(), lastAutoAt: Number(ld('briefingAutoAt', 0)) || 0 });
    if (!plan.run) { tried.current = true; noteSkipped(plan.reason); } else if (has) { tried.current = true; sv('briefingAutoAt', Date.now()); generate('auto'); }
  }, [has, type, none]); // eslint-disable-line react-hooks/exhaustive-deps

  const name = type === 'industry' && picks.length ? picks.map(p => labels[p] || p).join(' + ') : TYPES.find(x => x[0] === type)[1], err = errs[type], loading = busy === type, title = `${name} briefing`;
  useEffect(() => { onView({ type, title, body: brief.body || '', items: brief.items || [] }); }, [type, title, brief]); // eslint-disable-line react-hooks/exhaustive-deps
  const src = [...new Set(Object.values(allSources || {}).flat().map(f => f.name))];
  return (
    <section className="briefing-inline tb" data-type={type}>
      <div className="tb-tabs" role="tablist" aria-label="Briefing type">
        {TYPES.map(([k, l]) => <button key={k} type="button" role="tab" id={`tb-${k}`} aria-selected={type === k} aria-controls="tb-panel" className="tb-tab" onClick={() => pick(k)}>{l}</button>)}
        <button type="button" className="tb-tab tb-edit" aria-expanded={edit} onClick={() => setEdit(e => !e)}>{edit ? 'Done' : 'Edit'}</button>
      </div>
      <div id="tb-panel" role="tabpanel" aria-labelledby={`tb-${type}`}>
        {(edit || none) && <div className="tb-form">
          {type === 'industry' ? <><p className="tb-l">Pick one to three industries</p><CategoryPicker cats={cats} on={picks} max={MAX_PICKS} onToggle={(c, yes) => save({ industry: { ...own, picks: yes ? picks.filter(x => x !== c) : [...picks, c] } })}/></>
            : <><p className="tb-l">Sections in this briefing</p><CategoryPicker cats={[['general', CATS.general.label], ...cats.filter(c => c[0] !== 'mailbox')]} on={Object.keys(CATS).filter(c => !exclude.includes(c))} onToggle={(c, yes) => save({ [type]: { ...own, exclude: yes ? [...exclude, c] : exclude.filter(x => x !== c) } })}/></>}
          {edit && <details><summary>Anchor sources</summary><SourcePicker names={src} value={own.sources || []} defaults={briefingSourceList()} onChange={v => save({ [type]: { ...own, sources: v } })}/></details>}
          {edit && <label className="tb-pin"><input type="checkbox" checked={cfg.pin === type} onChange={() => save({ pin: cfg.pin === type ? '' : type })}/> Always open {TYPES.find(x => x[0] === type)[1]} first</label>}
        </div>}
        {!none && <>
          <div className="briefing-inline-head">
            <div className="briefing-inline-label-row"><span className="briefing-inline-label">{name}</span>
              {saved && saved.ts && <span className="briefing-inline-ts"><span className={`briefing-inline-ts-dot ${Date.now() - saved.ts >= 18e5 ? 'stale' : ''}`}/>Briefing generated {ageText(saved.ts)}</span>}</div>
            <button type="button" className="briefing-inline-refresh-btn" onClick={() => generate('manual')} disabled={!!busy || !has}>{loading ? 'Generating…' : saved ? <><RefreshCw size={12} aria-hidden="true"/> Refresh briefing</> : 'Generate briefing'}</button>
          </div>
          {brief.body && <p className="briefing-inline-body"><Bold text={brief.body}/></p>}
          {!brief.items && (brief.bullets || []).length > 0 && <ul className="briefing-inline-bullets">{brief.bullets.map((b, i) => <li key={i}><Bold text={b}/></li>)}</ul>}
          {(brief.items || !saved) && <div className="briefing-quick">
            <div className="briefing-quick-head">{type === 'industry' ? 'Top stories' : LIST[type]}{loading ? (slow ? ' — AI summary still generating…' : '') : err ? ` — ${err}` : ''}{err && !loading && <button type="button" className="sport-retry-inline" onClick={() => generate('manual')}>Retry</button>}</div>
            {brief.headlinesOnly && <p className="briefing-inline-empty" role="status">Headlines only</p>}
            {(brief.groups || []).map(g => <div key={g.cat || 'all'} className="briefing-quick-cat" data-cat={g.cat}>{g.cat && <span className="briefing-quick-label">{labels[g.cat] || g.cat}</span>}<ol className="briefing-quick-list briefing-five">{g.items.map(a => <Row key={a.link} a={a} onRead={onRead}/>)}</ol></div>)}
            {(brief.notes || []).map(n => <p key={n} className="briefing-inline-empty" role="status">{n}</p>)}
          </div>}
          {type === 'industry' && brief.items && brief.items.length > 0 && <div className="briefing-quick" data-tb="watch"><div className="briefing-quick-head">What to watch</div>{(brief.watch || []).length ? <ol className="briefing-quick-list">{brief.watch.map(a => <Row key={a.link} a={a} onRead={onRead}/>)}</ol> : <p className="briefing-inline-empty">No dated event in these stories.</p>}</div>}
          {changed && <div className="briefing-quick" data-tb="changed"><div className="briefing-quick-head">What changed since this morning</div>{changed.length ? <ol className="briefing-quick-list">{changed.map(a => <Row key={a.link} a={a} onRead={onRead}/>)}</ol> : <p className="briefing-inline-empty">Nothing new since the morning briefing.</p>}</div>}
          {type === 'industry' && picks.includes('mailbox') && <p className="briefing-inline-empty">Mailbox Money: the last 7 days. Education and opinion, not financial advice.</p>}
        </>}
      </div>
    </section>
  );
}
