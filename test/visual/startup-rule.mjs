// R97 — the startup gate's rule. One run, LOADS counted loads per side, old and new alternating; no short first run and
// no rerun. A number FAILS when the new build is more than 10% AND more than 5 ms worse than the old one. Taps are
// POOLED over all loads of a side (a load has ~36 taps, so its own p95 was just its second-slowest tap). Slice and gap
// take the longest of each load, then the median over the loads; the worst load is printed, not judged. So that rare
// bad loads stay visible, the stutter check fails a build that freezes (> 250 ms) in several loads when the old did not.
export const LOADS = 14, STUTTER_MS = 250, STUTTER_NEW = 4, STUTTER_OLD = 1;
const asc = a => a.slice().sort((x, y) => x - y);
export const mid = a => { const s = asc(a), n = s.length; return n % 2 ? s[n >> 1] : (s[n / 2 - 1] + s[n / 2]) / 2; };
export const p95 = a => { const s = asc(a); return s[Math.ceil(s.length * 0.95) - 1]; };
const pool = loads => loads.flatMap(l => l.taps);
export const KEYS = [
  { id: 'p95', name: 'tap p95 (all taps pooled)', of: ls => p95(pool(ls)) },
  { id: 'med', name: 'median tap (all taps pooled)', of: ls => mid(pool(ls)) },
  { id: 'slice', name: 'longest slice (median of loads)', of: ls => mid(ls.map(l => l.slice)) },
  { id: 'gap', name: 'longest frame gap (median of loads)', of: ls => mid(ls.map(l => l.gap)) },
];
export const summary = loads => ({ ...Object.fromEntries(KEYS.map(k => [k.id, k.of(loads)])), stutters: loads.filter(l => l.gap > STUTTER_MS).length, worst: { slice: Math.max(...loads.map(l => l.slice)), gap: Math.max(...loads.map(l => l.gap)) } });
const pctOf = (o, n) => Math.round((n / o - 1) * 100);
export const verdict = (o, n) => [
  ...KEYS.map(k => ({ id: k.id, name: k.name, old: o[k.id], now: n[k.id], pct: pctOf(o[k.id], n[k.id]), pass: !(n[k.id] > o[k.id] * 1.1 && n[k.id] - o[k.id] > 5) })),
  { id: 'stutter', name: `loads with a frame gap over ${STUTTER_MS} ms`, old: o.stutters, now: n.stutters, pct: null, pass: !(n.stutters >= STUTTER_NEW && o.stutters <= STUTTER_OLD) },
];
// Drift guard: anything more than 20% above Round 10. Report only.
export const drift = (r10, n) => KEYS.filter(k => n[k.id] > r10[k.id] * 1.2).map(k => ({ name: k.name, r10: r10[k.id], now: n[k.id], pct: pctOf(r10[k.id], n[k.id]) }));
