// AR4.1 + AR4.2 — cross-module dedupe (developingItems `exclude`) + trend hygiene (adult / non-English
// / context-required for Beyond).
import { selectTopHeadlines } from '../../src/modules/top-headlines/select.js'; // AV.2 A2: Developing retired → Top Headlines
import { isAdultTrend, isNonEnglishTrend, hasTrendContext, keepLite, keepTrend } from '../../lib/trend-denylist.js';

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL:', m); } };
const sk = (s) => String(s || '').slice(0, 60).toLowerCase().replace(/\s+/g, '');
const keyOf = (a) => sk((a && a.title) || a || ''); // matches App.jsx storyKey: reads the article's title
const now = Date.now();
const art = (title, source, agoMin, cat = 'general') => ({ title, link: 'https://x/' + encodeURIComponent(title), source, cat, pubDate: new Date(now - agoMin * 60000).toISOString() });

// ── AR4.1: developingItems excludes keys already claimed by Top Stories ──
const items = [
  art('Houston refinery fire forces evacuation of Pasadena homes', 'Reuters', 5), art('Houston refinery fire forces evacuation of Pasadena homes', 'AP', 6),   // 2 sources → eligible
  art('Senate passes stopgap bill as Schumer and Thune strike deal', 'CNN', 10), art('Senate passes stopgap bill as Schumer and Thune strike deal', 'BBC', 11),
];
const noExcl = selectTopHeadlines(items, { keyOf, now, isCore: () => true });
ok(noExcl.length === 2, `developing: 2 clusters without exclude (got ${noExcl.length})`);
const withExcl = selectTopHeadlines(items, { keyOf, now, isCore: () => true, exclude: new Set([sk('Houston refinery fire forces evacuation of Pasadena homes')]) });
ok(withExcl.length === 1 && sk(withExcl[0].title) === sk('Senate passes stopgap bill as Schumer and Thune strike deal'), 'developing: excluded Top-Stories key is dropped, next candidate kept');

// ── AR4.2: adult denylist ──
ok(isAdultTrend('Missionary position') === true, 'adult: "Missionary position" blocked');
ok(isAdultTrend('Houston Rockets') === false, 'adult: ordinary news passes');

// ── AR4.2: non-English ──
ok(isNonEnglishTrend('servicio de ciudadanía e inmigración de los estados unidos') === true, 'non-English Spanish query blocked');
ok(isNonEnglishTrend('Texas QB Arch Manning') === false, 'English headline passes');

// ── AR4.2: context required (Beyond) ──
ok(hasTrendContext({ term: 'dickert' }) === false, 'no-context bare name → no context');
ok(hasTrendContext({ term: 'Fed holds rates', matchedKey: 'k1' }) === true, 'matched news headline → has context');
ok(hasTrendContext({ term: 'X', extCount: 2 }) === true, 'two corroborating signals → has context');
ok(hasTrendContext({ term: 'Y', seeded: true }) === true, 'seeded in-lane (outlet count) → has context');

// ── keepLite vs keepTrend ──
const excl = new Set([sk('Already shown')]);
ok(keepLite({ term: 'Red Wings vs Devils' }, { exclude: excl, keyOf }) === true, 'keepLite: lets a context-less chip through (In-your-world)');
ok(keepTrend({ term: 'Red Wings vs Devils' }, { exclude: excl, keyOf }) === false, 'keepTrend: drops the context-less chip (Beyond)');
ok(keepTrend({ term: 'Already shown', matchedKey: 'k' }, { exclude: excl, keyOf }) === false, 'keepTrend: drops a chip already shown in a higher module (dedupe)');
ok(keepTrend({ term: 'Missionary position', matchedKey: 'k' }) === false, 'keepTrend: adult dropped even with a match');

console.log(`\nTREND-HYGIENE-AR4 — ${fail} failures, ${pass} passed`);
console.log(fail ? 'FAIL' : 'ALL PASS');
process.exit(fail ? 1 : 0);
