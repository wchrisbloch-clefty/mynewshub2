// AJ3: "For You" lane (LAZY). Clustered stories matching the reader's interests, each with a
// "because you follow X" chip. Capped (<=8 on phone), obeys the image-slot rule (text rows — no new
// image slots), dedupes against Top Stories / Breaking via excludeKeys. Muted interests never surface.
import { useMemo } from 'react';
import './ForYouLane.css';
import { interestBoost } from './model.js';

export function ForYouLane({ articles = [], interests = [], excludeKeys, storyKey, onRead, formatDate, cap = 8 }) {
  const rows = useMemo(() => {
    const followed = (interests || []).filter((i) => !i.muted);
    if (!followed.length) return [];
    const ex = excludeKeys || new Set();
    const seen = new Set();
    const out = [];
    for (const a of articles || []) {
      const k = storyKey ? storyKey(a) : (a.title || '').slice(0, 48).toLowerCase();
      if (ex.has && ex.has(k)) continue;
      if (seen.has(k)) continue;
      const r = interestBoost(a, followed);
      if (r.muted || !r.matched.length) continue;
      seen.add(k);
      out.push({ a, because: r.matched[0] });
      if (out.length >= cap) break;
    }
    return out;
  }, [articles, interests, excludeKeys, storyKey, cap]);

  if (rows.length < 2) return null; // not worth a section for <2
  return (
    <section className="foryou" data-no-swipe>
      <div className="foryou-head"><span className="section-label">For you</span></div>
      <div className="foryou-list">
        {rows.map(({ a, because }, i) => (
          <button key={a.link || i} className="foryou-row" onClick={() => onRead && onRead(a)}>
            <div className="foryou-title">{a.title}</div>
            <div className="foryou-meta">
              <span className="foryou-because">because you follow {because}</span>
              <span>{a.source}</span>{a.pubDate && formatDate && <><span>·</span><span>{formatDate(a.pubDate)}</span></>}
            </div>
          </button>
        ))}
      </div>
    </section>
  );
}
