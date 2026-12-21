// C3 — "Since you last looked". The visit clock + pill + dots existed since AQ10.2 (lastVisit in
// localStorage via the try/catch ld/sv helpers; a "N new since 9:40 AM" header pill that scrolls to the
// first new row; a dot on newer rows). C3 adds: the "↑" pill, dots on Top Headlines rows too, and the
// dot CLEARS once the row has been seen (≥60% in view for 1.5 s) — remembered for the session.
import { useEffect, useRef, useState } from 'react';

const seenThisSession = new Set();
// the PREVIOUS visit time captured by FeedPage at mount (storage is re-stamped 3 s later)
let sessionLastVisit = 0;
export function setSessionLastVisit(t) { if (t && !sessionLastVisit) sessionLastVisit = t; }
export function getSessionLastVisit() { return sessionLastVisit; }
export const SEEN_MS = 1500;
export function isNewSince(ts, lastVisit) { const t = new Date(ts).getTime(); return !!lastVisit && Number.isFinite(t) && t > lastVisit; }
export function pillLabel(count, label) { return count > 0 ? `↑ ${count} new since ${label}` : ''; }

// → [ref, seen]. `active` = the row is new since the last visit. No IntersectionObserver → never clears
// (the dot simply stays, nothing breaks).
export function useSeenAfterView(active, key) {
  const ref = useRef(null);
  const [seen, setSeen] = useState(() => !!(key && seenThisSession.has(key)));
  useEffect(() => {
    if (!active || seen || typeof IntersectionObserver === 'undefined' || !ref.current) return;
    let timer = null;
    const io = new IntersectionObserver(([e]) => {
      if (e && e.isIntersecting && e.intersectionRatio >= 0.6) { if (!timer) timer = setTimeout(() => { if (key) seenThisSession.add(key); setSeen(true); }, SEEN_MS); }
      else if (timer) { clearTimeout(timer); timer = null; }
    }, { threshold: [0, 0.6] });
    io.observe(ref.current);
    return () => { io.disconnect(); if (timer) clearTimeout(timer); };
  }, [active, seen, key]);
  return [ref, seen];
}
