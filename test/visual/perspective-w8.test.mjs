// W8 (AV): source perspective labels. Controversial sources are included and clearly labelled —
// perspectiveOf maps alt outlets → 'alt' ("Alt view") and satire outlets → 'satire' ("Satire");
// mainstream sources get no chip. Pure test over the perspective registry.
import { perspectiveOf, perspectiveLabel } from '../../src/modules/perspective/index.js';

let fail = 0; const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };

for (const s of ['Breitbart', 'The Daily Wire', 'ZeroHedge']) ok(perspectiveOf({ source: s }) === 'alt', `${s} → alt`);
for (const s of ['The Babylon Bee', 'The Onion']) ok(perspectiveOf({ source: s }) === 'satire', `${s} → satire`);
for (const s of ['Reuters', 'AP News', 'The New York Times', 'Bloomberg']) ok(perspectiveOf({ source: s }) === null, `${s} → no chip (mainstream)`);

ok(perspectiveLabel('alt') === 'Alt view', 'alt label = "Alt view"');
ok(perspectiveLabel('satire') === 'Satire', 'satire label = "Satire"');
ok(perspectiveLabel(null) === null, 'no label for a mainstream source');
// a bare string works too (source-name form)
ok(perspectiveOf('Breitbart') === 'alt', 'perspectiveOf accepts a bare source string');

console.log(`\nPERSPECTIVE-W8 — ${fail ? fail + ' FAIL' : 'ALL PASS'}`);
process.exit(fail ? 1 : 0);
