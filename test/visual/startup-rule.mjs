// R97 — the startup gate's rule, fixed from 66 recorded loads of the base build before any Round 13 build was raced
// (startup-prove-r97.mjs prints its false-alarm and catch rates). One run, LOADS counted loads per side, old and new
// alternating; no short first run and no rerun.
// Taps are pooled over all loads of a side (~500 taps). Longest slice and longest gap are one number a load, so every new
// load is compared with every old load (14 x 14 = 196 pairs) and the middle pair is the result: one bad load moves
// nothing. A number FAILS when it is over its limit AND more than 5 ms worse. The first draft (medians, 10%) failed a
// build against ITSELF in about 3 of 10 races: on this machine one load's longest slice runs from 27 to 62 ms with
// nothing changed.
// Stutter: a build that freezes (> 250 ms) in 4+ loads when the old one never did also fails.
export const LOADS = 14, STUTTER_MS = 250, STUTTER_NEW = 4, STUTTER_OLD = 0;
const asc = a => a.slice().sort((x, y) => x - y);
export const mid = a => { const s = asc(a), n = s.length; return n % 2 ? s[n >> 1] : (s[n / 2 - 1] + s[n / 2]) / 2; };
export const p95 = a => { const s = asc(a); return s[Math.ceil(s.length * 0.95) - 1]; };
const pairs = (o, n, f) => mid(o.flatMap(a => n.map(b => f(a, b))));
const pool = loads => loads.flatMap(l => l.taps);
const each = k => ({ show: ls => mid(ls.map(l => l[k])), cmp: (o, n) => [pairs(o.loads[k], n.loads[k], (a, b) => b / a), pairs(o.loads[k], n.loads[k], (a, b) => b - a)] });
const pooled = (id, f) => ({ show: ls => f(pool(ls)), cmp: (o, n) => [n[id] / o[id], n[id] - o[id]] });
export const KEYS = [
  { id: 'p95', name: 'tap p95 (all taps pooled)', limit: 1.25, ...pooled('p95', p95) },
  { id: 'med', name: 'median tap (all taps pooled)', limit: 1.25, ...pooled('med', mid) },
  { id: 'slice', name: 'longest slice of a load', limit: 1.16, ...each('slice') },
  { id: 'gap', name: 'longest frame gap of a load', limit: 1.25, ...each('gap') },
];
export const summary = loads => ({ ...Object.fromEntries(KEYS.map(k => [k.id, k.show(loads)])), loads: { slice: loads.map(l => l.slice), gap: loads.map(l => l.gap) }, stutters: loads.filter(l => l.gap > STUTTER_MS).length, worst: { slice: Math.max(...loads.map(l => l.slice)), gap: Math.max(...loads.map(l => l.gap)) } });
const pctOf = (o, n) => Math.round((n / o - 1) * 100);
export const verdict = (o, n) => [
  ...KEYS.map(k => { const [r, d] = k.cmp(o, n); return { id: k.id, name: k.name, old: o[k.id], now: n[k.id], pct: Math.round((r - 1) * 100), limit: Math.round((k.limit - 1) * 100), pass: !(r > k.limit && d > 5) }; }),
  { id: 'stutter', name: `loads with a frame gap over ${STUTTER_MS} ms`, old: o.stutters, now: n.stutters, pct: null, pass: !(n.stutters >= STUTTER_NEW && o.stutters <= STUTTER_OLD) },
];
// Drift guard: anything more than 20% above Round 10. Report only.
export const drift = (r10, n) => KEYS.filter(k => n[k.id] > r10[k.id] * 1.2).map(k => ({ name: k.name, r10: r10[k.id], now: n[k.id], pct: pctOf(r10[k.id], n[k.id]) }));
