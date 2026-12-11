// W5 (AV): rails truth, part 2. Connections is the single cross-category surface — it shows the OTHER
// side (A in cat X, B in cat Y≠X) and now collapses to ONE bridge per entity (the two OpenAI pairs
// become one). Pure test over findConnections; the AcrossOutlets retirement + category Trending lane
// filter are covered by the browser test rails-truth-dom-w5.
import { findConnections } from '../../src/modules/connections/connections.js';

let fail = 0; const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };
const now = Date.now(); const iso = m => new Date(now - m * 60000).toISOString();

// Two OpenAI stories on the tech side, each bridging to a DIFFERENT finance story on "OpenAI" +
// "Microsoft" — without the one-per-entity rule this made two separate OpenAI bridges.
const kw = { tech: ['openai'], finance: ['openai'] };
const items = [
  { title: 'OpenAI and Microsoft deepen their partnership', link: 't1', source: 'Reuters', pubDate: iso(10), cat: 'tech', desc: 'OpenAI Microsoft' },
  { title: 'Microsoft lifts guidance on OpenAI-driven cloud demand', link: 'f1', source: 'Bloomberg', pubDate: iso(20), cat: 'finance', desc: 'OpenAI Microsoft cloud' },
  { title: 'OpenAI revenue run-rate jumps on Microsoft deal', link: 'f2', source: 'CNBC', pubDate: iso(30), cat: 'finance', desc: 'OpenAI Microsoft revenue' },
  { title: 'OpenAI ships a new model with Microsoft Azure', link: 't2', source: 'The Verge', pubDate: iso(40), cat: 'tech', desc: 'OpenAI Microsoft Azure' },
];
const conns = findConnections(items, { kw, max: 5 });
const openaiBridges = conns.filter(c => c.shared.some(e => /openai|microsoft/.test(e)));
ok(openaiBridges.length <= 1, `OpenAI/Microsoft collapses to ONE bridge (got ${openaiBridges.length})`);
if (conns.length) {
  ok(conns[0].categories.length >= 2 && conns[0].categories[0] !== conns[0].categories[1], `the bridge shows the OTHER side (${conns[0].bridge})`);
  ok(conns[0].shared.length >= 2, 'the bridge carries ≥2 shared entities');
}

// A same-category-only set never bridges (locked V2.4 rule).
const sameCat = items.map(a => ({ ...a, cat: 'tech' }));
ok(findConnections(sameCat, { kw, max: 5 }).length === 0, 'a same-category set produces no bridge');

console.log(`\nRAILS-TRUTH-W5 — ${fail ? fail + ' FAIL' : 'ALL PASS'}`);
process.exit(fail ? 1 : 0);
