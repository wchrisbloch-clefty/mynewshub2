// R97 — does the gate's rule mean anything? Reads recorded loads of ONE build (RECORD=1 on startup-live-r76, 28 a
// device), splits them at random into an "old" and a "new" side of 14, and counts how often the rule fails a build
// against itself (false alarm). Then every slice of the new side gets 30% longer: how often is that caught?
//   node test/visual/startup-prove-r97.mjs base-loads.jsonl
import { readFileSync } from 'node:fs';
import { summary, verdict, LOADS } from './startup-rule.mjs';
const rows = readFileSync(process.argv[2], 'utf8').trim().split('\n').map(l => JSON.parse(l)), N = +(process.env.N || 10000);
let seed = 97; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pct = n => `${(100 * n / N).toFixed(1)}%`; let bad = 0;
for (const name of [...new Set(rows.map(r => r.name))]) {
  const all = rows.filter(r => r.name === name), pick = { /* cross-check, printed only: few loads, so its two sides are never independent */ 'split in half': () => { const s = shuffle(all); return [s.slice(0, LOADS), s.slice(LOADS, LOADS * 2)]; }, 'drawn with repeats': () => [0, 1].map(() => Array.from({ length: LOADS }, () => all[Math.floor(rnd() * all.length)])) };
  for (const [how, draw] of Object.entries(pick)) {
    let alarm = 0, caught = 0; const why = {};
    for (let i = 0; i < N; i++) {
      const [o, n] = draw(), so = summary(o), f = verdict(so, summary(n)).filter(v => !v.pass); if (f.length) alarm++; for (const v of f) why[v.id] = (why[v.id] || 0) + 1;
      if (verdict(so, summary(n.map(l => ({ ...l, slice: l.slice * 1.3 })))).some(v => !v.pass)) caught++;
    }
    const good = alarm / N <= 0.05 && caught / N >= 0.9, judged = how !== 'split in half'; if (!good && judged) bad++;
    console.log(`${judged ? (good ? 'PASS' : 'FAIL') : 'also'} [${name}] ${all.length} loads, ${how}: false alarms ${pct(alarm)} (${Object.entries(why).map(([k, n]) => `${k} ${pct(n)}`).join(', ') || 'none'}) · +30% slices caught ${pct(caught)}`);
  }
}
process.exit(bad ? 1 : 0);
