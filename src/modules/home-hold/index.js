// R132 — HOME DRAWS ONCE. Nothing under the header is drawn before News is in and ranked. A return visit starts with the
// last saved Top Stories (under 6 hours old, saved order, real ages); what is new waits behind the "new stories" button.
// If News is still missing after 6 s, Top Stories from the other pages are shown and News waits behind the same button.
import { useEffect, useRef, useState } from 'react';
const KEY = 'v26_homeTop';
export const SAVED_MAX_MS = 6 * 36e5, LATE_MS = 6000;
const slim = m => ({ title: m.title, link: m.link, source: m.source, pubDate: m.pubDate, cat: m.cat, _opinion: m._opinion });
export const packTop = (rows, now = Date.now()) => ({ at: now, rows: rows.map(a => ({ ...slim(a), img: a.img, desc: a.desc, _tier: a._tier, importance: a.importance, _impParts: a._impParts, _members: (a._members || []).slice(0, 40).map(slim) })) });
export const freshTop = (r, now = Date.now()) => (r && Array.isArray(r.rows) && r.rows.length > 2 && now - r.at >= 0 && now - r.at < SAVED_MAX_MS ? r.rows : null);
export const saveTop = rows => { try { localStorage.setItem(KEY, JSON.stringify(packTop(rows))); } catch { /* no storage */ } };
const readTop = () => { try { return freshTop(JSON.parse(localStorage.getItem(KEY))); } catch { return null; } };
// stories of the live ranking that no row on screen tells
export function newRows(held, live, keyOf) {
  const seen = new Set((held || []).flatMap(h => [h, ...(h._members || [])]).flatMap(m => [keyOf(m), m.link]));
  return (live || []).filter(l => ![l, ...(l._members || [])].some(m => seen.has(keyOf(m)) || seen.has(m.link)));
}
// `rows`: News has stories · `loaded`: its feeds have answered, with or without. News that came back empty gets the 6 s too.
// → { ready: Home can be drawn · late: 6 s and News not in · key: the visit's key for held lists (1 = drawn early, until a refresh) · saved }
export function useHomeHold(on, rows, loaded, ts) {
  const ref = useRef(null); if (!ref.current) { const saved = on && !ts ? readTop() : null; ref.current = { saved, early: !!saved }; }
  const r = ref.current, [over, setOver] = useState(false), wait = on && !rows;
  useEffect(() => { if (!wait) return undefined; const id = setTimeout(() => setOver(true), LATE_MS); return () => { clearTimeout(id); setOver(false); }; }, [wait]);
  const late = wait && over && !loaded;
  if (!on) r.early = false; else if (late && !ts) r.early = true;
  if (ts && !r.first) r.first = ts;
  return { ready: !wait || (loaded && over), late, key: r.early && (!ts || ts === r.first) ? 1 : ts, saved: r.saved };
}
