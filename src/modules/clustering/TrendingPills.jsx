// R143 — moved out of App.jsx as it was. Loads with the topic page and the State of Play page.
import { useMemo } from 'react';
import { hotClusterTopics } from './index.js';

// Reusable scoped trending pills — the same hotClusterTopics engine, over any item
// list (feed, team page, entity hub). Clamped to ~3 words; each pill has a follow
// star; the label opens the entity hub via onOpen.
export function TrendingPills({ label, items, onOpen, isTopicFollowed, toggleTopic, limit = 6 }) {
  const topics = useMemo(() => hotClusterTopics(items || [], limit), [items, limit]);
  if (topics.length < 2) return null;
  return (
    <div className="trending-section trending-now-row" data-no-swipe>
      <span className="trending-section-label">{label}</span>
      {topics.map((t, i) => {
        const short = t.split(/\s+/).slice(0, 3).join(' ');
        const followed = isTopicFollowed?.(short);
        return (
          <span key={i} className="trending-chip-group">
            <button className="trending-chip" onClick={() => onOpen(short)} title={t}>{short}</button>
            {toggleTopic && <button className={`trending-follow ${followed ? 'on' : ''}`} onClick={() => toggleTopic(short)} title={followed ? 'Following' : 'Follow topic'} aria-label={followed ? 'Unfollow topic' : 'Follow topic'}>{followed ? '★' : '☆'}</button>}
          </span>
        );
      })}
    </div>
  );
}
