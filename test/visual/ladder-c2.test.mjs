// C2 — confirmation ladder: Single source (1) → Developing (2+) → Confirmed (≥3 CORE families incl. ≥1
// WIRE, both from the existing registries). "Official" is OFF (no feed is marked primary; never inferred).
import { confirmationRung, RUNGS, OFFICIAL_ENABLED } from '../../src/modules/ladder/index.js';
import { readFileSync } from 'node:fs';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const M = (...srcs) => srcs.map(s => ({ source: s, title: 'x' }));
ok(confirmationRung(1, M('KHOU')).label === 'Single source', 'rung 1: Single source');
ok(confirmationRung(2, M('KHOU', 'Houston Chronicle')).label === 'Developing', 'rung 2: Developing (2 outlets)');
ok(confirmationRung(4, M('CNN', 'NBC News', 'CBS News', 'KHOU')).label === 'Developing', '≥3 core but NO wire → still Developing');
ok(confirmationRung(3, M('Reuters', 'CNN', 'NBC News')).label === 'Confirmed', 'rung 3: Confirmed (3 core incl. Reuters)');
ok(confirmationRung(3, M('AP News', 'CBS News', 'ABC News')).label === 'Confirmed', 'AP counts as the wire');
ok(confirmationRung(5, M('Reuters', 'KHOU', 'Breitbart', 'The Hill', 'Houston Chronicle')).label === 'Developing', 'one core wire + non-core outlets → Developing');
ok(confirmationRung(3, M('Reuters (Google News)', 'Reuters Business (Google News)', 'CNN')).label !== 'Confirmed', 'one newsroom under several feeds is ONE family (no false Confirmed)');
ok(!OFFICIAL_ENABLED && !Object.values(RUNGS).includes('Official'), '"Official" rung is OFF');
ok(confirmationRung(5, M('EIA Today in Energy', 'U.S. Department of Energy', 'FERC', 'Reuters', 'CNN')).label !== 'Official', 'a government source never yields "Official" (not inferred from names / tier)');
const app = readFileSync(new URL('../../src/App.jsx', import.meta.url), 'utf8');
ok(!/\$\{srcN\((a|hero)\)\} (sources|src)/.test(app) && (app.match(/className=\{`ladder ladder-\$\{L\.rung\}`\} data-outlets=\{L\.n\}/g) || []).length === 2 && (app.match(/\{rowMeta\(a, 'toh-(text|compact)-meta'\)\}/g) || []).length === 2, 'Top Stories hero + text + compact rows render the ladder (count kept in data-outlets)');
const th = readFileSync(new URL('../../src/modules/top-headlines/TopHeadlines.jsx', import.meta.url), 'utf8');
ok(/ladder ladder-/.test(th) && !/\$\{r\.outlets\} sources/.test(th), 'Top Headlines rows render the ladder');
const snap = readFileSync(new URL('../../src/modules/snapshot-card/SnapshotCard.jsx', import.meta.url), 'utf8');
ok(/ladder ladder-\$\{rung\.rung\}/.test(snap) && !/\{nSrc\} sources/.test(snap), 'cards render the ladder');
const css = readFileSync(new URL('../../src/global.css', import.meta.url), 'utf8');
ok(/\.ladder\{font-weight:600;\}/.test(css) && !/\.ladder[^{]*\{[^}]*(background|border)/.test(css), 'accent TEXT label — no new chip style (no fill/border)');
console.log(fail ? `\n${fail} FAILED` : '\nALL PASS'); process.exit(fail ? 1 : 0);
