// R29 — R22 did not hold live: common nouns posing as "entities" (democrats, brands, assets, futures,
// companies, earnings, stock, units, former) and generic word pairs (down+wedding, tell+court,
// exclusive+source, sign+deal) still merged unrelated stories; Valli showed twice. "Must not" titles are
// VERBATIM from CB's Home report (build 2026-12-21T04:18Z; "..." where the report truncated). "Must
// merge" pairs are RECONSTRUCTED from the set names in the report (titles not given). MOCKED.
import { mergeSameEvent } from '../../src/modules/top-stories/event.js';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const now = Date.parse('2026-12-21T14:00:00Z'); let k = 0;
const R = (title, cat = 'general', source = 'S' + k) => ({ key: 'k' + (++k), title, cat, source, pubDate: new Date(now - (10 + k) * 60000).toISOString(), members: [{ source, title, link: `https://x/${k}` }] });
const FALSE = [
  ["Data Center Developers Bet Texas Democrats Won't Derail Them", 'New Mexico Democrats Use Oil and Gas Wealth...', "Top Democrats back Timothee Chalamet call for AI 'guardrails'"],
  ["OpenAI shuts down test model after it creates 'daughter', holds group wedding...", 'Groom divides internet over walk down the aisle at $1M wedding'],
  ["Andrew Mountbatten-Windsor tells court man who ran towards car seemed like a 'hostile threat'", "'He has broken me', UK woman in Pelicot-type rape case tells court of husband"],
  ['EXCLUSIVE: US bank regulators shelve long-awaited liquidity rules, sources say', 'EXCLUSIVE: Parts of South Sudan could face famine..., sources say'],
  ['Duke signs jersey patch deal with AI startup Serval', "French Telecom Companies Sign Nearly $21.7 Billion Deal to Buy Drahi's SFR"],
  ["Applebee's Owner Dine Brands Faces New Activist Call for Sale", 'Altria, Japan Tobacco Raise Imperial Brands Bid...'],
  ['Bitcoin (BTC) Weakens as AI Stock Rebound Bypasses Digital Assets', "IHH Healthcare Drops Pursuit of TPG's Malaysian Hospital Assets"],
  ['US Stock Futures Rise as Megacap Tech Fuels Year-End Rally Hopes', 'Natural Gas Futures Slide Below $3.50...'],
  ['Companies Race to Make Their Cochlear Implants Invisible', 'These 2 Companies Are Expected to Be the Biggest Contributors to Earnings Growth in 2027', 'History Says What Netflix Stock Usually Does After Its January Earnings Report', 'Costco Just Reported Earnings...'],
  ['SpaceX is taking another shot at an elusive move...', 'Alphabet Stock Has Had a Volatile Ride in 2026...'],
  ['Making $6,000+/Month from Small Multifamily Units', 'From Tired Renter to Landlord with 3 Units...'],
  ['Former FDA head says federal government caved to vaping industry', 'Former health officials say federal government caved to tobacco industry interests'],
];
const pool = FALSE.flat().map(t => R(t, /Stock|Futures|Earnings|Assets|Brands|Deal|Units/.test(t) ? 'business' : 'general'));
const g = mergeSameEvent(pool);
const vias = g.flatMap(x => x.links.map(l => l.via));
FALSE.forEach((set, i) => { const bad = g.filter(x => x.rows.filter(r => set.includes(r.title)).length > 1); ok(!bad.length, `#${i + 1} stays separate${bad.length ? ' (via ' + bad.flatMap(x => x.links.map(l => l.via)).join(',') + ')' : ''}`); });
// replay audit: no group rests on a single generic word or a common-noun "entity"
const GENERICISH = /^(entity:(democrats?|brands?|assets?|futures?|compan(y|ies)|earnings?|stocks?|units?|former|exclusive|christmas|congress)\b|words:(down|tell|sign|deal|court|source|exclusive)\+|words:\w+\+(down|tell|sign|deal|court|source|exclusive)$)/;
ok(!vias.some(v => GENERICISH.test(v)), `replay: 0 groups via a generic word / common-noun entity (${vias.join(' | ') || 'none'})`);
const MUST = {
  kerch: ['Ukraine strikes Kerch bridge again as Russia reports damage', 'Russia says Kerch bridge traffic halted after Ukrainian strike', 'Kerch bridge hit: Russia blames Ukraine for overnight attack'],
  openaiModel: ['OpenAI shuts down experimental model after agents create an AI daughter', "OpenAI pulls experimental model after agents create 'daughter' and wedding"],
  defense: ['Senate defense bill fails after spy authority fight', 'Defense bill fails in Senate over spy authority'],
  israel: ['Israelis protest in Tel Aviv demanding hostage release deal', 'Tel Aviv protest: thousands demand hostage release'],
  newsom: ['Newsom grants clemency to 12 including former death-row inmate', 'Newsom clemency list includes former death-row inmate'],
  scoop: ['SCOOP: OpenAI, Anthropic float multi-million dollar deals for unreleased frontier AI', 'OpenAI and Anthropic float multimillion-dollar deals for unreleased frontier models'],
  nvidia: ['Nvidia compliance review flags chip shipments to Singapore', 'Nvidia launches compliance review of Singapore chip shipments'],
  storm: ['Cross-country storm brings Christmas travel chaos to Houston', 'Houston Christmas storms snarl travel as cross-country system moves east'],
  valli: ['Frankie Valli, Four Seasons frontman, dies at 92', "Watch: A look back at Frankie Valli's life and biggest hits"],
};
for (const [name, set] of Object.entries(MUST)) {
  const gg = mergeSameEvent([...set.map(t => R(t)), ...pool]);
  const grp = gg.find(x => x.rows.some(r => r.title === set[0]));
  // the live 'OpenAI shuts down test model … daughter' row IS the same event as the openaiModel pair
  const sameEvent = r => set.includes(r.title) || (name === 'openaiModel' && /^OpenAI shuts down test model/.test(r.title));
  ok(set.every(t => grp.rows.some(r => r.title === t)) && grp.rows.every(sameEvent), `${name}: ${set.length} → ONE, nothing foreign (${grp.links.map(l => l.via).join(',')})`);
}
console.log(fail ? `\n${fail} FAILED` : '\nALL PASS'); process.exit(fail ? 1 : 0);
