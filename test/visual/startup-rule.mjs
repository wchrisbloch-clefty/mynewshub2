// R93 — the startup gate's rule. A number FAILS only when the new build is more than 10% AND more than 5 ms worse than
// the old build in the same run. `summary` turns the counted loads of one side into the four numbers.
const mid = a => { const s = a.slice().sort((x, y) => x - y), n = s.length; return n % 2 ? s[n >> 1] : (s[n / 2 - 1] + s[n / 2]) / 2; };
export const KEYS = [{ id: 'p95', name: 'tap p95 (median of loads)', of: mid }, { id: 'med', name: 'median tap', of: mid }, { id: 'slice', name: 'longest slice', of: a => Math.max(...a) }, { id: 'gap', name: 'longest frame gap', of: a => Math.max(...a) }];
export const summary = loads => Object.fromEntries(KEYS.map(k => [k.id, k.of(loads.map(l => l[k.id]))]));
const pctOf = (o, n) => Math.round((n / o - 1) * 100);
export const verdict = (o, n) => KEYS.map(k => ({ name: k.name, old: o[k.id], now: n[k.id], pct: pctOf(o[k.id], n[k.id]), pass: !(n[k.id] > o[k.id] * 1.1 && n[k.id] - o[k.id] > 5) }));
// Drift guard: anything more than 20% above Round 10. Report only.
export const drift = (r10, n) => KEYS.filter(k => n[k.id] > r10[k.id] * 1.2).map(k => ({ name: k.name, r10: r10[k.id], now: n[k.id], pct: pctOf(r10[k.id], n[k.id]) }));
