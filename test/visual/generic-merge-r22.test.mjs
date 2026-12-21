// R22 — false merges through generic word pairs. "Must not" titles are VERBATIM from CB's iPad report
// (Dec 20 20:37 CT; "..." kept where the report truncated). "Must still merge" sets: the Senate trio's
// third title is verbatim; Dunesday / Israel protests / defense-bill+spy-powers / Avengers members are
// RECONSTRUCTED (the report names the sets, not every headline). MOCKED.
import { mergeSameEvent } from '../../src/modules/top-stories/event.js';
import { labelAgreement } from '../../src/modules/debug/label-agree.js';
import { clusterBreadth, importanceScore } from '../../src/modules/importance/index.js';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const now = Date.parse('2026-12-20T23:00:00Z'); const iso = m => new Date(now - m * 60000).toISOString();
let k = 0; const R = (title, cat = 'general', source = 'Outlet' + k) => ({ key: 'k' + (++k), title, cat, source, pubDate: iso(10 + k), members: [{ source, title, link: `https://x/${k}` }] });
const MUST_NOT = [
  ['Nvidia customer Megaspeed could face further action in Singapore', 'Israel Gives Hamas Three Months to Disarm or Face Action', 'EXCLUSIVE: Parts of South Sudan could face famine as early as this month'],
  ["Hundreds of juveniles 'causing a ruckus' at Discovery Green prompts massive police response, HPD says", 'Police arrest hundreds as anti-government protests erupt across France amid Christmas rush'],
  ["Houston suburbs spent years building schools. Now they're losing students", 'Two adult students from Afghanistan charged in high school fight in Loudoun County'],
  ['Young cop killed by suspected DUI driver...', 'San Francisco educator had road-rage history before off-duty federal agent killed her'],
  ['Real Housewives of Beverly Hills star suffers three-story fall...', 'Former Hollywood pastor Carl Lentz admits I lied to God...'],
  ['Japan Chip-Gear Stocks Fall on Concern Over US Export Controls', '5 Blue-Chip Dividend Stocks I Think Are Worth Holding for 2027 and Beyond'],
  ['Indian Pharma Stocks Outshine Market in 2026', 'Asian Stocks Rise After US Rally'],
  ["Woman found shot to death in Houston's Sunnyside area", 'Police: Daughter finds mother, stepfather shot in apparent murder-suicide at Pearland home', 'Ex-boyfriend arrested after mother of 3 shot to death in north Harris County'],
  ['Trump admin. launching online tool for name changes after marriage', 'Local New York governments sue Trump over Lake Ontario name change'],
];
// all "must not" rows in ONE pool (the live pool mixes them), plus filler so document frequency is real
const pool = MUST_NOT.flat().map(t => R(t, /Stocks|Chip/.test(t) ? 'business' : 'general'));
const g = mergeSameEvent(pool);
for (const set of MUST_NOT) {
  const groups = new Set(set.map(t => g.findIndex(x => x.rows.some(r => r.title === t))));
  const bad = g.filter(x => x.rows.filter(r => set.includes(r.title)).length > 1).flatMap(x => x.links.map(l => l.via));
  ok(groups.size === set.length, `stay separate: ${set.map(t => t.slice(0, 28)).join(' | ')}${bad.length ? ' (via ' + bad.join(',') + ')' : ''}`);
}
const MUST = {
  senate: ['US Senate passes export-control legislation amid Nvidia concerns', 'Congress rushes to tighten AI export controls in aftermath of Nvidia investigations', 'Senate passes chip export control legislation, sends package to House'],
  dunesday: ['Dune: Part Three wins Dunesday weekend with $210 million box office opening', "Dunesday: Dune Part Three box office opening tops $210 million", "'Dune: Part Three' box office opening hits $210 million on Dunesday weekend", 'Dune Part Three Dunesday box office opening crosses $210 million', 'Dunesday box office: Dune Part Three opens to $210 million', 'Dune Part Three box office: Dunesday opening weekend tops estimates'],
  israel: ['Thousands protest in Tel Aviv demanding hostage deal', 'Israeli protesters demand hostage deal in Tel Aviv rally', 'Tel Aviv protest: thousands call for hostage deal', 'Mass protest in Tel Aviv over hostage deal stalemate'],
  defense: ['Senate approves spy authority while defense bill falls short', 'Senate passes defense bill, extends FISA spy authority', 'Defense bill and spy authority extension clear Senate', 'Spy authority extension rides on Senate defense bill', 'House sends defense bill with FISA spy authority to Senate', 'Defense bill passes Senate after fight over spy authority', 'FISA spy authority renewed in defense bill'],
  avengers: ['Avengers: Doomsday trailer breaks records', 'Avengers: Doomsday trailer smashes viewing record'],
};
for (const [name, set] of Object.entries(MUST)) {
  const p = set.map(t => R(t, name === 'avengers' ? 'popculture' : 'general'));
  const gg = mergeSameEvent([...p, ...pool]);
  const grp = gg.find(x => x.rows.some(r => r.title === set[0]));
  const inG = set.filter(t => grp.rows.some(r => r.title === t)).length;
  ok(inG === set.length && grp.rows.every(r => set.includes(r.title)), `${name}: ${set.length} → ONE story, nothing foreign (${inG}/${set.length}, ${grp.rows.length} rows)`);
}
// no transitive chaining: C links only to B, B to the lead A → C must link to the lead or to ≥2 members
const chain = mergeSameEvent([R('Lutnick testifies on Nvidia export bills before Senate panel'), R('Nvidia export bills stall in Senate committee'), R('Senate committee vote on crypto bill stalls again')]);
ok(chain.some(x => x.rows.length === 1 && /crypto/.test(x.rows[0].title)), 'no transitive chain: a row linked only to a non-lead member stays out');
// lanes: a sports row and a news row never join without a hub/wire bridge
const lane = mergeSameEvent([R('Chiefs quarterback injury update before playoff game', 'sports', 'ESPN'), R('Chiefs quarterback injury update ahead of playoff game', 'general', 'Kansas City Star')]);
ok(lane.length === 2, 'sports + news rows stay separate without a hub/wire');
const hub = mergeSameEvent([R('Chiefs quarterback injury update before playoff game', 'sports', 'ESPN'), R('Chiefs quarterback injury update ahead of playoff game', 'general', 'AP News')]);
ok(hub.length === 1, 'an AP row bridges the lanes');
// breadth: importance[].components.outlets === mergedEvents[].families (one function) → disagreements 0
{ const set = MUST.senate; const fams = [['Reuters'], ['The Guardian US'], ['Axios'], ['CNBC Top News']];
  const rows = set.map((t, i) => ({ ...R(t), members: fams[i % fams.length].map(s => ({ source: s, title: t, cat: 'general', link: `https://y/${i}${s}` })) }));
  const grp = mergeSameEvent(rows)[0]; const lead = grp.rows[0];
  const fam = clusterBreadth(grp.members, { category: 'general', repTitle: lead.title }).n;
  const imp = importanceScore({ title: lead.title, cat: 'general', pubDate: lead.pubDate, _clusterMembers: grp.members }, { now });
  ok(fam >= 3 && imp.parts.outlets === fam, `Senate cluster: families ${fam} ≥3 and importance outlets ${imp.parts.outlets} equal`);
  const ag = labelAgreement({ importance: [{ title: lead.title, components: { outlets: imp.parts.outlets } }], mergedEvents: [{ lead: lead.title, families: fam }] });
  ok(ag.disagreements === 0, `labelCounts.disagreements (importance vs mergedEvents) = ${ag.disagreements}`); }
console.log(fail ? `\n${fail} FAILED` : '\nALL PASS'); process.exit(fail ? 1 : 0);
