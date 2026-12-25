// R88 — suggestion chips from Trending rows + names in the news. Pure. Baseline on the same stories: raw word pairs.
import { topicRows } from '../../src/modules/threads/topics.js';
import { searchChipsGen, chipOf } from '../../src/modules/search-chips/index.js';
import { drain } from '../../src/modules/perf/sliced.js';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const now = Date.UTC(2026, 11, 23, 23), F = ['BBC', 'NPR', 'CNN', 'Reuters', 'ESPN', 'CBS News', 'Fox News', 'Politico', 'The Guardian', 'Axios']; let n = 0;
const S = (titles, cat = 'general') => titles.map((title, i) => ({ title, link: `https://ex.com/${n++}`, source: F[i % F.length], cat, pubDate: new Date(now - (1 + i * 0.4) * 3600e3).toISOString() }));
const arts = { general: [
  ...S(['Clint Eastwood, tough-guy movie star and director, dies at 96', 'Clint Eastwood dies at 96', 'Actor and director Clint Eastwood dead at 96', 'Oscar winner Clint Eastwood dies at age 96', 'Tributes pour in for Clint Eastwood after his death at 96']),
  ...S(['Shoppers rush stores two days before Christmas', 'Post office adds trucks for Christmas packages', 'Church choir readies for Christmas Eve service', 'Airports expect record Christmas crowds']) ],
  sports: S(['Florida State quarterback to enter transfer portal', 'Star receiver plans to enter transfer portal', 'Ohio State linebacker will enter transfer portal', 'Two starters enter transfer portal after bowl loss'], 'sports') };
const rows = topicRows(Object.values(arts).flat(), { now }); const chips = drain(searchChipsGen(rows, arts)), t = chips.map(c => c.text);
console.log('    rows:', rows.map(r => r.term).join(' | ')); console.log('    chips:', JSON.stringify(chips));
ok(t.some(x => x === 'Clint Eastwood') && !t.includes('Eastwood'), 'R121: as printed, "Clint Eastwood", and no "eastwood" beside it');
ok(!t.some(x => /^christmas$/.test(x)), 'R112: a holiday alone is no chip');
ok(t.includes('transfer portal') && !t.some(x => x === 'transfer' || /enter/.test(x)), '"transfer portal"; no "transfer", no "enter transfer"');
ok(t.length <= 6 && t.every((a, i) => t.every((b, j) => i === j || !b.includes(a))), `≤6 chips (${t.length}), none inside another`);
const all = Object.values(arts).flat().map(a => a.title.toLowerCase()); ok(t.every(x => all.filter(a => a.includes(x.toLowerCase())).length >= 2), 'every chip finds ≥2 stories in the plain "contains" search');
ok(chips.every(c => /^(thread:|entity$)/.test(c.from)), 'each chip says where it came from');
ok(chipOf({ term: 'Red Cross HQ sale', lead: 'Trump says planned purchase of Red Cross HQ would be a donation', titles: new Set(['trump says planned purchase of red cross hq would be a donation', 'red cross headquarters sale draws questions', 'trump library foundation buying red cross headquarters']) }) === 'red cross', 'a label nobody prints ("Red Cross HQ sale") becomes the part they do: "red cross"');
ok(drain(searchChipsGen([], {})).length === 0, 'nothing loaded → no chips');
console.log(fail ? `\nFAIL (${fail})` : '\nSEARCH CHIPS R88: ALL PASS'); process.exit(fail ? 1 : 0);
