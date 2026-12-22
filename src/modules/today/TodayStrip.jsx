// R49 H1 — the "Today" strip (phone Home only, TEXT ONLY). This stub is all that ships in the initial
// bundle: fixed-height ring row (CLS 0). Card building (cards.js) and the full-screen viewer are lazy.
import { useEffect, useRef, useState, lazy, Suspense } from 'react';
import { hook } from './hook.js';
const Viewer = lazy(() => import('./TodayViewer.jsx'));
const KEY = 'mnh_today_seen';
const day = () => new Date().toDateString();
const load = () => { try { const s = JSON.parse(localStorage.getItem(KEY)); return s && s.d === day() ? s.k : []; } catch { return []; } };
export function TodayStrip({ input, cats, onRead, onJumpNew }) {
  const [cards, setCards] = useState([]);
  const [open, setOpen] = useState(-1);
  const [seen, setSeen] = useState(load);
  const [voices, setVoices] = useState(null); // R48: live Voices posts, when the Voices store has some
  useEffect(() => { const f = e => setVoices(e.detail); window.addEventListener('mnh:voices', f); return () => window.removeEventListener('mnh:voices', f); }, []);
  const ref = useRef(input); ref.current = voices ? { ...input, voices } : input;
  // Rebuild once the feeds settle (never per feed), and never while the viewer is open.
  useEffect(() => {
    if (open >= 0) return undefined;
    const id = setTimeout(() => import('./cards.js').then(m => { const c = m.buildTodayCards(ref.current); setCards(c); hook({ todayRings: c.length - 1, cardsBuilt: c.length, voicesCardIncluded: c.some(x => x.kind === 'voice') }); }).catch(() => {}), 1200);
    return () => clearTimeout(id);
  }, [input.arts, input.breaking, input.since, voices, open < 0]); // eslint-disable-line react-hooks/exhaustive-deps
  const markSeen = (id) => setSeen(s => { if (s.includes(id)) return s; const k = [...s, id]; try { localStorage.setItem(KEY, JSON.stringify({ d: day(), k })); } catch { /* private mode */ } return k; });
  const rings = cards.filter(c => c.kind !== 'end');
  return (
    <section className="today-strip" aria-label="Today" data-no-swipe data-rings={rings.length}>
      {rings.length ? rings.map((c, i) => (
        <button key={c.id} type="button" className="today-ring" data-unread={seen.includes(c.id) ? '0' : '1'} style={{ '--ring': (cats[c.cat] || cats.general).color }}
          aria-label={`${c.label}: ${c.title}${seen.includes(c.id) ? '' : ' (unread)'}`} onClick={() => setOpen(i)}>
          <span className="today-glyph" aria-hidden="true">{c.glyph}</span><span className="today-name" aria-hidden="true">{c.short}</span>
        </button>
      )) : [0, 1, 2, 3, 4].map(i => <span key={i} className="today-ring today-ring--ph" aria-hidden="true"><span className="today-glyph"/></span>)}
      {open >= 0 && <Suspense fallback={null}><Viewer cards={cards} start={open} cats={cats} onSeen={markSeen} onClose={() => setOpen(-1)} onRead={onRead} onJumpNew={onJumpNew}/></Suspense>}
    </section>
  );
}
