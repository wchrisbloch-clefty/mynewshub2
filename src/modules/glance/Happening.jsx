// R166 — "What's happening" on a page: a button in the row of the page's name. It opens three short lines in the feeds' own words.
// Closed on every visit. Its place is there from the first drawing and it shows itself only when there are two lines to read.
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { happeningGen, linesOf, ageOf, feedsOf, LABEL } from './pick.js';
import { runSliced } from '../perf/sliced.js';
import { getMarketQuotes, subscribeMarketQuotes } from '../market/quote-cache.js';
import './glance.css';

export function Happening({ page, arts, onRead, ctx }) {
  const [stories, setStories] = useState([]), [open, setOpen] = useState(false), [quotes, setQuotes] = useState(getMarketQuotes), btn = useRef(null), ctxRef = useRef(ctx); ctxRef.current = ctx;
  const held = useRef(null), priced = page === 'business' || page === 'bloom';
  useEffect(() => { if (!priced) return undefined; setQuotes(getMarketQuotes()); return subscribeMarketQuotes(q => setQuotes({ ...q })); }, [priced]); // read once more here: they may have come since the first drawing
  useEffect(() => { let dead = false; const id = setTimeout(() => runSliced(happeningGen({ arts, page, ctx: ctxRef.current }), { label: 'happening', cancelled: () => dead }).then(l => { if (!dead && l) setStories(l); }).catch(() => {}), 400); return () => { dead = true; clearTimeout(id); }; },
    [page, ...feedsOf(page).map(c => (arts || {})[c]), feedsOf(page).length]); // eslint-disable-line react-hooks/exhaustive-deps
  const lines = linesOf(page, quotes, stories); if (!open) held.current = lines; // while it is open the lines stand still
  const shown = open ? held.current : lines, on = shown.length > 1, row = btn.current && btn.current.closest('[data-wh-row]');
  return (<>
    <button ref={btn} type="button" className="wh-btn" disabled={!on} aria-hidden={!on || undefined} aria-expanded={open} data-ready={on ? '1' : '0'} onClick={() => setOpen(o => !o)}>What’s happening</button>
    {open && on && row && createPortal(
      <div className="wh-panel" role="region" aria-label={`What's happening in ${LABEL[page]}`}>{shown.map((l, i) => l.price
        ? <p key="price" className="wh-line wh-price tnum">{l.price}</p>
        : <button key={i} type="button" className="wh-line" onClick={() => onRead(l.row.item)}><span className="wh-text">{l.text}</span><span className="wh-meta">{l.source} · {ageOf(l.pubDate)}</span></button>)}</div>, row)}
  </>);
}
