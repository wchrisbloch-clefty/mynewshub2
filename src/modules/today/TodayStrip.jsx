// Retired in Round 12 (R89): nothing imports this; the Today strip left phone Home.
// R49 H1 — the "Today" strip (phone Home only, TEXT ONLY). This stub is all that ships in the initial
// bundle. Card building (cards.js) and the full-screen viewer are lazy.
// R70: CB's phone showed five empty grey circles. They were placeholders, drawn whenever no card existed —
// before the first build (which restarted on every feed arrival) and for good if it built none. Now a circle is
// drawn only for a real card. Until the first build finishes the row's space is held EMPTY (nothing jumps);
// if that build has no cards the strip renders nothing and takes 0 px.
import { useEffect, useRef, useState, lazy, Suspense } from 'react';
import { runSliced } from '../perf/sliced.js';
import { hook } from './hook.js';
const Viewer = lazy(() => import('./TodayViewer.jsx'));
const KEY = 'mnh_today_seen';
let LAST = null; // null = not built yet; kept for this session so coming back to Home redraws at once
const day = () => new Date().toDateString();
const load = () => { try { const s = JSON.parse(localStorage.getItem(KEY)); return s && s.d === day() ? s.k : []; } catch { return []; } };
export function TodayStrip({ input, cats, ready = true, onRead, onJumpNew }) {
  const [cards, setCards] = useState(LAST);
  const [open, setOpen] = useState(-1);
  const [seen, setSeen] = useState(load);
  const [voices, setVoices] = useState(null); // R48: live Voices posts, when the Voices store has some
  useEffect(() => { const f = e => setVoices(e.detail); window.addEventListener('mnh:voices', f); return () => window.removeEventListener('mnh:voices', f); }, []);
  const ref = useRef(input); ref.current = voices ? { ...input, voices } : input;
  // Rebuild once the feeds settle (never per feed), and never while the viewer is open.
  useEffect(() => {
    if (open >= 0 || !ready) return undefined;
    let dead = false;
    const id = setTimeout(() => import('./cards.js').then(m => runSliced(m.buildTodayCardsGen(ref.current), { label: 'today', cancelled: () => dead }).then(c => c && { c, rings: m.ringsOf(c) })).then(got => {
      if (dead || !got) return; LAST = got; setCards(got); const { c, rings: R } = got;
      hook({ stripHidden: R.length ? null : 'no-cards', cardsBuilt: c.length, voicesCardIncluded: c.some(x => x.kind === 'voice') });
    }).catch(() => { if (!dead) setCards(g => g || { c: [], rings: [] }); }), LAST ? 1200 : 0); // the first build is not debounced
    return () => { dead = true; clearTimeout(id); };
  }, [input.arts, input.breaking, input.since, voices, open < 0, ready]); // eslint-disable-line react-hooks/exhaustive-deps
  const markSeen = (id) => setSeen(s => { if (s.includes(id)) return s; const k = [...s, id]; try { localStorage.setItem(KEY, JSON.stringify({ d: day(), k })); } catch { /* private mode */ } return k; });
  const rings = cards ? cards.rings : [];
  useEffect(() => { hook({ todayRings: rings.length, ringLabels: rings.map(x => ({ id: x.ids[0], glyph: x.glyph, label: x.label, n: x.count || x.n, hasGlyph: !!x.glyph })) }); }, [cards]); // R86: from the rings that are drawn
  if (cards && !rings.length) return null;
  return (
    <section className="today-strip" aria-label="Today" data-no-swipe data-rings={rings.length}>
      {rings.map((r, i) => { const unread = r.ids.some(id => !seen.includes(id)); return (
        <button key={i /* by slot: a rebuild swaps the content in place, nothing slides */} type="button" className="today-ring" data-unread={unread ? '1' : '0'} style={{ '--ring': (cats[r.cat] || cats.general).color }}
          aria-label={`${r.label === 'Break' ? 'Breaking' : r.label}${r.n > 1 ? `, ${r.n} stories` : ''}: ${r.title}${unread ? ' (unread)' : ''}`} onClick={() => setOpen(Math.max(r.start, cards.c.findIndex(c => r.ids.includes(c.id) && !seen.includes(c.id))))}>
          <span className="today-glyph" aria-hidden="true">{r.glyph}{r.n > 1 && <span className="today-count">{r.n}</span>}</span><span className="today-name" aria-hidden="true">{r.label}</span>
        </button>); })}
      {open >= 0 && <Suspense fallback={null}><Viewer cards={cards.c} start={open} cats={cats} onSeen={markSeen} onClose={() => setOpen(-1)} onRead={onRead} onJumpNew={onJumpNew}/></Suspense>}
    </section>
  );
}
