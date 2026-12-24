// R106 — "Paste a link, get the summary": the box on top of Voices, and the same card in place on a voice's post.
import { useEffect, useRef, useState } from 'react';
import { summarize, linkKind, recent, matters, asText } from './client.js';
import { xHidden } from './xstate.js';
import { registerSpeakable } from '../listen/registry.js';
import { ListenButton } from '../listen/ListenStub.jsx';
import { ShareControl } from '../share/ShareControl.jsx';
import './LinkBox.css';

const WAIT = { youtube: 'Watching the video. This can take a minute or two', x: 'Reading the post', article: 'Reading the article', text: 'Reading' };
export function SummaryCard({ card: c, ctx = {}, busy, onFull, onText }) {
  const [paste, setPaste] = useState(''), id = 'link:' + c.key, why = c.ok ? matters(c, ctx.interests) : [], item = c.url && { title: c.title || c.gist, link: c.url, source: c.by || 'Saved link', desc: c.gist, pubDate: new Date(c.at || Date.now()).toISOString(), cat: 'general' }, saved = item && ctx.isSaved && ctx.isSaved(item);
  useEffect(() => (c.ok ? registerSpeakable(id, c.title || 'Summary', 'module', () => ({ title: c.title || 'Summary', items: [c.gist, ...c.points].map((text, i) => ({ id: `${id}:${i}`, kind: 'summary', text })) })) : undefined), [id, c]);
  const canFull = onFull && c.kind === 'x' && c.full && !xHidden();
  return (
    <div className="lk-card" data-kind={c.kind} role="group" aria-label="AI summary">
      {(c.title || c.by) && <p className="lk-head">{c.title && <b>{c.title}</b>}{c.by && c.by !== c.title && <span>{c.by}</span>}</p>}
      {c.ok ? <>
        <p className="lk-gist">{c.gist}</p>
        {c.points.length > 0 && <ul>{c.points.map((p, i) => <li key={i}>{p}</li>)}</ul>}
        {why.length > 0 && <p className="lk-why"><b>Why it matters to you:</b> it names {why.join(', ')}, which you follow.</p>}
        <p className="vp-note">AI summary{c.via ? ` by ${c.via}` : ''}. Read: {c.read}.</p>
      </> : <p className="vp-note" role="alert">{c.error || 'That could not be read.'}</p>}
      <div className="vp-acts">
        {canFull && <button type="button" className="vp-btn" disabled={busy} onClick={onFull}>{busy ? 'Reading…' : 'Read the full post'}</button>}
        {c.url && <a className="vp-btn" href={c.url} target="_blank" rel="noreferrer">Open original</a>}
        {c.ok && <ListenButton target={id}/>}
        {c.ok && item && ctx.onSave && <button type="button" className="vp-btn" aria-pressed={!!saved} onClick={() => ctx.onSave(item)}>{saved ? 'Saved' : 'Save'}</button>}
        {c.ok && <ShareControl title={c.title || 'Summary'} url={c.url || ''} text={asText(c)} label="Share this summary"/>}
      </div>
      {!c.ok && c.paste && onText && <form className="vp-import" onSubmit={e => { e.preventDefault(); if (paste.trim()) onText(paste.trim()); }}>
        <label className="vp-note" htmlFor={id}>{c.paste === 'transcript' ? 'Paste the transcript' : 'Paste the text'}</label>
        <textarea id={id} className="vp-textarea" rows={4} value={paste} onChange={e => setPaste(e.target.value)}/>
        <button type="submit" className="vp-btn" disabled={busy || !paste.trim()}>{busy ? 'Reading…' : 'Summarize the text'}</button>
      </form>}
    </div>
  );
}
function useSummary() {
  const [card, setCard] = useState(null), [busy, setBusy] = useState(''), run = useRef(0), alive = useRef(true); useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const go = async (input, opts) => { const n = ++run.current; setBusy(WAIT[linkKind(input).kind] || 'Reading'); const c = await summarize(input, opts).catch(() => ({ ok: false, error: 'That could not be read.', key: 'e' })); if (alive.current && n === run.current) { setCard(old => (opts && opts.full && !c.ok && old && old.ok ? { ...old, full: false, note: c.error } : c)); setBusy(''); } };
  return { card, busy, go, clear: () => { run.current++; setCard(null); setBusy(''); } };
}
const Card = ({ s, input, known, ctx }) => s.card && <><SummaryCard card={s.card} ctx={ctx} busy={!!s.busy} onFull={() => s.go(input, { full: true, handle: s.card.handle, ...known })} onText={text => s.go(input, { text, ...known })}/>{s.card.note && <p className="vp-note" role="alert">{s.card.note}</p>}</>;

export function LinkBox({ ctx }) {
  const [v, setV] = useState(''), [asked, setAsked] = useState(''), s = useSummary(), k = linkKind(v).kind, [old, setOld] = useState(null);
  const paste = async () => { try { const t = await navigator.clipboard.readText(); if (t) setV(t); } catch { /* the phone said no: a long press still pastes */ } const e = document.getElementById('lk-in'); if (e) e.focus(); };
  const go = () => { setAsked(v); s.go(v); };
  return (
    <section className="lk" aria-label="Paste a link">
      <label className="lk-l" htmlFor="lk-in">Paste a link or text</label>
      <textarea id="lk-in" className="vp-textarea" rows={2} value={v} onChange={e => setV(e.target.value)} placeholder="YouTube, X or article link, or any text" autoCapitalize="off" autoCorrect="off" spellCheck={false}/>
      {(k === 'linkedin' || k === 'instagram') && <p className="vp-note" role="status">Paste the post’s text. We never open {k === 'linkedin' ? 'LinkedIn' : 'Instagram'}.</p>}
      <div className="vp-acts"><button type="button" className="vp-btn" onClick={paste}>Paste</button><button type="button" className="vp-btn lk-go" disabled={!v.trim() || !!s.busy} onClick={go}>Summarize</button>{(v || s.card) && <button type="button" className="vp-btn" onClick={() => { setV(''); s.clear(); }}>Clear</button>}<button type="button" className="vp-btn" aria-expanded={!!old} onClick={() => setOld(o => (o ? null : recent()))}>Last summaries</button></div>
      {s.busy && <p className="vp-note lk-busy" role="status">{s.busy}…</p>}
      <Card s={s} input={asked} ctx={ctx}/>
      {old && (old.length ? old.map(c => <SummaryCard key={c.key} card={c} ctx={ctx}/>) : <p className="vp-note">No summaries on this device yet.</p>)}
    </section>
  );
}
export function PostSummary({ p, ctx }) {
  const s = useSummary(), k = linkKind(p.link).kind, known = { title: p.title, by: p.voice }, closed = k === 'linkedin' || k === 'instagram';
  if (s.busy && !s.card) return <p className="vp-note" role="status">{s.busy}… <button type="button" className="vp-btn" onClick={s.clear}>Cancel</button></p>;
  return <>{s.card ? <button type="button" className="vp-btn" aria-expanded="true" onClick={s.clear}>Hide summary</button> : <button type="button" className="vp-btn" aria-label={`${closed ? 'Paste the text of' : 'Summarize'}: ${p.title}`} onClick={() => s.go(p.link, known)}>{closed ? 'Paste the text' : 'Summarize'}</button>}<Card s={s} input={p.link} known={known} ctx={ctx}/></>;
}
