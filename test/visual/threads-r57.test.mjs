// R57 — threads above events + the "this/account" false merge. Titles VERBATIM from CB's live reports. MOCKED.
import { buildThreads, threadOf } from '../../src/modules/threads/index.js';
import { linkVia } from '../../src/modules/top-stories/event.js';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
let k = 0; const R = (title, extra = {}) => ({ key: 'k' + (++k), link: 'https://x/' + k, title, cat: 'general', source: 'S' + k, pubDate: new Date().toISOString(), members: [{ title, link: 'https://x/' + k }], ...extra });
const keyOf = a => a.title;
// A) the "this + account" pair never links
const a1 = R("SpaceX shares are landing in 'Trump accounts.' This is the best way to use that investment.");
const a2 = R("'This keeps me awake at night': Could rogue AI agents empty my bank account and life savings?");
ok(!linkVia(a1, a2), 'A: "this" is never an entity; "account" alone is not evidence → not linked');
// B) Business page
const biz = { hero: R('Chip stocks fall after House passes bill tightening AI export controls'),
  ts2: R('US Stocks Set to Snap Four-Day Advance on Stricter Chip Rules'),
  topNow: R("Explainer: How a new US bill aims to limit chip access for China's AI giants"),
  also: R("Congress Unanimously Passes Sweeping China Chip Crackdown, Drawing Europe's Ire"),
  other: R('Fed holds rates steady, signals two cuts next year') };
const B = buildThreads([biz.hero, biz.ts2, biz.other], [biz.topNow, biz.also, biz.other], { keyOf });
ok(B.shown.map(x => x.title).join('|') === [biz.hero.title, biz.other.title].join('|'), `Business: Top Stories keep ONE chip lead (${B.shown.length} shown)`);
ok(B.report.length === 1 && B.report[0].hiddenRows === 3 && B.hiddenKeys.has(biz.topNow.title) && B.hiddenKeys.has(biz.also.title), `Business: 1 lead + 3 related (${JSON.stringify(B.report)})`);
ok(!B.hiddenKeys.has(biz.other.title), 'Business: unrelated story untouched');
// Home page
const home = { ts: R('Congress passes sweeping measures to keep AI chips out of China'), also: R("Nvidia stock sinks, leading the chip sector lower as export bill heads to Trump's desk"),
  brk: R('House unanimously passes chip export control package after Senate does the same', { _breakingWhy: '8 outlets · 12m' }) };
const H = buildThreads([home.ts], [home.also, home.brk], { keyOf });
ok(H.report[0].hiddenRows === 1 && H.hiddenKeys.has(home.also.title), 'Home: Also Moving chip angle folds under the Top Stories lead (+1 related)');
ok(!H.hiddenKeys.has(home.brk.title), 'a thread never hides a Breaking item');
// unrelated chip-free / non-policy titles stay out of the thread
ok(threadOf('Apple unveils new M5 chip for MacBook Pro') === null, 'a product-launch chip story is not the export thread');
ok(threadOf('Lays potato chip prices rise') === null, 'no false thread on "chip" alone');
// N1 / N2 / Buffalo still unlinked (R53 fixtures)
ok(!linkVia(R('Longtime Houston TV anchor delivers heartfelt farewell to KPRC 2'), R('Longtime Texas TV anchor Katy Blakey leaving NBC 5 after 12 years')), 'N1 still unlinked');
ok(!linkVia(R("An Emirati firm with Trump family ties wanted a Venezuela gold mine. The White House's help sparked a fight"), R("Can NABEP's Oil Expansion Help Revive Venezuela?")), 'N2 still unlinked');
ok(!linkVia(R('Buffalo supermarket shooter convicted of federal hate crimes and could get death sentence'), R('Feds shut down New York adult daycare program, citing fraud')), 'Buffalo vs adult-daycare still unlinked');
console.log(`\nTHREADS-R57 — ${fail} failure(s)`); console.log(fail ? 'FAIL' : 'ALL PASS'); process.exit(fail ? 1 : 0);
