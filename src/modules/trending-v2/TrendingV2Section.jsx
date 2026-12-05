// AJ2: Trending v2 surface (LAZY). Renders two labelled lanes — "In your world" and "Beyond your
// world" (discovery) — each chip carrying its WHY ("Google Trends US + 14 outlets"), with a US|World
// region toggle (persisted) and Follow / Not-interested on discovery chips. Fetches signals AFTER
// first paint, caches 15 min (signals.js), aborts on unmount / tab hide. No polling.
import { useEffect, useRef, useState, useCallback } from 'react';
import './TrendingV2Section.css';
import { buildTrends } from './index.js';
import { googleTrends, wikipediaTop, hackerNewsTop, GEOS } from './signals.js';
import { clusterKey } from '../clustering';

const WORLD_GEOS = ['US', 'GB', 'CA', 'AU', 'IN', 'DE', 'JP', 'BR', 'MX'];
const ld = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } };
const sv = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private */ } };

// Clusters from the loaded feed: group by clusterKey, count distinct outlets.
function clustersFromArticles(articles) {
  const by = new Map();
  for (const a of articles || []) {
    const k = clusterKey ? clusterKey(a.title) : (a.title || '').slice(0, 48).toLowerCase();
    const c = by.get(k) || { key: k, title: a.title || '', outlets: new Set() };
    if (a.source) c.outlets.add(a.source);
    by.set(k, c);
  }
  return [...by.values()].map((c) => ({ key: c.key, title: c.title, outlets: c.outlets.size }));
}

export function TrendingV2Section({ articles = [], interests = [], onFollow, onMute, variant = 'strip' }) {
  const [region, setRegion] = useState(() => ld('tv2_region', 'US'));
  const [lanes, setLanes] = useState(null);           // { in, beyond } or null (loading)
  const [muted, setMuted] = useState(() => new Set(ld('tv2_muted', [])));
  const abortRef = useRef(null);

  const run = useCallback(async () => {
    const ctrl = new AbortController(); abortRef.current = ctrl;
    const signal = ctrl.signal;
    const fetchJson = async (u) => { const r = await fetch(u, { signal }); return r.ok ? r.json() : null; };
    // Google Trends RSS is CORS-blocked → go through the app proxy, which returns {items:[{title}]}.
    const proxyTerms = async (geo) => {
      try {
        const u = `/api/feed?url=${encodeURIComponent(`https://trends.google.com/trending/rss?geo=${geo}`)}`;
        const r = await fetch(u, { signal }); if (!r.ok) return [];
        const j = await r.json(); return (j.items || []).map((i) => ({ term: i.title, geo }));
      } catch { return []; }
    };
    try {
      const geos = region === 'World' ? WORLD_GEOS.slice(0, 5) : ['US'];
      const [gtLists, wiki, hn] = await Promise.all([
        Promise.all(geos.map(proxyTerms)),
        wikipediaTop({ fetchJson, signal }).catch(() => []),
        hackerNewsTop({ fetchJson, signal }).catch(() => []),
      ]);
      if (signal.aborted) return;
      const gtrends = gtLists.flat();
      const clusters = clustersFromArticles(articles);
      // velocity ring (sessionStorage), refreshed on each build (no polling)
      let ring = []; try { ring = JSON.parse(sessionStorage.getItem('tv2_ring') || '[]'); } catch { /* */ }
      const built = buildTrends({ signals: { gtrends, wikipedia: wiki, hn }, clusters, interests, ring, caps: { beyond: 6 } });
      setLanes({
        in: built.in.filter((t) => !muted.has(t.term)),
        beyond: built.beyond.filter((t) => !muted.has(t.term)),
      });
    } catch { if (!signal.aborted) setLanes({ in: [], beyond: [] }); }
  }, [region, articles, interests, muted]);

  useEffect(() => {
    // fetch AFTER first paint
    const id = setTimeout(run, 50);
    const onHide = () => { if (document.hidden && abortRef.current) abortRef.current.abort(); };
    document.addEventListener('visibilitychange', onHide);
    return () => { clearTimeout(id); abortRef.current && abortRef.current.abort(); document.removeEventListener('visibilitychange', onHide); };
  }, [run]);

  const mute = (term) => { setMuted((p) => { const n = new Set(p); n.add(term); sv('tv2_muted', [...n]); return n; }); if (onMute) onMute(term); /* AJ3: write through to the interests model */ };
  const pickRegion = (r) => { setRegion(r); sv('tv2_region', r); };

  if (!lanes || (!lanes.in.length && !lanes.beyond.length)) return null; // silent until there's something

  const Chip = (t, canMute) => (
    <span key={t.term} className={`tv2-chip tv2-${t.tier}`}>
      <button className="tv2-chip-term" onClick={() => onFollow && onFollow(t)} title={t.why || t.label}>{t.term}</button>
      {t.why && <span className="tv2-why">{t.why}</span>}
      <button className="tv2-star" aria-label={`Follow ${t.term}`} onClick={() => onFollow && onFollow(t)}>☆</button>
      {canMute && <button className="tv2-mute" aria-label={`Not interested in ${t.term}`} onClick={() => mute(t.term)}>✕</button>}
    </span>
  );

  return (
    <section className={`tv2 tv2-${variant}`} data-no-swipe>
      <div className="tv2-head">
        <span className="section-label">Trending</span>
        <div className="tv2-region" role="tablist" aria-label="Trending region">
          <button className={region === 'US' ? 'on' : ''} role="tab" aria-selected={region === 'US'} onClick={() => pickRegion('US')}>US</button>
          <button className={region === 'World' ? 'on' : ''} role="tab" aria-selected={region === 'World'} onClick={() => pickRegion('World')}>World</button>
        </div>
      </div>
      {lanes.in.length > 0 && (
        <div className="tv2-lane">
          <div className="tv2-lane-label">In your world</div>
          <div className="tv2-chips">{lanes.in.map((t) => Chip(t, false))}</div>
        </div>
      )}
      {lanes.beyond.length > 0 && (
        <div className="tv2-lane">
          <div className="tv2-lane-label">Beyond your world</div>
          <div className="tv2-chips">{lanes.beyond.map((t) => Chip(t, true))}</div>
        </div>
      )}
    </section>
  );
}
