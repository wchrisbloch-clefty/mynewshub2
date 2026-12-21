// R35 — false merges v3. Titles VERBATIM from CB's live reports (build 2026-12-21T20:37Z). MOCKED.
// Rule (event.js linkVia): subjects conflict → no link; words link only on ≥3 shared content stems incl.
// ≥2 distinctive, or 2 distinctive stems forming ≥50% of the shorter title's distinctive words; a real
// proper name + 1 more stem links; demonyms / common nouns are never evidence.
import { linkVia, mergeSameEvent } from '../../src/modules/top-stories/event.js';
import { registerCount, countOutlets, clusterBreadth, __resetCounts } from '../../src/modules/importance/index.js';
import { labelAgreement, scopeToPage } from '../../src/modules/debug/label-agree.js';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const now = Date.parse('2026-12-21T20:00:00Z'); let k = 0;
const R = (title, cat = 'general') => ({ key: 'k' + (++k), title, cat, source: 'S' + k, pubDate: new Date(now - (5 + k) * 60000).toISOString(), members: [{ source: 'S' + k, title, link: `https://x/${k}` }] });
const NOT = [
  ['Loophole lets Chinese firms access AI chips on U.S. soil', 'OpenAI offers select firms access to powerful internal AI models days after agents go off-script'],
  ['NYC hospital fires doctor after dozens of pregnant patients were prescribed drugs without consent', '1 dead, 2 taken to hospital after fire at Midtown apartment complex, HFD says | Resident detained'],
  ['China vows measures against US laws to restrict AI chip exports', 'PM vows to take action after anonymous briefings against the King'],
  ['America’s Biggest Electric Grid Warns of Power Outages as Demand Soars', 'Power Upp acquires site in Andrews County, Texas, for 200MW off-grid data center campus'],
  ['America’s Biggest Electric Grid Warns of Power Outages as Demand Soars', 'Ukraine Hits Crimea Bridge as Russia Pounds Power Grid Ahead of Holiday Truce'],
  ['EU, Britain pause EV trade rules for two years to avoid 10% tariffs', 'EU Set to Cut Tariffs on Venezuelan Goods as Trade Surges'],
  ['Saudi crude oil exports hit eight-month high in October, data shows', 'Palm oil closes at seven-week high on stronger rival oils, crude'],
  ['Trump keeps Minnesota coal plant open amid its clean energy transition', 'States will decide if Americans benefit from BAAJA’s clean energy promise'],
  ['Up to 4.5x faster LFM3 on laptops and phones with DFlash2 drafters', 'Amsterdam-based Desert Ant Labs, which builds compact on-device AI models for phones, laptops, and robotics, raised a €21M seed led by Plural and Relentless (Jeremy Kahn/Fortune)'],
  ['Coinbase customers’ identity verification data was exposed in a data breach', 'US states secure $59M from AT&T after dual breaches exposed millions of customers’ data'],
  ["Spain's traffic authority says services hit by cyberattack", 'Cyberattacks disrupt online services at Duke University and Carnegie Mellon University'],
  ['Table for one: Why more Americans — even couples — are eating alone this holiday season', 'How scammers are targeting older Americans this holiday season'],
  ["Ukrainians in 'tormented city' see life upended by Russian strikes", "Ukrainian engineers built replicas of the Kerch Bridge to sharpen strikes on Moscow's link to Crimea"],
];
NOT.forEach(([a, b], i) => { const l = linkVia(R(a), R(b)); ok(!l, `NOT #${i + 1}${l ? ' (linked via ' + l.via + ')' : ''}`); });
const MUST = {
  A: ['Buffalo mass shooter convicted of hate crimes, could get death sentence', 'Payton Gendron, Buffalo supermarket mass shooter, found guilty in federal court'],
  B: ["Greenland PM feared Trump would capture him like Maduro: ‘Couldn’t really sleep’", 'Greenland leader says he feared Maduro-style capture by US'],
  C: ['Trump admin. would give some stay-at-home parents subsidies', 'Stay-at-home parents could get paid under new Trump administration proposal', 'Trump administration wants to pay some parents to stay at home with their children', 'Vance-backed plan would let states pay married parents to stay home with children', 'Trump admin proposes paying some married parents to stay home'],
  D: ['Israeli strikes in Gaza kill seven, health officials say, after Eisenkot meets Board of Peace', 'Eisenkot meets with Trump-backed Board of Peace ahead of his trip to Mar-a-Lago'],
  E: ['U.K. Man Sentenced to Life for Drugging His Wife and Inviting Men to Rape Her', 'UK man gets life sentence for drugging, raping wife and advertising her for sex with others', 'U.K. man gets 24 years in prison for drugging and raping wife, inviting other men to take part in abuse'],
  F: ['Storm moves across U.S., threatening holiday travel', 'Severe storms across the country threaten holiday travel'],
  G: ["Andrew Mountbatten-Windsor tells court man who ran towards car seemed like a 'hostile threat'", "Listen: Andrew heard in background of 'hostile threat' 999 call"],
  H: ['Roblox safety features show cracks as mom warns of "predator\'s buffet"', 'Parents of kids allegedly targeted on Roblox say safety features are too late'],
  I: ['AT&T to invest $75 million in cybersecurity efforts to resolve US probe', 'The FCC says AT&T has agreed to invest $75M in new cybersecurity enhancements and pay $15M to US Treasury to resolve a probe into its 2024 data breach (David Shepardson/Reuters)'],
  J: ['US Senate passes export-control bill amid Nvidia concerns', 'US Senate passes new chip export controls'],
  K: ['The Santa Claus Rally Arrived Early. What History Says Comes Next.', 'That pre-Christmas bump isn’t a ‘Santa Claus rally’ — here’s why the difference matters for your money'],
};
const noise = NOT.flat().map(t => R(t));
for (const [name, set] of Object.entries(MUST)) {
  const g = mergeSameEvent([...set.map(t => R(t, name === 'K' ? 'business' : 'general')), ...noise]);
  const grp = g.find(x => x.rows.some(r => r.title === set[0]));
  const inG = set.filter(t => grp.rows.some(r => r.title === t)).length;
  ok(inG === set.length && grp.rows.every(r => set.includes(r.title)), `MUST ${name}: ${inG}/${set.length} linked, nothing foreign (${grp.links.map(l => l.via).join(', ')})`);
}
// COUNT AUTHORITY — the live Briefing split (Nvidia: importance 7 vs breaking 5; OpenAI 5 / 4 / 5): one
// registered count per story; Breaking's own (smaller) member set reads the same number.
{ __resetCounts();
  const fam = ['Reuters', 'AP News', 'CNBC Top News', 'Axios', 'The Verge', 'Bloomberg', 'The Hill'];
  const T = 'US Senate passes export-control bill amid Nvidia concerns';
  const topMembers = fam.map((s, i) => ({ source: s, title: T, link: `https://n/${i}`, cat: 'general' }));
  const n = clusterBreadth(topMembers, { category: 'general', repTitle: T }).n;
  registerCount(topMembers, n);
  const breakingItem = { title: T, link: 'https://n/1', _members: topMembers.slice(0, 5) }; // the detector's own 5
  const sameSource = { title: T, link: 'https://n/9', _members: [{ source: 'Reuters', title: T, link: 'https://n/9' }, { source: 'Reuters (Google News)', title: T + ' - Reuters', link: 'https://n/10' }] };
  ok(countOutlets(breakingItem) === n && n === 7, `Breaking reads the registered count (${countOutlets(breakingItem)} = importance ${n})`);
  ok(countOutlets(sameSource) === 1, `same source (Reuters + Reuters via Google News) counts once (${countOutlets(sameSource)})`);
  const pages = ['general', 'business', 'bloom', 'sports', 'briefing'];
  for (const pg of pages) {
    const dbg = { activePage: pg, __pageOf: { importance: 'general', mergedEvents: 'general' }, importance: [{ title: T, components: { outlets: n } }], mergedEvents: [{ lead: T, families: n }] };
    const sc = scopeToPage(dbg, pg);
    const ag = labelAgreement({ importance: sc.importance || [], mergedEvents: sc.mergedEvents || [], breaking: [{ title: T, detail: { outlets: countOutlets(breakingItem) } }], rendered: [{ title: T, numbers: [countOutlets({ title: T, link: 'https://n/3' })] }] });
    ok(ag.disagreements === 0, `[${pg}] labelCounts.disagreements = ${ag.disagreements}`);
  } }
console.log(fail ? `\n${fail} FAILED` : '\nALL PASS'); process.exit(fail ? 1 : 0);
