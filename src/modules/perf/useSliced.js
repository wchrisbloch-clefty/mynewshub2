// R68 — values computed in short slices, off the render path. Both hooks keep showing the last value while
// the next one is computed, so a new batch of stories never blocks a tap. `make()` returns a fresh generator.
import { useEffect, useRef, useState, startTransition } from 'react';
import { drain, runSliced } from './sliced.js';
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
// A useMemo for heavy work. `now()` true → computed on the spot (small jobs). Otherwise in slices: the last value
// for this `resetKey` stays on screen until the new one is ready; with none yet, `pending` is returned.
export function useSlicedMemo(make, deps, { label, resetKey = '', now = () => false, pending } = {}) {
  const [, bump] = useState(0); const S = STORES.get(label.split(':')[0]) || new Map(); STORES.set(label.split(':')[0], S);
  const same = c => c && c.deps.length === deps.length && c.deps.every((d, i) => Object.is(d, deps[i]));
  const cur = S.get(resetKey);
  if (!same(cur) && now(cur ? cur.val : null)) S.set(resetKey, { deps, val: drain(make()) });
  useEffect(() => {
    if (same(S.get(resetKey))) return undefined;
    let dead = false;
    runSliced(make(), { label, cancelled: () => dead }).then(v => { if (dead || v === undefined) return; S.set(resetKey, { deps, val: v }); startTransition(() => bump(n => n + 1)); }).catch(e => { if (typeof console !== 'undefined') console.warn('[sliced]', label, e); });
    return () => { dead = true; };
  }, [resetKey, ...deps]); // eslint-disable-line react-hooks/exhaustive-deps
  const c = S.get(resetKey); return c ? c.val : pending;
}
