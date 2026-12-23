// R93 — the pass/fail rule of the startup race, on made-up numbers. Pure.
import { summary, verdict, drift } from './startup-rule.mjs';
let fail = 0; const ok = (c, m) => { if (!c) fail++; console.log((c ? 'PASS ' : 'FAIL ') + m); };
const all = v => ({ p95: v, med: v, slice: v, gap: v }), passes = (o, n) => verdict(all(o), all(n)).every(v => v.pass), fails = (o, n) => verdict(all(o), all(n)).every(v => !v.pass);
ok(passes(100, 100), 'equal passes'); ok(passes(100, 80), 'faster passes'); ok(passes(100, 109), '9% worse passes');
ok(fails(67, 75), '12% and 8 ms worse fails'); ok(passes(25, 28), '12% but 3 ms worse passes'); ok(passes(100, 110), 'exactly 10% passes');
const one = verdict(all(100), { ...all(100), gap: 130 }); ok(one.filter(v => !v.pass).map(v => v.name).join() === 'longest frame gap', 'one bad number fails alone');
const s = summary([{ p95: 90, med: 40, slice: 30, gap: 150 }, { p95: 120, med: 50, slice: 44, gap: 100 }, { p95: 100, med: 60, slice: 20, gap: 250 }]);
ok(s.p95 === 100 && s.med === 50 && s.slice === 44 && s.gap === 250, 'p95 and median tap: median of loads; slice and gap: the longest of all loads');
ok(!drift(all(100), all(119)).length && drift(all(100), { ...all(100), med: 125 })[0].pct === 25, 'drift: only above 20% over Round 10');
console.log(fail ? `\nFAIL (${fail})` : '\nSTARTUP RULE R93: ALL PASS'); process.exit(fail ? 1 : 0);
