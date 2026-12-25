// R110 replaced the label rules here: a label is a curated name or a whole headline (trending-headlines-r110.test.mjs). What stays: which stories make a topic.
// R80 — Trending labels read like a headline (node; stories built around the Dec 22 report's labels).
import { topicRows } from '../../src/modules/threads/topics.js';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const now = Date.now(); let i = 0; const OUT = ['ESPN', 'CBS Sports', 'Yahoo Sports', 'Reuters', 'AP', 'CNN'];
const T = (...titles) => titles.map((title, k) => ({ title, source: OUT[k % OUT.length], cat: 'general', link: 'https://x/' + (++i), pubDate: new Date(now - (k + 1) * 3600e3).toISOString() }));
const FIX = {
  Eastwood: T('Clint Eastwood dies at 96, family says', 'Clint Eastwood, Hollywood legend, dies', 'Actor and director Clint Eastwood dies', 'Tributes pour in after Clint Eastwood dies'),
  'Las Vegas': T('NBA owners approve Las Vegas expansion team', 'Las Vegas expansion vote passes NBA board', 'What the Las Vegas expansion means for the league', 'Seattle and Las Vegas expansion moves ahead'),
  Caribbean: T('U.S. strikes another boat in the Caribbean, killing four', 'Caribbean boat strike by U.S. forces draws questions', 'U.S. says Caribbean boat carried drugs', 'Lawmakers question U.S. Caribbean boat campaign'),
  LeBron: T('LeBron James, Kevin Durant out with injury ahead of Christmas games', 'LeBron James injury update: star doubtful', 'Durant injury and LeBron James injury reshape Christmas slate', 'Kevin Durant injury: Rockets star listed out'),
  DeVito: T('Tommy DeVito, agent Sean Stellato part ways', 'Sean Stellato no longer represents Tommy DeVito', 'Tommy DeVito splits with agent Stellato', 'Stellato on Tommy DeVito: no hard feelings'),
  Bucks: T('Bucks fire GM Jon Horst after slow start', 'Jon Horst out as Bucks general manager', 'Bucks move on from Horst', 'Why the Bucks fired Jon Horst'),
  Portal: T('Florida State quarterback enters transfer portal', 'Transfer portal: Florida State loses another starter', 'Florida State hit hard by transfer portal', 'Transfer portal tracker: Florida State targets'),
  'Red Cross': T('Red Cross sells historic Washington headquarters for $300M', 'Red Cross to sell its DC headquarters', 'Red Cross headquarters sale draws concerns', 'American Red Cross HQ sale approved'),
  'CDC': T('CDC unveils new measles plan as cases climb', 'CDC measles plan drops vaccine messaging', 'What the CDC measles plan means for schools'),
  Eisenkot: T('Trump meets Eisenkot at Mar-a-Lago', 'Trump, Eisenkot meeting stirs Israeli politics', 'Eisenkot says Trump meeting was productive'),
};
const L = {};
for (const [k, items] of Object.entries(FIX)) { const r = topicRows(items, { now }); L[k] = r.map(x => x.term); console.log(`    ${k}: ${r.map(x => `"${x.term}" (was "${x.compact}")`).join(' · ') || 'no row'}`); }
const all = Object.values(L).flat();
ok(Object.values(L).every(x => x.length >= 1), 'every topic still makes a row');
ok(Object.keys(FIX).every(k => L[k].every(l => l === 'Red Cross HQ sale' || FIX[k].some(a => a.title === l))), 'every label is a whole headline or a curated name');
ok(!all.some(l => /James Durant|DeVito Stellato|Bucks Horst|Caribbean U\.?S/.test(l)), 'two names are never glued together');
ok(L.Portal.every(l => !/florida state/.test(l)) && all.every(l => !/\b(lebron|durant|devito|horst|eastwood|vegas|caribbean)\b/.test(l)), 'names keep their capitals (Florida State)');
ok(/Eastwood/.test(L.Eastwood[0]) && /dies/.test(L.Eastwood[0]), `Eastwood: "${L.Eastwood[0]}"`);
console.log(fail ? `\nFAIL (${fail})` : '\nTRENDING LABELS R80: ALL PASS'); process.exit(fail ? 1 : 0);
