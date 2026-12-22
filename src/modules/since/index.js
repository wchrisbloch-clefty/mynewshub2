// C3 — "Since you last looked". The visit clock + pill + dots existed since AQ10.2 (lastVisit in
// localStorage via the try/catch ld/sv helpers; a "N new since 9:40 AM" header pill that scrolls to the
// first new row; a dot on newer rows). C3 adds: the "↑" pill, dots on Top Headlines rows too, and the
// dot CLEARS once the row has been seen (≥60% in view for 1.5 s) — remembered for the session.
import { useEffect, useRef, useState } from 'react';

const seenThisSession = new Set();
// the PREVIOUS visit time captured by FeedPage at mount (storage is re-stamped 3 s later)
let sessionLastVisit = 0;
// R49: captured ONCE per app open, including "no previous visit" (0). FeedPage remounts on every tab
// change and re-stamps storage, so a later page used to read a clock only seconds old.
let captured = false;
export function setSessionLastVisit(t) { if (!captured) { captured = true; sessionLastVisit = Number(t) || 0; } }
// H3: links the reader just pulled in with the pill — marked new, and the scroll target.
export const appliedLinks = new Set();
const calm = () => { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };
export function scrollToFirstNew() { const el = document.querySelector('[data-newsince="1"]'); if (el) el.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'center' }); return !!el; }
// H2: [newer than the last visit, the rest]; no stored last visit → no boundary (null).
export function splitSeen(items, lv = sessionLastVisit) { if (!lv) return null; const a = [], b = []; for (const x of items || []) (isNewSince(x.pubDate, lv) || appliedLinks.has(x.link) ? a : b).push(x); return b.length ? [a, b] : null; }
export const sinceLabel = (lv = sessionLastVisit) => new Date(lv).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
export function getSessionLastVisit() { return sessionLastVisit; }
export const SEEN_MS = 1500;
export function isNewSince(ts, lastVisit) { const t = new Date(ts).getTime(); return !!lastVisit && Number.isFinite(t) && t > lastVisit; }
// R70: a number is only useful while it is small and recent. Above 99 it reads "99+"; once the last visit is
// more than 12 h old the pill says WHEN instead of how many ("New since yesterday"). Storage keeps the count.
export const capCount = n => (n > 99 ? '99+' : String(n));
export function sinceText(lv, now = Date.now()) {
  if (!lv || now - lv < 12 * 3600e3) return '';
  const d = new Date(lv), day0 = x => new Date(x).setHours(0, 0, 0, 0), days = Math.round((day0(now) - day0(lv)) / 864e5);
  if (days <= 0) return 'New since this morning';
  if (days === 1) return d.getHours() >= 18 ? 'New since last night' : 'New since yesterday';
  return `New since ${days < 7 ? d.toLocaleDateString([], { weekday: 'long' }) : d.toLocaleDateString([], { month: 'short', day: 'numeric' })}`;
}
export function pillLabel(count, label, lv = 0, now = Date.now()) { return count > 0 ? (sinceText(lv, now) ? `↑ ${sinceText(lv, now)}` : `↑ ${capCount(count)} new since ${label}`) : ''; }
export function pillShort(count, lv = 0, now = Date.now()) { return count > 0 ? `↑ ${sinceText(lv, now) || `${capCount(count)} new`}` : ''; }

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
