// R167 — "Today", the full picture (/stateofplay): News first, then the pages in the order of the menu. Three stories each, every
// one with one sentence from its feed, no story twice. Under it, Trending. It is drawn once, when the pages have answered.
import { useEffect, useRef, useState } from 'react';
import { registerSpeakable } from '../listen/registry.js';
import { ListenButton } from '../listen/ListenStub.jsx';
import { runSliced } from '../perf/sliced.js';
import { pagesGen, LABEL, ROWS, ageOf, feedsOf } from './pick.js';
import './glance.css';
const ALL = ['general', ...ROWS], WAIT_MS = 12e3;

export function FullPage({ arts, lastUpdated = {}, loading = {}, onRead, onPage, trending, ctx }) {
  const [out, setOut] = useState(null), [over, setOver] = useState(false), rowsRef = useRef(null); rowsRef.current = out;
  const ready = over || ALL.every(p => feedsOf(p).some(c => (arts[c] || []).length || lastUpdated[c]) && !feedsOf(p).some(c => loading[c] && !(arts[c] || []).length)), stamp = ALL.map(p => lastUpdated[p] || 0).join();
  useEffect(() => { const id = setTimeout(() => setOver(true), WAIT_MS); return () => clearTimeout(id); }, []);
  const at = useRef(''); // what is read stands still: it is made again only while a page had nothing yet, and on the next visit
  useEffect(() => { if (!ready || (out && at.current === stamp) || (out && out.every(s => s.rows.length))) return undefined; let dead = false;
    runSliced(pagesGen({ arts, pages: ALL, n: 3, said: true, ctx }), { label: 'full-picture', cancelled: () => dead }).then(v => { if (!dead && v) { at.current = stamp; setOut(v.map(s => ({ ...s, rows: s.rows.map(r => ({ ...r })) }))); } }).catch(() => {});
    return () => { dead = true; }; }, [ready, stamp, arts]); // eslint-disable-line react-hooks/exhaustive-deps
  // read from top to bottom, every story (`whole`: nothing is left out for length)
  useEffect(() => registerSpeakable('page:stateofplay', 'Today', 'page', () => ({ title: 'Today', whole: true, closing: "That's the full picture.",
    items: (rowsRef.current || []).flatMap(s => s.rows.map((r, i) => ({ id: r.item.link, kind: 'story', text: `${i ? '' : LABEL[s.page].replace('&', 'and') + '. '}${r.item.title.replace(/[.\s]+$/, '')}.${r.say ? ' ' + r.say.text : ''}` }))) })), []);
  return (
    <div className="page fp" data-no-swipe>
      <div className="fp-head"><h1 className="fp-title">Today</h1><ListenButton target="page:stateofplay"/></div>
      {ALL.map(page => { const s = out && out.find(x => x.page === page); return (
        <section key={page} className="fp-sec" data-page={page} data-wait={s ? undefined : '1'} aria-busy={!s || undefined}>
          <h2 style={{ margin: 0 }}><button type="button" className="fp-page" onClick={() => onPage(page)}>{LABEL[page]}</button></h2>
          {s && !s.rows.length && <p className="fp-quiet">Quiet today</p>}
          {s && s.rows.map(r => <button key={r.item.link} type="button" className="fp-row" onClick={() => onRead(r.item)}><span className="fp-h">{r.item.title}</span>{r.say && <span className="fp-s">{r.say.text}</span>}<span className="fp-m">{(r.say || r.item).source} · {ageOf(r.item.pubDate)}</span></button>)}
        </section>); })}
      {out && <section className="fp-sec">{trending}</section>}
    </div>
  );
}
