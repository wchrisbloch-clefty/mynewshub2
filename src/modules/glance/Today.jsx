// R165 — TODAY on Home: one row for each page, in the order of the menu. The page's name opens the page, the headline opens
// the story. Every row has the same fixed height, waiting, filled or "Quiet today", so nothing on Home ever moves for it.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { registerSpeakable } from '../listen/registry.js';
import { ListenButton } from '../listen/ListenStub.jsx';
import { LABEL, ROWS, ageOf } from './pick.js';
import { FULL } from './flags.js';
import './glance.css';

// A headline of at most two lines, never cut in the middle of a word.
function Fit({ text }) {
  const ref = useRef(null);
  useLayoutEffect(() => { const el = ref.current; if (!el) return undefined; let w = 0;
    const fit = () => { if (el.clientWidth === w) return; w = el.clientWidth; el.textContent = text; if (el.scrollHeight <= el.clientHeight + 2) return;
      const words = text.split(/\s+/); let lo = 1, hi = words.length; while (lo < hi) { const mid = (lo + hi + 1) >> 1; el.textContent = words.slice(0, mid).join(' ').replace(/[,;:–—-]+$/, '') + ' …'; if (el.scrollHeight <= el.clientHeight + 2) lo = mid; else hi = mid - 1; }
      el.textContent = words.slice(0, lo).join(' ').replace(/[,;:–—-]+$/, '') + ' …'; };
    fit(); const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(fit) : null; if (ro) ro.observe(el); return () => ro && ro.disconnect(); }, [text]);
  return <span className="gl-title" ref={ref}/>;
}

export function Today({ today, onRead, onPage }) {
  const rows = (today && today.rows) || ROWS.map(page => ({ page, wait: true })), [now, tick] = useState(() => Date.now()), said = useRef(rows); said.current = rows;
  useEffect(() => { const id = setInterval(() => tick(Date.now()), 6e4); return () => clearInterval(id); }, []);
  useEffect(() => registerSpeakable('module:today', 'Today', 'module', () => ({ title: 'Today', max: 6, closing: "That's today, page by page.", items: said.current.filter(r => r.row).map(r => ({ id: r.page, kind: 'story', text: `${LABEL[r.page].replace('&', 'and')}. ${r.row.item.title}.` })) })), []);
  return (
    <section className="gl-mod" aria-label="Today" data-rail-mod="today">
      <div className="gl-head"><h2 className="gl-label">Today</h2><ListenButton target="module:today" icon="Today" className="gl-listen"/></div>
      <ul className="gl-list">{rows.map(({ page, row, wait }) => (
        <li key={page} className="gl-row" data-page={page} data-state={row ? 'story' : wait ? 'wait' : 'quiet'}>
          <button type="button" className="gl-page" onClick={() => onPage(page)}><span>{LABEL[page]}</span><span className="gl-age tnum">{row ? ageOf(row.item.pubDate, now) : '\u00a0'}</span></button>
          {row ? <button type="button" className="gl-story" aria-label={row.item.title} onClick={() => onRead(row.item)}><Fit text={row.item.title}/></button>
            : <span className="gl-story gl-none">{wait ? <span className="gl-skel" aria-hidden="true"/> : 'Quiet today'}</span>}
        </li>))}</ul>
      <div className="gl-foot">{FULL && <button type="button" onClick={() => onPage('stateofplay')}>Full picture</button>}<button type="button" onClick={() => onPage('briefing')}>The Briefing</button></div>
    </section>
  );
}
