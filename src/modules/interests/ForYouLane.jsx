// AJ3 → AV.2 A3: the "For Me" rail module (renamed from "For You"; LAZY). Rows come precomputed from
// selectForMe (forMe.js) so their keys are registered with the composer and never repeat in Latest.
// <=5 text rows, each with a muted "because you follow X" line. Empty → renders nothing.
// R163: the heading always has Edit, and the topics to add stand under the stories while CB is adding, until Done.
import { lazy, Suspense, useEffect, useState } from 'react';
import './ForYouLane.css';
const ForMeEmpty = lazy(() => import('../hub/YourTopics.jsx').then(m => ({ default: m.ForMeEmpty }))); // R102: no match → three topics to add
export const FORME_EDIT = true; // R163. false = no Edit link, and the topics to add go away with the first story

export function ForYouLane({ rows = [], ctx, onRead, formatDate, sports = false }) {
  const arts = ctx && ctx.arts, [adding, setAdding] = useState(false); // R129: once the news has settled, note which followed topics found something
  useEffect(() => { if (!arts) return undefined; const id = setTimeout(() => import('./topic-watch.js').then(m => m.noteHits(ctx.get().myTopics, Object.values(arts).flat())).catch(() => {}), 6000); return () => clearTimeout(id); }, [arts]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!rows.length && !ctx) return null;
  const empty = !rows.length, open = FORME_EDIT && adding;
  return (
    <section className={`foryou rail-mod${empty ? sports ? ' foryou-quiet' : ' foryou-none' : ''}`} data-rail-mod="forMe" data-no-swipe aria-label="For Me">
      <div className="foryou-head"><h2 className="foryou-label">For Me</h2>{FORME_EDIT && ctx && ctx.edit && <button type="button" className="foryou-edit" aria-label={sports ? 'Edit my teams' : 'Edit my topics'} onClick={() => ctx.edit(sports ? 'teams' : 'topics', sports ? 'sports' : undefined)}>Edit</button>}</div>
      {!empty && <div className="foryou-list">
        {rows.slice(0, 5).map(({ item: a, because }, i) => (
          <button key={a.link || i} className="foryou-row" data-card-tier="compact" onClick={() => onRead && onRead(a)}>
            <div className="foryou-title">{a.title}</div>
            {/* AV.2 A4b: ONE muted meta line keeps the row ≤64px — "SOURCE · time · because you follow X" */}
            <div className="foryou-meta">
              <span className="foryou-src">{a.source}{a.pubDate && formatDate ? ' · ' + formatDate(a.pubDate) : ''}</span>
              <span className="foryou-because"> · because you follow {because}</span>
            </div>
          </button>
        ))}
      </div>}
      {sports ? empty && <p className="foryou-meta">No new story on your teams right now.</p>
        : (empty || open) && ctx && <Suspense fallback={null}><ForMeEmpty ctx={ctx} stories={!empty} onAdd={() => setAdding(true)} onDone={open ? () => setAdding(false) : undefined}/></Suspense>}
    </section>
  );
}
