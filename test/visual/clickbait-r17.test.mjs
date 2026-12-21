// R17 — clickbait / advice out of Top Headlines, Also Moving and the Briefing. Live (Dec 20): Business
// Top Headlines = three Motley Fool rows; Also Moving carried two more; the Briefing turned a Motley
// Fool headline into a false McDonald's dividend sentence. Titles below are the LIVE titles.
import { selectTopHeadlines, headlineQuality } from '../../src/modules/top-headlines/select.js';
import { selectAlsoMoving } from '../../src/modules/also-moving/select.js';
import { fiveThings } from '../../src/modules/briefing/fiveThings.js';
import { briefingInputOk, guardSentences, sentencesOf } from '../../src/modules/briefing/guard.js';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const now = Date.now(); const ago = m => new Date(now - m * 60e3).toISOString(); let n = 0;
const M = (source, title, min = 30, cat = 'business') => ({ source, title, cat, pubDate: ago(min), link: `https://x.example/${n++}`, _clusterSize: 1 });
const LIVE = [
  "NuScale Stock Has Lost About 80% in 2026. Here's the Price I Expect at the End of 2027.",
  'If Another Stock Market Crash Arrives, History Says What the First Year After the Bottom Looks Like',
  "Eli Lilly's CEO, David Ricks, Just Announced Great News for Investors",
  '3 Stocks to Buy Before 2027 and Hold for a Decade',
  'Could rogue AI agents empty my bank account? What experts say',
];
for (const t of LIVE) ok(!!headlineQuality(t), `rejected (${headlineQuality(t)}): ${t.slice(0, 60)}`);
const hard = [M('Reuters', 'Oil prices climb as OPEC+ weighs deeper output cuts', 20), M('CNBC Top News', 'Fed holds rates steady, signals two cuts next year', 25), M('Bloomberg', 'Treasury yields rise after hot inflation print', 35)];
const fool = LIVE.map((t, i) => M('Motley Fool', t, 10 + i));
// Top Headlines (Business lane, single-outlet fill on)
const rej = [];
const th = selectTopHeadlines([...fool, ...hard], { now, lane: 'business', keyOf: a => a.title.toLowerCase().slice(0, 60), max: 8, fillTo: 4, isCore: () => true, rejected: rej });
ok(!th.some(r => /Motley/.test(r.source) || LIVE.includes(r.title)), `Top Headlines: 0 live titles (rows: ${th.map(r => r.source).join(', ')})`);
ok(th.length >= 1, `hard-news rows still fill (${th.length})`);
// (b) single-outlet not on the allowlist, even with a clean title
const SA = M('Seeking Alpha', 'Oracle shares slide after cloud guidance cut', 15);
const lone = selectTopHeadlines([SA, ...hard], { now, lane: 'business', keyOf: a => a.title, fillTo: 4, rejected: rej });
ok(!lone.some(r => r.source === 'Seeking Alpha') && rej.some(r => r.reason === 'single-outlet-not-allowlisted'), 'a lone non-allowlisted outlet cannot fill Business Top Headlines next to allowlisted rows');
const only = selectTopHeadlines([SA, M('MarketWatch', 'Copper hits record on supply fears in Chile', 18)], { now, lane: 'business', keyOf: a => a.title, fillTo: 4 });
ok(only.length === 1, `thin data: exactly ONE fallback row keeps the module present (${only.length})`);
const tech = selectTopHeadlines([M('The Verge', 'Apple delays smart-home hub again', 15, 'tech'), M('TechCrunch', 'Chipmaker unveils new AI accelerator', 18, 'tech')], { now, lane: 'tech', keyOf: a => a.title, fillTo: 4 });
ok(tech.length === 2, `topic lanes keep their specialist-press fill (${tech.length})`);
// (b) max one row per outlet unless every row has ≥3 families
const two = selectTopHeadlines([M('Reuters', 'Oil prices climb as OPEC+ weighs deeper output cuts', 20), M('Reuters', 'Copper hits record on supply fears in Chile', 22)], { now, lane: 'business', keyOf: a => a.title, fillTo: 4, rejected: rej });
ok(two.length === 1 && rej.some(r => r.reason === 'outlet-cap'), `one row per outlet (${two.length})`);
// Also Moving
const am = selectAlsoMoving(fool.map(a => ({ ...a, _clusterSize: 3 })), { max: 5 });
ok(am.length === 0, `Also Moving: 0 live titles (${am.length})`);
// Briefing — deterministic 5 things
const five = fiveThings({ business: [...fool, ...hard] }, { now });
ok(!five.some(r => LIVE.includes(r.item.title)), `Briefing 5 things: 0 live titles (${five.length} rows)`);
// Briefing — AI input passes the same filter
ok(fool.every(a => !briefingInputOk(a)) && hard.every(briefingInputOk), 'AI input filter = the same quality gate');
// (d) the McDonald's sentence — the AI input (after the filter) never carried it
const inputs = hard.map(a => a.title).concat(['Senate passes defense bill after late-night vote']);
const g = guardSentences(sentencesOf("McDonald's is set to pay its first dividend as a Dividend King ahead of 2027. Oil prices climbed as OPEC+ weighed deeper output cuts. The Fed held rates steady and signaled two cuts next year."), inputs);
console.log('  dropped:', JSON.stringify(g.dropped));
ok(g.dropped.length === 1 && /McDonald/.test(g.dropped[0].sentence), 'McDonald\'s sentence dropped by the guard (droppedSentences)');
ok(g.kept.length === 2, `grounded sentences kept (${g.kept.length})`);
console.log(fail ? `\n${fail} FAILED` : '\nALL PASS'); process.exit(fail ? 1 : 0);
