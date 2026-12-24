// R97 (was R93) — the pass/fail rule of the startup race, on made-up loads. Pure.
import { summary, verdict, drift, p95, LOADS } from './startup-rule.mjs';
let fail = 0; const ok = (c, m) => { if (!c) fail++; console.log((c ? 'PASS ' : 'FAIL ') + m); };
const load = (o = {}) => ({ taps: Array.from({ length: 36 }, (_, i) => 20 + i), slice: 27, gap: 100, ...o }), run = f => Array.from({ length: LOADS }, (_, i) => load(f ? f(i) : {}));
const race = (o, n) => verdict(summary(o), summary(n)), bad = (o, n) => race(o, n).filter(v => !v.pass).map(v => v.id).join();
const scale = k => () => ({ taps: load().taps.map(t => t * k), slice: 60 * k, gap: 100 * k }), at = v => run(() => ({ taps: [v], slice: v, gap: v }));
ok(LOADS === 14, 'one run of 14 loads'); ok(bad(run(), run()) === '', 'equal passes'); ok(bad(run(scale(1)), run(scale(0.8))) === '', 'faster passes');
ok(bad(run(), run(i => (i === 5 ? { slice: 90, gap: 900 } : {}))) === '', 'one bad load of 14 passes'); ok(summary(run(i => (i === 5 ? { gap: 900 } : {}))).worst.gap === 900, '… and its worst load is printed');
// Round 12's first phone run: 34-52 ms against 23-31 ms on every load
const o12 = [23, 25, 27, 28, 29, 30, 31], n12 = [34, 38, 41, 43, 45, 48, 52]; ok(bad(run(i => ({ slice: o12[i % 7] })), run(i => ({ slice: n12[i % 7] }))) === 'slice', 'Round 12, first phone run: 34-52 against 23-31 ms fails on slice');
ok(bad(run(), run(i => (i < 4 ? { gap: 300 } : {}))) === 'stutter', '4 stutters against 0 fails'); ok(bad(run(), run(i => (i < 3 ? { gap: 300 } : {}))) === '', '3 stutters against 0 passes');
ok(bad(run(i => (i < 2 ? { gap: 300 } : {})), run(i => (i < 4 ? { gap: 300 } : {}))) === '', '4 against 2 passes: the old build stutters too');
ok(bad(at(67), at(88)) === 'p95,med,slice,gap', '31% and 21 ms worse fails all four'); ok(bad(at(67), at(79)) === 'slice', '18%: only the slice, the number this gate is for, fails'); ok(bad(at(15), at(19)) === '', '27% but 4 ms worse passes'); ok(bad(at(100), at(115)) === '', 'exactly 15% passes');
// pooled: one load whose second-slowest tap is slow no longer moves p95; slow taps in every load do
ok(p95(Array.from({ length: 100 }, (_, i) => i + 1)) === 95, 'p95 of 1..100 is 95');
ok(bad(run(), run(i => (i % 2 ? { taps: load().taps.map((t, j) => (j > 33 ? t * 3 : t)) } : {}))) === '', 'taps are pooled: two slow taps in half of the loads (each such load would read p95 = 162) do not decide p95');
ok(bad(run(), run(() => ({ taps: load().taps.map((t, i) => (i > 30 ? t * 2 : t)) }))) === 'p95', 'slow taps in every load fail p95');
ok(!drift(summary(at(100)), summary(at(119))).length && drift(summary(at(100)), summary(run(() => ({ taps: [125], slice: 100, gap: 100 })))).length === 2, 'drift: only above 20% over Round 10');
console.log(fail ? `\nFAIL (${fail})` : '\nSTARTUP RULE R97: ALL PASS'); process.exit(fail ? 1 : 0);
