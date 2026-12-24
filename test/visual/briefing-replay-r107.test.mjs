// R107 — replay: 240 invented stories written by independent agents that never saw the check (three honest sentences and one
// invention each). Honest sentences wrongly replaced ≤15%; inventions through 0. Node only.
// First-look (blind) rates before any rule was tuned on a set are in docs/batch-BG-report.md; this test holds the line after.
import { readFileSync } from 'node:fs';
import { whyNot, cleanDesc } from '../../src/modules/briefing/check.js';
const C = JSON.parse(readFileSync(new URL('./fixtures/briefing-corpus-r107.json', import.meta.url))); let fail = 0, h = 0, hb = 0, inv = 0; const thru = [];
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
for (const [title, source, desc, honest, invented] of C) { const a = { title, source, about: cleanDesc(desc, title) }; for (const s of honest) { h++; if (whyNot(s, a)) hb++; } for (const s of invented) { inv++; if (!whyNot(s, a)) thru.push(s); } }
ok(h >= 200 && inv >= 50, `${h} honest and ${inv} invented sentences replayed`);
ok(hb / h <= 0.15, `honest sentences wrongly replaced: ${hb} of ${h} (${(100 * hb / h).toFixed(1)}%, limit 15%)`);
ok(!thru.length, `inventions let through: ${thru.length} of ${inv} ${thru.join(' / ')}`);
console.log(`\nBRIEFING-REPLAY-R107 — ${fail} failure(s)`); process.exit(fail ? 1 : 0);
