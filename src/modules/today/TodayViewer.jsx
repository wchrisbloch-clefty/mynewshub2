// Retired in Round 12 (R89): nothing imports this; the Today strip left phone Home.
// R49 H1 — full-screen Today viewer (lazy). Tap right/left to move, hold to pause, swipe down to close.
// Finite: END is the last card and nothing follows it. Auto-advance: 8 s (never faster than 6), and OFF
// under reduced motion, while held, while the page is hidden, and once Listen has been used.
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { listen } from '../listen/registry.js';
import { hook } from './hook.js';
import './today-viewer.css';

export const ADVANCE_MS = 8000;
const reduced = () => { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };
const speak = (c) => c.kind === 'since'
  ? { id: c.id, kind: 'module', title: c.title, text: c.items.map(a => a.title.replace(/[.!?]?$/, '.')).join(' ') }
  : { id: c.id, kind: 'module', title: `${c.label}. ${c.title}`, text: c.why && !/^\d+ outlets|^One outlet/.test(c.why) ? c.why : `${c.outlets || 1} outlet${c.outlets === 1 ? '' : 's'}.` };

export default function TodayViewer({ cards, start = 0, cats, onSeen, onClose, onRead, onJumpNew }) {
  const [i, setI] = useState(start);
  const [held, setHeld] = useState(false);
  const [auto, setAuto] = useState(() => !reduced());
  const [dy, setDy] = useState(0);
  const root = useRef(null);
  const g = useRef(null);
  const viewed = useRef(new Set());
  const c = cards[i];
  const last = i === cards.length - 1;
  const go = useCallback((d) => setI(x => Math.max(0, Math.min(cards.length - 1, x + d))), [cards.length]);

  useEffect(() => { viewed.current.add(c.id); if (c.kind !== 'end') onSeen(c.id); hook({ cardsViewed: viewed.current.size, ...(c.kind === 'end' ? { caughtUpShown: true } : {}) }); }, [c.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!auto || held || last) return undefined;
    const t = setTimeout(() => { if (!document.hidden) go(1); }, ADVANCE_MS);
    return () => clearTimeout(t);
  }, [i, auto, held, last, go]);
  useEffect(() => {
    const from = document.activeElement; const ov = document.body.style.overflow;
    document.body.style.overflow = 'hidden'; root.current && root.current.focus({ preventScroll: true });
    const key = (e) => { if (e.key === 'Escape') onClose(); else if (e.key === 'ArrowRight') go(1); else if (e.key === 'ArrowLeft') go(-1); };
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('keydown', key); document.body.style.overflow = ov; try { from && from.focus({ preventScroll: true }); } catch { /* gone */ } };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // One pointer gesture: down = pause; up = tap (left third back, else forward), swipe down = close.
  const down = (e) => { if (e.target.closest('button')) return; g.current = { x: e.clientX, y: e.clientY, t: Date.now() }; setHeld(true); };
  const move = (e) => { if (g.current) setDy(Math.max(0, e.clientY - g.current.y)); };
  const up = (e) => {
    const s = g.current; g.current = null; setHeld(false); setDy(0); if (!s) return;
    const mx = e.clientX - s.x, my = e.clientY - s.y;
    if (my > 80 && my > Math.abs(mx)) return onClose();
    if (Math.abs(mx) > 50 && Math.abs(mx) > Math.abs(my)) return go(mx < 0 ? 1 : -1);
    if (Date.now() - s.t < 350 && Math.abs(mx) < 10 && Math.abs(my) < 10) go(e.clientX < window.innerWidth / 3 ? -1 : 1);
  };
  const cancel = () => { g.current = null; setHeld(false); setDy(0); };
  const play = (cmd) => { setAuto(false); listen(cmd); };
  const len = c.title.length;
  return createPortal(
    <div ref={root} className="tv" role="dialog" aria-modal="true" aria-label="Today" tabIndex={-1} data-card={c.kind} data-paused={held || !auto ? '1' : '0'}
      style={{ '--ring': (cats[c.cat] || cats.general).color, transform: dy > 10 ? `translateY(${dy}px)` : undefined }}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel}>
      <div className="tv-segs" aria-hidden="true">{cards.map((x, k) => <span key={x.id} className={`tv-seg${k < i ? ' done' : k === i ? ' on' : ''}`}><i key={k === i ? `on${i}` : k} style={k === i && auto && !last ? { animationDuration: `${ADVANCE_MS}ms`, animationPlayState: held ? 'paused' : 'running' } : undefined}/></span>)}</div>
      <div className="tv-top"><span className="tv-pos">{i + 1} of {cards.length}</span>
        <button type="button" className="tv-btn" onClick={() => play({ type: 'items', items: cards.filter(x => x.kind !== 'end').map(speak) })}>Play all</button>
        <button type="button" className="tv-btn tv-x" aria-label="Close" onClick={onClose}>✕</button></div>
      <div className="tv-card" aria-live="polite">
        <span className="tv-label">{c.label}</span>
        <h2 className={`tv-title${len > 80 ? ' is-xlong' : len > 44 ? ' is-long' : ''}`}>{c.title}</h2>
        {c.why && <p className="tv-why">{c.why}</p>}
        {c.outlets > 0 && <p className="tv-meta">{c.source} · {c.outlets} outlet{c.outlets === 1 ? '' : 's'} · <span className={`ladder ladder-${c.rung}`}>{c.rungLabel}</span></p>}
      </div>
      <div className="tv-actions">
        {c.kind === 'end' ? <button type="button" className="tv-btn tv-main" onClick={onClose}>Done</button> : <>
          {c.item && <button type="button" className="tv-btn tv-main" onClick={() => { onClose(); onRead(c.item); }}>Read story</button>}
          {c.kind === 'since' && <button type="button" className="tv-btn tv-main" onClick={() => { onClose(); onJumpNew(); }}>Show them</button>}
          <button type="button" className="tv-btn" data-listen-card={c.id} onClick={() => play({ type: 'item', mode: 'now', item: speak(c) })}>Listen</button></>}
      </div>
    </div>, document.body);
}
