// AJ3 → AV.2 A3: the "For Me" rail module (renamed from "For You"; LAZY). Rows come precomputed from
// selectForMe (forMe.js) so their keys are registered with the composer and never repeat in Latest.
// <=5 text rows, each with a muted "because you follow X" line. Empty → renders nothing.
import { lazy, Suspense, useEffect } from 'react';
import './ForYouLane.css';
const ForMeEmpty = lazy(() => import('../hub/YourTopics.jsx').then(m => ({ default: m.ForMeEmpty }))); // R102: no match → three topics to add

export function ForYouLane({ rows = [], ctx, onRead, formatDate }) {
  const arts = ctx && ctx.arts; // R129: once the news has settled, note which followed topics found something
  useEffect(() => { if (!arts) return undefined; const id = setTimeout(() => import('./topic-watch.js').then(m => m.noteHits(ctx.get().myTopics, Object.values(arts).flat())).catch(() => {}), 6000); return () => clearTimeout(id); }, [arts]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!rows.length) return !ctx ? null : (
    <section className="foryou rail-mod foryou-none" data-rail-mod="forMe" data-no-swipe aria-label="For Me">
      <div className="foryou-head"><h2 className="foryou-label">For Me</h2></div>
      <Suspense fallback={null}><ForMeEmpty ctx={ctx}/></Suspense>
    </section>
  );
  return (
    <section className="foryou rail-mod" data-rail-mod="forMe" data-no-swipe aria-label="For Me">
      <div className="foryou-head"><h2 className="foryou-label">For Me</h2></div>
      <div className="foryou-list">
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
      </div>
    </section>
  );
}
