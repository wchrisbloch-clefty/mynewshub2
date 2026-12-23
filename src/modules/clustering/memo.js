// R68: ONE bounded per-key memo. Startup recomputed the same per-TITLE features (bigrams, cluster key,
// tokens) in every page pass; each is a pure function of its key, so it is computed once.
// Callers must not mutate the returned value. R76: two generations, not a wipe — with ~1,700 stories a full cache
// used to start over in the middle of a loop that reads every title, so each step recomputed all of them.
export function memo1(fn, cap = 8000) {
  let m = new Map(), old = new Map();
  return (k) => {
    let v = m.get(k); if (v !== undefined) return v;
    v = old.get(k); if (v === undefined) v = fn(k);
    if (m.size >= cap) { old = m; m = new Map(); }
    m.set(k, v); return v;
  };
}
// The same for a STORY: the answer depends only on these fields, whichever copy of the object is asked about.
export function memoStory(fn, cap = 8000) {
  const m = memo1(k => ({ k, v: undefined, set: false }), cap);
  return a => { if (!a) return fn(a); const e = m(`${a.title}\u0000${a.source}\u0000${a.link || a.url || ''}\u0000${a.cat || ''}\u0000${a.section || ''}\u0000${a.desc || ''}`); if (!e.set) { e.v = fn(a); e.set = true; } return e.v; };
}
