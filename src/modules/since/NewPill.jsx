// R49/R63 — the ONE "↑ N new stories" pill, and the phone "You're caught up" boundary row.
import { useEffect } from 'react';
import { hook } from '../today/hook.js';
import { capCount } from './index.js';

// R63-1: zero-height sticky anchor placed AFTER the scores strip — never over the scoreboard, no shift.
export function NewStoriesPill({ n, onTap }) {
  useEffect(() => { if (n) hook({ newPill: { shown: true, count: n } }); }, [n]);
  return n ? <div className="nsp-anchor"><button className="new-stories-pill" onClick={onTap}><span className="nsp-dot"/> ↑ {capCount(n)} new {n === 1 ? 'story' : 'stories'}</button></div> : null;
}
// H2: everything older than the last visit sits under one collapsed "Earlier" row.
export function CaughtUp({ label, n, open, onOpen }) {
  useEffect(() => { hook({ dividerShown: true, caughtUpShown: true }); }, []);
  return (
    <div className="caught-up" data-caught-up={n}>
      <p className="caught-up-line"><strong>You’re caught up</strong> since {label}</p>
      {!open && <button type="button" className="caught-up-more" aria-expanded="false" onClick={onOpen}>Earlier · {n} {n === 1 ? 'story' : 'stories'}</button>}
    </div>
  );
}
