// R6 — For Me rail. Booth: rails.modules listed topHeadlines/alsoMoving/trending/connections and NO For Me.
// For Me hides when empty BY DESIGN (AV.2 A3, forMe.js header). The report must say WHY it is hidden.
import { selectForMe } from '../../src/modules/interests/forMe.js';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const now = Date.parse('2026-12-20T20:00:00Z'); const h = (n) => new Date(now - n * 3600e3).toISOString();
const key = (a) => a.title.slice(0, 48).toLowerCase();
const items = [
  { title: 'ERCOT issues conservation appeal as cold front hits Texas', pubDate: h(2) },
  { title: 'Kentucky Wildcats rally past Louisville in rivalry game', pubDate: h(80) },
  { title: 'Fed holds rates steady, signals two cuts in 2027', pubDate: h(1) },
];
let d = {}; selectForMe(items, { interests: [], storyKey: key, now, diag: d });
ok(d.hiddenReason === 'no-follows', `no follows → hiddenReason no-follows (${d.hiddenReason})`);
d = {}; selectForMe(items, { interests: [{ label: 'Bitcoin' }], storyKey: key, now, diag: d });
ok(d.hiddenReason === 'no-match-in-72h' && d.rows === 0, `follows with no match → no-match-in-72h (${d.hiddenReason})`);
d = {}; selectForMe(items, { interests: [{ label: 'ERCOT' }], storyKey: key, now, diag: d, excludeKeys: new Set([key(items[0])]) });
ok(d.hiddenReason === 'all-placed-higher' && d.placedHigher === 1, `match already placed higher (Top Headlines) → all-placed-higher (${d.hiddenReason})`);
d = {}; selectForMe(items, { interests: [{ label: 'Kentucky' }], storyKey: key, now, diag: d });
ok(d.hiddenReason === 'matches-older-than-72h' && d.stale === 1, `stale match → matches-older-than-72h (${d.hiddenReason})`);
d = {}; const rows = selectForMe(items, { interests: [{ label: 'ERCOT' }, { label: 'Fed' }], storyKey: key, now, diag: d });
ok(rows.length === 2 && d.rows === 2 && d.hiddenReason === null, `rows present → hiddenReason null (${rows.length})`);
ok(rows[0].because === 'ERCOT', 'rows keep the "because you follow" label');
console.log(fail ? `\nFAIL (${fail})` : '\nR6 FOR ME: ALL PASS'); process.exit(fail ? 1 : 0);
