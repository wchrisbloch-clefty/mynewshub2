// R34 — rivalDelta says WHY a reference story is missing (report only). One fixture per reason code,
// plus Home's empty reference feed → refEmpty:true. MOCKED.
import { rivalDelta, whyMissing } from '../../src/modules/rival-delta/index.js';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const now = Date.parse('2026-12-21T14:00:00Z'); const ago = h => new Date(now - h * 3600e3).toISOString();
const ref = (t, h = 1) => ({ title: t, link: 'r' + t.length, _feedName: 'CNBC Top News', _feedPos: 0, pubDate: ago(h) });
const ours = (t, h = 1) => ({ title: t, link: 'o' + t.length, _feedName: 'Reuters Business', _feedPos: 3, pubDate: ago(h) });
const A = ref('OpenAI shuts down experimental model after agents create an AI daughter');
ok(whyMissing(A, { now, pageItems: [A] }) === 'not-ingested', 'not-ingested: no feed of ours carries it');
const B = ref('Fed minutes show officials split over pace of rate cuts', 30), B2 = ours('Fed minutes show officials split over the pace of rate cuts', 30);
ok(whyMissing(B, { now, pageItems: [B, B2] }) === 'older-than-window', 'older-than-window');
const C = ref('Costco reports record holiday sales as shoppers flock'), C2 = ours('Costco reports record holiday sales as shoppers flock to stores');
ok(whyMissing(C, { now, pageItems: [C, C2], dropped: [{ title: C2.title, reason: 'quality:advice' }] }) === 'dropped:quality:advice', 'dropped:<rule>');
const D = ref('Nvidia compliance review flags chip shipments to Singapore'), D2 = ours('Nvidia compliance review flags Singapore chip shipments');
ok(/^merged-into:Nvidia faces/.test(whyMissing(D, { now, pageItems: [D, D2], merged: [{ lead: 'Nvidia faces new export scrutiny', memberTitles: ['Nvidia faces new export scrutiny', D2.title] }] })), 'merged-into:<title>');
const E = ref('Chiefs clinch top seed with overtime win'), E2 = ours('Chiefs clinch AFC top seed with overtime win');
ok(whyMissing(E, { now, pageItems: [E, E2], laneOk: a => !/Chiefs/.test(a.title) }) === 'other-lane', 'other-lane');
const F = ref('Oracle shares slide after cloud guidance cut'), F2 = ours('Oracle shares slide after cutting cloud guidance');
ok(whyMissing(F, { now, pageItems: [F, F2], laneOk: () => true }) === 'ranked-below-slot', 'ranked-below-slot');
const home = rivalDelta({ cat: 'general', items: [], ours: [] });
ok(home && home.refEmpty === true && home.coverage === '0/0', 'Home: reference feed returned 0 items → refEmpty:true');
const biz = rivalDelta({ cat: 'business', items: [A], ours: [], now });
ok(biz.missing.length === 1 && biz.missing[0].why === 'not-ingested', 'missing[] entries carry `why`');
console.log(fail ? `\n${fail} FAILED` : '\nALL PASS'); process.exit(fail ? 1 : 0);
