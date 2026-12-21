// R47 — root-level mini-player (lazy chunk). Phone: sticky above the bottom tab bar. iPad/desktop:
// bottom-left dock. Survives tab changes (mounted once at the app root). 44 px targets; no pictures.
import { useEffect, useRef, useState } from 'react';
import * as E from './engine.js';
import './listen.css';
export default function MiniPlayer() {
  const [s, setS] = useState(E.getState());
  const [showQ, setShowQ] = useState(false);
  const curRef = useRef(null);
  useEffect(() => E.subscribe((x) => setS({ ...x })), []);
  useEffect(() => { try { curRef.current && curRef.current.scrollIntoView({ block: 'nearest' }); } catch {} }, [s.sentence, s.index]);
  if (!s.queue.length || s.state === 'idle') return null;
  const t = s.queue[s.index] || s.queue[0];
  const R = E.getReport();
  const playing = s.state === 'playing';
  return (
    <div className="lp" role="region" aria-label="Listen player" data-state={s.state}>
      <div className="lp-top">
        <div className="lp-meta">
          <div className="lp-title">{t.title}</div>
          <div className="lp-sub"><span className="lp-voice" data-engine={R.engine}>{R.engine === 'neural' ? 'Neural' : 'Device voice'}</span> · {s.index + 1}/{s.queue.length}{s.state === 'ended' ? ' · Finished' : ''}</div>
        </div>
        <button type="button" className="lp-btn lp-close" aria-label="Close player" onClick={E.close}>✕</button>
      </div>
      <div className="lp-text" aria-live="off">
        {t.chunks.map((c, i) => <span key={i} ref={i === s.sentence ? curRef : null} className={i === s.sentence && R.engine === 'device' ? 'lp-cur' : ''}>{c} </span>)}
      </div>
      <div className="lp-ctrls">
        <button type="button" className="lp-btn" aria-label="Previous item" onClick={E.prev} disabled={s.index === 0}>⏮</button>
        <button type="button" className="lp-btn lp-main" aria-label={playing ? 'Pause' : 'Play'} onClick={playing ? E.pause : E.play}>{playing ? '❚❚' : '▶'}</button>
        <button type="button" className="lp-btn" aria-label="Next item" onClick={E.next} disabled={s.index >= s.queue.length - 1}>⏭</button>
        <button type="button" className="lp-btn lp-speed" aria-label={`Speed ${R.speed}×`} onClick={E.cycleSpeed}>{R.speed}×</button>
        <button type="button" className="lp-btn" aria-label="Queue" aria-expanded={showQ} onClick={() => setShowQ(v => !v)}>☰ {s.queue.length}</button>
      </div>
      {showQ && (
        <ol className="lp-queue">
          {s.queue.map((q, i) => <li key={q.id}><button type="button" className={`lp-qitem${i === s.index ? ' on' : ''}`} onClick={() => E.jump(i)}>{q.title}</button></li>)}
        </ol>
      )}
    </div>
  );
}
