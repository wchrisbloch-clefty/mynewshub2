// AI3: Radar tab, phase 1 (LAZY chunk; 0 bytes added to first paint). Three stacked, TEXT-ONLY blocks
// (GLOBAL RULE A: Radar shows no images/logos). 0 network on open beyond cached trending; Rival check
// and voice posts load on tap only.
import { useEffect, useMemo, useRef, useState } from 'react';
import { registerSpeakable } from '../listen/registry.js'; // R62
import { ListenButton } from '../listen/ListenStub.jsx';
import './RadarPage.css';
import { buildTrends } from '../trending-v2/index.js';
import { rivalGaps, RIVALS, rivalFeedUrl } from './rival.js';
import { clusterKey } from '../clustering';

const CAT_OF = (v) => (v && (v.cat || v.category)) || 'general';
const ssGet = (k) => { try { return JSON.parse(sessionStorage.getItem(k) || 'null'); } catch { return null; } };
const ssSet = (k, v) => { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch { /* */ } };

export function RadarPage({ articles = [], interests = [], voices = [], onAddKeyword, onOpenItem, onLoadVoicePosts }) {
  // ── Block A: Moving now — cached trending + in-feed velocity ONLY (no fetch on open) ──
  const movingNow = useMemo(() => {
    const clusters = (() => {
      const by = new Map();
      for (const a of articles) { const k = clusterKey ? clusterKey(a.title) : (a.title || '').slice(0, 48); const c = by.get(k) || { key: k, title: a.title || '', outlets: new Set() }; if (a.source) c.outlets.add(a.source); by.set(k, c); }
      return [...by.values()].map((c) => ({ key: c.key, title: c.title, outlets: c.outlets.size }));
    })();
    const gt = ssGet('tv2_gt_US'); // cached Google Trends terms from the Trending strip (no new fetch)
    const gtrends = Array.isArray(gt) ? gt.map((term) => ({ term, geo: 'US' })) : [];
    let ring = []; try { ring = JSON.parse(sessionStorage.getItem('tv2_ring') || '[]'); } catch { /* */ }
    const built = buildTrends({ signals: { gtrends }, clusters, interests, ring, caps: { beyond: 20 } });
    return [...built.in, ...built.beyond].slice(0, 12);
  }, [articles, interests]);

  // ── Block B: Rival check (on-demand, 6h cache) ──
  const [rival, setRival] = useState(() => ssGet('radar_rival'));
  const [rivalLoading, setRivalLoading] = useState(false);
  const rivalRef = useRef(null); rivalRef.current = rival;
  useEffect(() => registerSpeakable('module:rival', 'Not on your radar', 'module', () => ({ items: ((rivalRef.current || {}).missing || []).map(m => ({ id: m.url, kind: 'story', text: `${m.title}. Carried by ${m.rivals.length} rivals.` })) })), []);
  const runRival = async () => {
    const cached = ssGet('radar_rival');
    if (cached && Date.now() - cached.at < 6 * 3600e3) { setRival(cached); return; }
    setRivalLoading(true);
    try {
      const lists = await Promise.all(RIVALS.map(async (d) => {
        try { const r = await fetch(`/api/feed?url=${encodeURIComponent(rivalFeedUrl(d))}`); if (!r.ok) return []; const j = await r.json(); return (j.items || []).map((i) => ({ title: i.title, source: d, url: i.link })); } catch { return []; }
      }));
      const res = rivalGaps(lists.flat(), articles, { minRivals: 2 });
      const out = { ...res, at: Date.now() };
      ssSet('radar_rival', out); setRival(out);
      if (typeof window !== 'undefined') { try { window.__radarRival = out; } catch { /* for ?debug Copy report */ } }
    } catch { setRival({ total: 0, covered: 0, missing: [], error: true, at: Date.now() }); }
    setRivalLoading(false);
  };

  // ── Block C: Voices board — accepted voices grouped by category (flag-only, link-out) ──
  const voicesByCat = useMemo(() => {
    const g = {}; for (const v of voices) { const c = CAT_OF(v); (g[c] = g[c] || []).push(v); } return g;
  }, [voices]);

  const reasonChip = (t) => t.why || t.label || '';
  return (
    <div className="radar">
      <div className="radar-head"><span className="section-label">Radar</span><span className="radar-sub">What’s moving that you’re not tracking</span></div>

      <section className="radar-block">
        <div className="radar-block-head">Moving now</div>
        {movingNow.length === 0 && <div className="radar-empty">Nothing moving yet — trending loads with your feed.</div>}
        {movingNow.map((t, i) => (
          <button key={i} className="radar-row" onClick={() => onOpenItem && onOpenItem(t)}>
            <span className="radar-row-title">{t.term}</span>
            <span className="radar-row-reason">{reasonChip(t)}</span>
            {t.lane === 'beyond' && <span className="radar-tag">Outside your topics</span>}
          </button>
        ))}
      </section>

      <section className="radar-block">
        <div className="radar-block-head">Rival check
          <button className="radar-run" onClick={runRival} disabled={rivalLoading}>{rivalLoading ? 'Checking…' : rival ? 'Re-check' : 'Run check'}</button>
          {rival && rival.missing && rival.missing.length > 0 && <ListenButton target="module:rival" icon="rival stories you are missing"/>}
        </div>
        {!rival && !rivalLoading && <div className="radar-empty">Compare the hub against Reuters, AP, CNN, Fox, CNBC — on demand.</div>}
        {rival && (
          <>
            <div className="radar-cover">Hub covers <strong>{rival.covered}</strong> of <strong>{rival.total}</strong> major rival stories{rival.error ? ' (fetch failed)' : ''}.</div>
            {rival.missing && rival.missing.map((m, i) => (
              <div key={i} className="radar-row radar-miss">
                <a className="radar-row-title" href={m.url} target="_blank" rel="noreferrer">{m.title}</a>
                <span className="radar-row-reason">{m.rivals.join(', ')}</span>
                {onAddKeyword && <button className="radar-add" onClick={() => onAddKeyword(m.title)}>＋ topic</button>}
              </div>
            ))}
          </>
        )}
      </section>

      <section className="radar-block">
        <div className="radar-block-head">Voices board</div>
        {Object.keys(voicesByCat).length === 0 && <div className="radar-empty">No voices accepted yet — add them in Customize → Voices.</div>}
        {Object.entries(voicesByCat).map(([cat, list]) => (
          <div key={cat} className="radar-voices-cat">
            <div className="radar-voices-catname">{cat}</div>
            {list.slice(0, 8).map((v, i) => (
              <div key={i} className="radar-row">
                <span className="radar-row-title">{v.name || v.handle}</span>
                <span className="radar-row-reason">{v.lastFlag || v.flag || 'inferred'}</span>
                {onLoadVoicePosts && <button className="radar-add" onClick={() => onLoadVoicePosts(v)}>Load posts</button>}
              </div>
            ))}
          </div>
        ))}
      </section>
    </div>
  );
}
