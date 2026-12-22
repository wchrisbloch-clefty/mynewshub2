// R67 — merge evidence is entity+event, ≥2 real shared words, an identical quote (≥4 words) or the same event
// key. The 7 false pairs of CB's 2026-12-22 Home report stay apart; the true merges stay merged. Titles are
// verbatim where the spec quotes them; those marked (r) are reconstructed around the quoted words. MOCKED.
import { linkVia, mergeSameEvent } from '../../src/modules/top-stories/event.js';
import { buildThreads } from '../../src/modules/threads/index.js';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
let k = 0; const now = Date.now();
const R = (title, cat = 'general') => { const id = 'k' + (++k); return { key: id, link: 'https://x/' + id, title, cat, source: 'S' + k, pubDate: new Date(now - k * 60000).toISOString(), members: [{ title, link: 'https://x/' + id, source: 'S' + k }] }; };
const FALSE = [
  ['Tripledemic of Flu, Covid and RSV', 'Tens of thousands without power as winter storms threaten holiday travel', 'words:winter+threaten'],
  ['Winter tripledemic of Flu, Covid and RSV threatens hospitals', 'Tens of thousands without power as winter storms threaten holiday travel', 'words:winter+threaten (r)'],
  ['Shell to sell Silicon Ranch stake to Apollo', 'Comcast co-CEO sells Versant stake', 'words:sell+stake'],
  ["Gold hit a wall in 2026. Here's what analysts think is next", "Shopify Stock Is Back Near Its Record High. Here's What I Think", 'words:here+think (r)'],
  ['US finalizes policy easing curbs on compounding of unapproved peptides', "Congress' AI policy feels like bringing a chainsaw to surgery with chip curbs", 'topic:export-controls+word:policy (r)'],
  ['China warns of countermeasures if US proceeds with AI export controls', 'Reckitt Benckiser Shares Fall After China Ad Crackdown', 'topic:export-controls+word:china'],
  ['Anthropic and OpenAI announce new models', 'OpenAI is loosening restrictions on its models for cybersecurity pros', 'entity:openai+word:model', 'rel'],
  ['Roblox to settle FTC lawsuit over child safety', 'Roblox, Snapchat sued by Texas family over child exploitation', 'entity:roblox+word:child (r)', 'rel'],
];
for (const [a, b, was, rel] of FALSE) {
  const x = R(a), y = R(b); const g = mergeSameEvent([x, y]);
  ok(g.length === 2 && !linkVia(x, y), `not merged (was ${was}): "${a.slice(0, 44)}" / "${b.slice(0, 44)}"`);
  if (rel) { const t = buildThreads([x], [y], { keyOf: i => i.title }); ok(t.report.length === 1 && t.report[0].related.length === 1, `  … shown as a related angle instead (${(t.report[0] || { related: [{}] }).related[0].via})`); }
  else ok(!buildThreads([x], [y], { keyOf: i => i.title }).report.some(r => r.related.length), '  … and not related either');
}
const KEEP = [
  ['Reed presses Hegseth at Senate hearing', 'Hegseth to testify before Senate committee Jan. 12, Reed says', 'Reed/Hegseth'],
  ['CDC unveils measles plan as cases climb', 'CDC releases new measles elimination plan', 'CDC measles'],
  ['Maradona medical team found guilty in his death', 'Maradona verdict: doctors convicted over his death', 'Maradona verdict'],
  ["S&P Lowers Nvidia's Credit Rating", "S&P lowers Nvidia credit rating outlook on export bill", 'S&P Nvidia rating'],
  ['Georgia judge dismisses election case', 'Georgia judge tosses election interference case', 'Georgia judge'],
  ['Vance booed at arena: "Get your a** up here"', 'JD Vance heckler told "Get your a** up here" by crowd', 'Vance quote'],
  ['Andrew convicted of misconduct in public office', 'Former prince Andrew convicted in landmark misconduct trial', 'Andrew convicted'],
];
for (const [a, b, n] of KEEP) { const g = mergeSameEvent([R(a), R(b)]); ok(g.length === 1, `still one story (r): ${n} (via ${g.flatMap(x => x.links.map(l => l.via)).join(' ') || '-'})`); }
const chips = ['US House unanimously passes export-control bill targeting AI chips for China', 'Congress Unanimously Passes Sweeping China Chip Crackdown, Drawing Europe\'s Ire', 'Congress passes sweeping measures to keep AI chips out of China', 'House unanimously passes chip export control package after Senate does the same'].map(t => R(t));
ok(mergeSameEvent(chips).length === 1, `chip-export cluster stays ONE story (${mergeSameEvent(chips).length})`);
const T = buildThreads([R('Local bakery wins award')], [], { keyOf: i => i.title });
ok(Array.isArray(T.report) && T.report.length === 0, 'threads report is [] (never null) when nothing is related');
const tr = buildThreads([R('Trump signs spending bill')], [R('Trump golf outing draws spending criticism')], { keyOf: i => i.title });
ok(!tr.report.some(r => r.related.length), 'a president\'s name + one word is not even a relation');
console.log(`\nFALSE-MERGES-R67 — ${fail} failure(s)`); console.log(fail ? 'FAIL' : 'ALL PASS'); process.exit(fail ? 1 : 0);
