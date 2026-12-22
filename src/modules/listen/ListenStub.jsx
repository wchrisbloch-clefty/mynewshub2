// R47 — the initial-bundle Listen stub: a header button and the root slot. The mini-player and engine
// are lazy chunks that load on the FIRST tap only (never on page load).
import { useEffect, useState, lazy, Suspense } from 'react';
import { listen, listenWanted, onListenWanted } from './registry.js';
const MiniPlayer = lazy(() => import('./MiniPlayer.jsx'));
export function ListenRoot() {
  const [on, setOn] = useState(listenWanted());
  useEffect(() => onListenWanted(() => setOn(true)), []);
  return on ? <Suspense fallback={null}><MiniPlayer/></Suspense> : null;
}
export function ListenButton({ target, label = 'Listen', className = '' }) {
  return (
    <button type="button" className={`listen-btn ${className}`} data-listen={target} aria-label={`${label} to this page`}
      onClick={(e) => { e.stopPropagation(); listen({ type: 'target', key: target }); }}>
      <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/></svg>
      <span>{label}</span>
    </button>
  );
}
