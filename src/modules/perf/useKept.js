// R76 — a page rebuild that never holds the browser. React throws away a background render whenever a tap arrives
// and starts it again; `useMemo` results of the thrown-away render are lost, so on a slow iPad the same rebuild ran
// up to eight times in a row. `keep(name, fn, deps)` is a useMemo whose results survive that, so the second attempt
// carries on where the first stopped. And when the render was started by background data (`staged`), a long rebuild
// also PAUSES between pieces: it hands the browser back by suspending the transition — the page on screen stays
// exactly as it is — and resumes with every finished piece in hand. A render caused by the reader never pauses.
import { useEffect, useRef } from 'react';
import { yieldToBrowser, afterTap, tapPending, timed } from './sliced.js';
const same = (a, b) => a.length === b.length && a.every((d, i) => Object.is(d, b[i]));
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
export const PIECE_MS = 8;
const background = new WeakSet(); // values that only ever reach the page through startTransition
export const markBackground = v => { if (v && typeof v === 'object') background.add(v); return v; };
// React re-runs a state updater on every restart; this one answers the same question with the same object.
export const once = fn => { let p, r, done = false; return prev => { if (!done || prev !== p) { p = prev; r = fn(prev); done = true; } return r; }; };
const piece = g => { const t = now(); let r; do r = g.next(); while (!r.done && now() - t < 6); return r; };
export function useKept(page = '', budget = PIECE_MS) {
  const store = useRef(null); if (!store.current) store.current = new Map();
  const seen = useRef(null), pauses = useRef(0), inputs = { page }; useEffect(() => { seen.current = inputs; pauses.current = 0; });
  const t0 = now(); let staged = false;
  const keep = (name, fn, deps) => {
    const list = store.current.get(name) || []; const hit = list.find(e => same(e.deps, deps)); if (hit) return hit.val;
    keep.pause();
    const val = timed(name, fn); store.current.set(name, [{ deps, val }, ...list].slice(0, 3)); return val;
  };
  // The same for a piece that is itself long: `fn` is a generator, and the page may pause at any of its yields.
  keep.steps = (name, fn, deps) => {
    const list = store.current.get(name) || []; let e = list.find(x => same(x.deps, deps));
    if (!e) { keep.pause(); store.current.set(name, [e = { deps, gen: fn() }, ...list].slice(0, 3)); }
    while (e.gen) { const r = timed(name, () => piece(e.gen)); if (r.done) { e.val = r.value; e.gen = null; } else keep.pause(); }
    return e.val;
  };
  keep.pause = () => { if (staged && (tapPending() || now() - t0 > budget) && ++pauses.current < 150) throw yieldToBrowser().then(afterTap); }; // 150: never forever
  // An input that is on its way (not on screen yet) AND came in the background → only a transition can be rendering it.
  keep.watch = (name, v) => { inputs[name] = v; if (seen.current && seen.current.page === page && v !== seen.current[name] && v && typeof v === 'object' && background.has(v)) staged = true; return v; };
  return keep;
}
