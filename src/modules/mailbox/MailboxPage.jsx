// R104 — Business & Markets → Mailbox Money. Reads its eight feeds itself, only when this page is open; nothing it reads
// is ever handed to the rest of the app. Text rows, no pictures.
import { useEffect, useState } from 'react';
import { LANES, WINDOW_DAYS, mailRows, withOwn } from './feeds.js';
import './MailboxPage.css';

const KEY = 'v26_mailbox', FRESH = 30 * 6e4, STEP = 20;
const ago = d => { const h = Math.max(1, Math.round((Date.now() - new Date(d)) / 36e5)); return h < 24 ? `${h}h` : `${Math.round(h / 24)}d`; };
let mem = null, busy = null;
const cached = () => { if (!mem) try { mem = JSON.parse(localStorage.getItem(KEY)); } catch { /* private mode */ } return mem; };
const feedList = () => { try { return withOwn(JSON.parse(localStorage.getItem('v26_hub')).src); } catch { return withOwn(); } };
// One request for all eight (and a second only if CB added more than four of his own). A feed that fails keeps its last good copy.
export function loadMailbox(force) {
  const old = cached(), feeds = feedList(), tried = (old && old.tried) || []; if (!force && old && Date.now() - old.at < FRESH && feeds.slice(8).every(f => tried.includes(f.url))) return Promise.resolve(old);
  return (busy = busy || (async () => {
    const byUrl = { ...(old && old.byUrl) }, failed = [];
    try {
      const parts = []; for (let i = 0; i < feeds.length; i += 12) parts.push(feeds.slice(i, i + 12).map(f => f.url));
      const got = new Map((await Promise.all(parts.map(async urls => { const r = await fetch('/api/feed', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ urls }), signal: AbortSignal.timeout(15000) }); if (!r.ok) throw new Error(`HTTP ${r.status}`); return (await r.json()).results || []; }))).flat().map(x => [x.url, x.items || []]));
      for (const f of feeds) { const it = got.get(f.url); if (it && it.length) byUrl[f.url] = it.map(({ title, link, pubDate, desc }) => ({ title, link, pubDate, desc: String(desc || '').slice(0, 300) })); else failed.push(f.name); }
    } catch { failed.push(...feeds.map(f => f.name)); }
    mem = { at: failed.length === feeds.length ? 0 : Date.now(), byUrl, failed, tried: feeds.map(f => f.url) };
    try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch { /* full or private */ }
    return mem;
  })().finally(() => { busy = null; }));
}

export function MailboxPage({ onRead }) {
  const [data, setData] = useState(cached), [lane, setLane] = useState('all'), [n, setN] = useState(STEP), [wait, setWait] = useState(false), [all, setAll] = useState(false);
  const load = f => { setWait(true); loadMailbox(f).then(d => { setData({ ...d }); setWait(false); }); };
  useEffect(() => load(), []); // eslint-disable-line react-hooks/exhaustive-deps
  const { rows: mixed, rest } = data ? mailRows(data.byUrl, lane, Date.now(), feedList()) : { rows: [], rest: [] }, rows = all ? [...mixed, ...rest] : mixed, failed = (data && data.failed) || [];
  return (
    <section className="mbx" aria-label="Mailbox Money" data-no-swipe>
      <h1 className="mbx-h">Mailbox Money</h1>
      <p className="mbx-note">Education and opinion, not financial advice.</p>
      <div className="mbx-lanes" role="group" aria-label="Mailbox Money filter">{LANES.map(([k, l]) => <button key={k} type="button" className="mbx-lane" aria-pressed={lane === k} onClick={() => { setLane(k); setN(STEP); setAll(false); }}>{l}</button>)}</div>
      {!rows.length && (wait || !data ? <div className="mbx-wait" aria-busy="true" aria-label="Loading">{[0, 1, 2, 3, 4, 5].map(i => <div key={i}/>)}</div>
        : <p className="mbx-note" role="status">{failed.length ? 'These sources did not answer.' : `Nothing in the last ${WINDOW_DAYS} days.`} <button type="button" className="mbx-lane" onClick={() => load(true)}>Try again</button></p>)}
      {rows.slice(0, n).map(a => {
        const out = !!a.kind, body = <><span className="mbx-title">{a.title}</span><span className="mbx-meta"><b>{a.source}</b>{a.kind && <span>{a.kind}</span>}<span>{ago(a.pubDate)}</span>{a.label && <span className="mbx-label">{a.label}</span>}{a.claim && <span className="mbx-claim">Check this claim</span>}</span></>;
        return out ? <a key={a.link} className="mbx-row" href={a.link} target="_blank" rel="noreferrer">{body}</a> : <button key={a.link} type="button" className="mbx-row" onClick={() => onRead(a)}>{body}</button>;
      })}
      {rows.length > n && <button type="button" className="mbx-lane mbx-more" onClick={() => setN(n + STEP)}>Show {Math.min(STEP, rows.length - n)} more</button>}
      {rows.length <= n && !all && rest.length > 0 && <button type="button" className="mbx-lane mbx-more" onClick={() => { setAll(true); setN(n + STEP); }}>Show {rest.length} more from {rest[0].source}</button>}
      {rows.length > 0 && failed.length > 0 && <p className="mbx-note">Not read just now: {failed.join(', ')}.</p>}
    </section>
  );
}
