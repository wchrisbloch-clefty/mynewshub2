// W2 (AV) — Sports Trending entity list (LAZY-safe, tiny). A ranked list of the people/teams/events
// actually driving the day, each with a thin proportional bar — not a keyword pill cloud. No ☆, no
// dashed borders. Reuses the sleek tv2 row rhythm. Clicking a row searches that entity.
import { useEffect, useState } from 'react';
import { topicRowsGen } from '../threads/topics.js'; // R66: Sports rows are topics too
import { useSliced } from '../perf/useSliced.js';
import { trendDropReason, finalStripRows, termKey } from './index.js';
import { get as voicesNow, subscribe as onVoices } from '../voices-page/store.js'; // R48
import './TrendingEntities.css';

export function TrendingEntities({ items = [], label = 'Trending', onOpen, max = 5 }) {
  const [, tick] = useState(0); useEffect(() => onVoices(() => tick(n => n + 1)), []);
  // R48: Voices-earned rows pass the same gates, then share the same cap (one slot kept for them).
  const own = useSliced(() => topicRowsGen(items, { max }), [items, max], { label: 'sports-trending', initial: null }) || []; const vt = finalStripRows(voicesNow().trends.filter(t => !trendDropReason(t, { laneCat: 'sports' }))); const hit = r => vt.find(t => termKey(t.term) === termKey(r.term));
  const extra = vt.filter(t => !own.some(r => termKey(r.term) === termKey(t.term))).slice(0, 1).map(t => ({ key: t.key, term: t.term, reason: t.why, via: 'voices', voices: t.voices }));
  const rows = [...own.slice(0, max - extra.length).map(r => { const v = hit(r); return v ? { ...r, via: 'voices', voices: v.voices } : r; }), ...extra];
  // R38 (d): trendingRendered on EVERY page — Sports' entity list publishes exactly what it renders
  useEffect(() => { if (typeof window === 'undefined' || !window.__dbg) return; try { ((window.__dbg = window.__dbg || {}).__pageOf = window.__dbg.__pageOf || {}).trendingRendered = 'sports'; window.__dbg.trendingRendered = { laneCat: 'sports', variant: 'entities', rows: rows.length < 2 ? [] : rows.map(r => ({ term: r.term, why: r.reason || null, stories: r.stories ?? null, outlets: r.outlets ?? null, newestAgeH: r.newestAgeH ?? null, threadId: r.threadId || null, ...(r.via ? { via: r.via, voices: r.voices } : {}) })) }; } catch { /* */ } });
  if (rows.length < 2) return null; // not worth a module for <2
  return (
    <div className="trend-ent" data-no-swipe>
      <div className="trend-ent-head"><span className="section-label">{label}</span></div>
      <div className="trend-ent-rows">
        {rows.map((r, i) => (
          <button key={r.key} className="trend-ent-row" onClick={() => onOpen && onOpen(r.key)} title={r.term}>
            <span className="trend-ent-rank" aria-hidden="true">{i + 1}</span>
            <span className="trend-ent-main"><span className="trend-ent-term">{r.term}</span><span className="trend-ent-why">{r.via === 'voices' ? 'Voices · ' : ''}{r.reason}</span></span>
            {/* AV.2 B8: near-identical bars carried no information and a count is noise (no count text) — the ranked order is the signal. */}
          </button>
        ))}
      </div>
    </div>
  );
}
