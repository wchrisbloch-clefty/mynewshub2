// AI4.2 — developing rail: newest CORE-outlet items in the last 90 min, deduped, Breaking flagged.
import { developingItems } from '../../src/modules/developing-rail/select.js';

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL:', m); } };
const now = Date.parse('2026-12-08T12:00:00Z');
const ago = (min) => new Date(now - min * 60000).toISOString();
const isCore = (s) => ['Reuters', 'AP News', 'CNN', 'CNBC'].includes(s);

const items = [
  { title: 'Senate passes the energy bill in a late vote', link: 'a', source: 'Reuters', pubDate: ago(17) },
  { title: 'Markets rally on the Fed decision today', link: 'b', source: 'CNBC', pubDate: ago(5) },
  { title: 'Breaking refinery explosion near the ship channel', link: 'c', source: 'AP News', pubDate: ago(56), isAlert: true },
  { title: 'An old core story from this morning', link: 'd', source: 'CNN', pubDate: ago(200) },      // >90m → out
  { title: 'A blog take on the energy bill', link: 'e', source: 'Random Blog', pubDate: ago(3) },      // non-core → out
  { title: 'Senate passes the energy bill in a late vote', link: 'f', source: 'AP News', pubDate: ago(20) }, // dup title → out
  { title: 'Future-dated junk', link: 'g', source: 'Reuters', pubDate: ago(-10) },                     // future → out
];

const r = developingItems(items, { now, isCore, max: 5 });
ok(r.length === 3, 'only the 3 fresh, core, distinct items kept');
ok(r[0].link === 'b' && r[0].ageMin === 5, 'freshest first (CNBC 5m)');
ok(r[1].link === 'a' && r[2].link === 'c', 'then 17m then 56m');
ok(r.every((x) => x.ageMin <= 90), 'none older than 90 min');
ok(r.find((x) => x.link === 'c').breaking === true, 'breaking row flagged');
ok(!r.find((x) => x.link === 'a').breaking, 'non-breaking not flagged');
ok(!r.some((x) => x.source === 'Random Blog'), 'non-core excluded');
ok(!r.some((x) => x.link === 'd' || x.link === 'g'), 'stale + future excluded');

// cap + empty
ok(developingItems(Array.from({ length: 20 }, (_, i) => ({ title: 't' + i, link: 'k' + i, source: 'Reuters', pubDate: ago(i + 1) })), { now, isCore, max: 5 }).length === 5, 'capped at max');
ok(developingItems([], { now, isCore }).length === 0, 'empty input → empty');
ok(developingItems(null, { now, isCore }).length === 0, 'null input → empty');

console.log(`\nDEVELOPING-RAIL — ${fail} failures, ${pass} passed`);
console.log(fail ? 'FAIL' : 'ALL PASS');
process.exit(fail ? 1 : 0);
