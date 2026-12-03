// ADD-8b: hero rule — the page lead is the highest-scoring cluster carried by >=2 CORE outlets within
// 6h, tie-broken toward a neutral wire headline (AP/Reuters). Falls back to null when nothing clears
// the bar (caller keeps its existing lead). coverageOf/scoreOf are injected so this is a pure test.
import { selectHero, isNeutralWire } from '../../src/modules/ranking/score.js';

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const NOW = Date.parse('2026-12-03T12:00:00Z');
const hAgo = h => new Date(NOW - h * 3600e3).toISOString();

// stub coverage: each item carries its own {core} count for the test
const coverageOf = a => ({ core: a._core || 0, specialist: 0, hasFan: false, hasAlt: false, hasLocal: false });
const scoreOf = a => a._score || 0;

ok(isNeutralWire('AP News') && isNeutralWire('Reuters') && !isNeutralWire('Fox News'), 'wire detection');

// 1) picks the >=2-core, in-window, highest score
{
  const items = [
    { title: 'A single-source scoop', _core: 1, _score: 100, pubDate: hAgo(1), img: 'x' },  // 1 core → excluded despite top score
    { title: 'Big story, broad coverage', _core: 3, _score: 60, pubDate: hAgo(2), img: 'x' },
    { title: 'Medium story', _core: 2, _score: 40, pubDate: hAgo(3), img: 'x' },
  ];
  const h = selectHero(items, { now: NOW, coverageOf, scoreOf });
  ok(h && h.title === 'Big story, broad coverage', 'picks highest-scoring >=2-core in-window (not the 1-core top score)');
}

// 2) a >6h-old cluster is excluded
{
  const items = [
    { title: 'Stale but huge', _core: 4, _score: 90, pubDate: hAgo(9), img: 'x' },
    { title: 'Fresh enough', _core: 2, _score: 30, pubDate: hAgo(2), img: 'x' },
  ];
  const h = selectHero(items, { now: NOW, coverageOf, scoreOf });
  ok(h && h.title === 'Fresh enough', '>6h cluster excluded, fresh >=2-core wins');
}

// 3) tie on score → neutral wire headline preferred
{
  const items = [
    { title: 'Cable version', source: 'Fox News', _core: 2, _score: 50, pubDate: hAgo(2), img: 'x' },
    { title: 'Wire version', source: 'AP News', _core: 2, _score: 50, pubDate: hAgo(2), img: 'x' },
  ];
  const h = selectHero(items, { now: NOW, coverageOf, scoreOf });
  ok(h && h.source === 'AP News', 'tie → neutral wire (AP) leads');
}

// 4) nothing qualifies → null (caller keeps its own lead; never regresses to none)
{
  const items = [
    { title: 'Lone outlet', _core: 1, _score: 80, pubDate: hAgo(1), img: 'x' },
    { title: 'Old wide', _core: 5, _score: 80, pubDate: hAgo(20), img: 'x' },
  ];
  ok(selectHero(items, { now: NOW, coverageOf, scoreOf }) === null, 'no >=2-core in-window → null');
}

// 5) missing injectors → null (safe)
ok(selectHero([{ _core: 3, pubDate: hAgo(1) }], { now: NOW }) === null, 'no coverageOf/scoreOf → null (safe)');

console.log(`\nHERO-RULE — ${fail} failures, ${pass} passed`);
console.log(fail === 0 ? 'ALL PASS' : 'FAILURES ABOVE');
process.exit(fail ? 1 : 0);
