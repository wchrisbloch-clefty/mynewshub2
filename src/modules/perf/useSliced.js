// R68 — values computed in short slices, off the render path. Both hooks keep showing the last value while
// the next one is computed, so a new batch of stories never blocks a tap. `make()` returns a fresh generator.
import { useEffect, useRef, useState, startTransition } from 'react';
import { runSliced } from './sliced.js';
import { markBackground } from './useKept.js';
export function useSliced(make, deps, { label, initial = null } = {}) {
  const [val, setVal] = useState(initial);
  useEffect(() => {
    let dead = false;
    runSliced(make(), { label, cancelled: () => dead }).then(v => { if (!dead && v !== undefined) startTransition(() => setVal(v)); }).catch(e => { console.warn('[sliced]', label, e); });
    return () => { dead = true; };
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
  return val;
}
const STORES = new Map(); // outlives the page component: coming back to a page shows its last value at once
let seq = 0;
// A useMemo for heavy work. `now()` true → computed on the spot (small jobs). Otherwise in slices: the last value
// for this `resetKey` stays on screen until the new one is ready; with none yet, `pending` is returned.
// R76: a finished value carries a number and is shown only once this component has been told about it, inside the
// transition — a tap that renders first still sees the old one, so it never has to rebuild the page itself.
export function useSlicedMemo(make, deps, { label, resetKey = '', now = () => false, pending, pause } = {}) {
  const [told, tell] = useState(() => seq); const S = STORES.get(label.split(':')[0]) || new Map(); STORES.set(label.split(':')[0], S);
  const same = c => c && c.deps.length === deps.length && c.deps.every((d, i) => Object.is(d, deps[i]));
  const cur = S.get(resetKey), quick = useRef([]); let spot = null; // `quick`: a restarted background render and the screen's own render have different deps
  if (!same(cur) && now(cur ? cur.val : null)) { 
    spot = quick.current.find(same); if (!spot) quick.current = [spot = { deps, gen: make(), id: 0 }, ...quick.current].slice(0, 3);
    while (spot.gen) { const r = spot.gen.next(); if (r.done) { spot.val = r.value; spot.gen = null; } else if (pause) pause(); } // a background render may stop here and go on later
  }
  useEffect(() => {
    if (spot) S.set(resetKey, spot);
    if (same(S.get(resetKey))) return undefined;
    let dead = false;
    runSliced(make(), { label, cancelled: () => dead }).then(v => {
      if (dead || v === undefined) return; const was = S.get(resetKey);
      if (was && was.val === v) { S.set(resetKey, { ...was, deps }); return; } // nothing changed → nothing to redraw
      const id = ++seq; S.set(resetKey, { deps, val: markBackground(v), id, was: was && { val: was.val } }); startTransition(() => tell(id));
    }).catch(e => { if (typeof console !== 'undefined') console.warn('[sliced]', label, e); });
    return () => { dead = true; };
  }, [resetKey, ...deps]); // eslint-disable-line react-hooks/exhaustive-deps
  const c = spot || S.get(resetKey); if (!c) return pending;
  return c.id > told ? (c.was ? c.was.val : pending) : c.val;
}
