// R105 — Search → "Add a source": only sources in the catalog, each read once before it is saved. Lazy.
import { useState } from 'react';
import { sourcesForQuery } from './catalog.js';
import { testFeed } from './model.js';
export function SearchSources({ q, ctx }) {
  const [msg, setMsg] = useState({}), s = ctx.get(), rows = sourcesForQuery(q, ctx.allFeeds).filter(f => !(s.feeds[f.cat] || []).some(x => x.url === f.url && x.on)); if (!rows.length) return null;
  const add = async f => { setMsg(m => ({ ...m, [f.url]: 'Checking…' })); const t = await testFeed(f.url); if (t.ok) { const now = ctx.get().feeds, list = now[f.cat] || []; ctx.write({ feeds: { ...now, [f.cat]: [...list.filter(x => x.url !== f.url), { ...list.find(x => x.url === f.url), name: f.name, url: f.url, on: true }] } }); ctx.reload(f.cat); } else setMsg(m => ({ ...m, [f.url]: t.why })); };
  return <div className="source-recs"><div className="rail-label" style={{ margin: '20px 0 10px' }}>Add a source for "{q}"</div><div className="source-rec-list">{rows.map(f => <button key={f.url} type="button" className="source-rec-btn" onClick={() => add(f)}>+ Add {f.name}{msg[f.url] ? `: ${msg[f.url]}` : ''}</button>)}</div></div>;
}
