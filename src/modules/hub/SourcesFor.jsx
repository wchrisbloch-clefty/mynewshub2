// R105 — "Sources for this", one component for the "Your topics" block and for Edit my hub: what is in use, what the app
// suggests, and "Add your own". Nothing is saved before one real read of the feed says it works.
import { useState } from 'react';
import { known, pageOf, suggestedSources, isMailTopic, norm, PAGES } from './catalog.js';
import { sourcesOf, attach, detach, testFeed } from './model.js';

const pageName = c => (PAGES.find(p => p[0] === c) || [0, c === 'finance' ? 'Markets' : c])[1];
export function SourcesFor({ label, league, ctx, page, act }) {
  const s = ctx.get(), used = sourcesOf(s, label), clear = pageOf(label, s.hub.tc) || (league ? 'sports' : ''), mail = isMailTopic(label), sug = suggestedSources(label, ctx.allFeeds, league).filter(f => !used.some(u => u.url === f.url));
  const [own, setOwn] = useState(false), [name, setName] = useState(''), [url, setUrl] = useState(''), [cat, setCat] = useState(''), [busy, setBusy] = useState(''), [msg, setMsg] = useState('');
  const add = async (f, to) => {
    setBusy(f.name); setMsg(`Checking ${f.name}…`); const t = await testFeed(f.url); setBusy('');
    if (!t.ok) { setMsg(`Not added. ${f.name}: ${t.why}`); return false; }
    const p = attach(ctx.get(), label, { ...f, url: f.own ? t.url : f.url }, to); if (!p) { setMsg(`${f.name} is already on this topic.`); return false; }
    act(p, `${f.name} added to ${label}`); if (p.feeds) ctx.reload(to || f.cat); setMsg(`${f.name} works: ${t.n} stories. Added.`); return true;
  };
  const submit = async e => {
    e.preventDefault(); const n = name.trim(), to = mail ? 'business' : clear || cat; if (!n || !url.trim()) return setMsg('Give it a name and its feed address.'); if (!to) return setMsg('Pick the page its stories belong on.');
    if (known(ctx.get().feeds).has(n)) return setMsg(`The app already has a source called ${n}. Use another name.`);
    if (await add({ name: n, url: url.trim(), cat: to, own: true }, to)) { setName(''); setUrl(''); setOwn(false); }
  };
  return (
    <div className="hb-src" role="group" aria-label={`Sources for ${label}`}>
      <p className="hb-h">Sources for {label}</p>
      {used.length ? used.map(u => <div key={u.url} className="hb-row"><span className="hb-n">{u.name}<small>{u.mailbox ? 'Shows in Mailbox Money' : `Shows in For Me and ${pageName(u.cat)}`}</small></span><button type="button" className="hb-b" aria-label={`Remove ${u.name} from ${label}`} onClick={() => { act(detach(ctx.get(), label, u.url), `${u.name} removed from ${label}`); setMsg(''); }}>Remove</button></div>) : <p className="hb-m">None yet. This topic finds stories by its name.</p>}
      {sug.map(f => <div key={f.url} className="hb-row"><span className="hb-n">{f.name}<small>{f.label || 'Suggested'}</small></span><button type="button" className="hb-b" disabled={!!busy} aria-label={`Add ${f.name} to ${label}`} onClick={() => add(f)}>{busy === f.name ? 'Checking…' : 'Add'}</button></div>)}
      {own ? <form className="hb-own" onSubmit={submit}>
        <input className="cp-input" aria-label="Source name" placeholder="Name" value={name} onChange={e => setName(e.target.value)}/>
        <input className="cp-input" aria-label="Feed address" placeholder="Feed address (https://…)" inputMode="url" autoCapitalize="none" value={url} onChange={e => setUrl(e.target.value)}/>
        {!clear && !mail && <select className="cp-input" aria-label="Page for its stories" value={cat || (page !== 'general' ? page || '' : '')} onChange={e => setCat(e.target.value)}><option value="">Which page do its stories belong on?</option>{PAGES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>}
        <button className="hb-b" disabled={!!busy}>{busy ? 'Checking…' : 'Check and add'}</button>
      </form> : <button type="button" className="hb-l" onClick={() => setOwn(true)}>Add your own</button>}
      <p className="hb-m" role="status">{msg}</p>
    </div>
  );
}
export const sourceCount = (label, league, ctx) => suggestedSources(label, ctx.allFeeds, league).filter(f => !sourcesOf(ctx.get(), label).some(u => norm(u.name) === norm(f.name))).length;
