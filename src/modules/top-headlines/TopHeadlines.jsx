// AV.2 A2 — TOP HEADLINES rail module (every page). Text-only compact rows: serif headline (≤2
// lines) + sans meta "SOURCE · N sources · age" with the age right-aligned. A red dot marks a row
// that passes the breaking detector; a "Developing" tag marks a cluster that gained ≥2 outlets in
// the last 30 min; "★ My Team" marks a followed-team story admitted to a non-Sports page.
// The ORDER is held by the caller (no reorder after first paint); a late row that outranks a visible
// one waits behind the "↑ N new" pill. Ages tick every 60 s in place (fixed-width age slot → no jump).
// Phone/narrow: ≤5 rows with "Show more".
import { useEffect, useRef, useState } from 'react';
import './top-headlines.css';
import { rowRung, rowLabel } from './label.js'; // R63-2
import { useSeenAfterView, isNewSince, getSessionLastVisit } from '../since/index.js'; // C3
import { registerSpeakable } from '../listen/registry.js'; // R62
import { ListenButton } from '../listen/ListenStub.jsx';

const ageLabel = (pubDate, now) => {
  const t = new Date(pubDate).getTime(); if (!Number.isFinite(t)) return '';
  const m = Math.max(0, Math.round((now - t) / 60000));
  if (m < 1) return 'now'; if (m < 60) return `${m}m`; return `${Math.floor(m / 60)}h`;
};

// C3: a row newer than the last visit carries the shared new-since dot until it has been seen.
function ThRow({ r, children }) {
  const isNew = isNewSince(r.pubDate, getSessionLastVisit());
  const [ref, seen] = useSeenAfterView(isNew, r.item && r.item.link);
  const show = isNew && !seen;
  return (
    <li ref={ref} className="th-row" data-card-tier="compact" data-th-key={r.key} data-breaking={r.breaking ? '1' : undefined} data-newsince={show ? '1' : undefined}>
      {children}
      {show && <span className="snap-new-dot th-new-dot" aria-hidden="true" title="New since your last visit"/>}
    </li>
  );
}

export function TopHeadlines({ rows, onRead, compact = false, pendingCount = 0, onShowPending }) {
  const [now, setNow] = useState(() => Date.now());
  const [more, setMore] = useState(false);
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 60000); return () => clearInterval(id); }, []);
  // R62: one digest for the module — Breaking rows first, then Developing, then the rest.
  const speak = useRef(rows); speak.current = rows;
  useEffect(() => registerSpeakable('module:top-headlines', 'Top Headlines', 'module', () => ({ max: 8,
    items: [...(speak.current || [])].map(r => ({ r, tag: rowLabel(r) })).sort((a, b) => (b.r.breaking - a.r.breaking) || ((b.tag === 'Developing') - (a.tag === 'Developing')))
      .map(({ r, tag }) => ({ id: r.key, kind: 'story', text: `${r.breaking ? 'Breaking. ' : tag === 'Developing' ? 'Developing. ' : ''}${r.title}.` })) })), []);
  if (!rows || !rows.length) return null;
  const cap = !more ? 5 : 8; // AV.2 A4b: no rail module taller than 5 rows (Show more reveals up to 8)
  const shown = rows.slice(0, cap);
  return (
    <section className="th-mod rail-mod" aria-label="Top headlines" data-rail-mod="topHeadlines" data-rows={shown.length}>
      <div className="th-head">
        <h2 className="th-label">Top Headlines</h2>
        {pendingCount > 0 && <button type="button" className="th-pill" onClick={onShowPending}>↑ {pendingCount} new</button>}
        <ListenButton target="module:top-headlines" icon="Top Headlines" className="th-listen"/>
      </div>
      <ol className="th-list">
        {shown.map((r, i) => (
          <ThRow key={r.key || i} r={r}>
            <button type="button" className="th-link" onClick={() => onRead && onRead(r.item)}>
              <span className="th-title">
                {r.breaking && <span className="th-dot" aria-label="Breaking" />}
                {r.title}
              </span>
              <span className="th-meta">
                <span className="th-src">{r.source} · <span className={`ladder ladder-${rowRung(r)}`} data-outlets={r.outlets} data-wire={r.rungWire ? '1' : '0'}>{rowLabel(r)}</span></span>{/* C2 */}
                {r.myTeam && <span className="th-tag th-myteam">★ My Team</span>}
                <span className="th-age tnum">{ageLabel(r.pubDate, now)}</span>
              </span>
            </button>
          </ThRow>
        ))}
      </ol>
      {rows.length > 5 && !more && <button type="button" className="th-more" onClick={() => setMore(true)}>Show more</button>}
    </section>
  );
}
export default TopHeadlines;
