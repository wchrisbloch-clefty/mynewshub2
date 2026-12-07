// AI4.1 — coverage stack: the OTHER real outlets covering the lead's cluster (distinct publisher,
// not the lead, not alt), with the distinct-outlet count for the "N outlets" chip.
import { otherOutlets } from '../../src/modules/coverage-stack/select.js';

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL:', m); } };
const iso = (min) => new Date(Date.now() - min * 60000).toISOString();

const lead = {
  title: 'City council approves new flood-control bond', source: 'Houston Chronicle', link: 'https://chron.com/a',
  _clusterMembers: [
    { source: 'Houston Chronicle', link: 'https://chron.com/a', pubDate: iso(10) }, // the lead itself
    { source: 'KHOU Houston', link: 'https://khou.com/b', pubDate: iso(23), _tier: 'reported' },
    { source: 'Houston Chronicle', link: 'https://chron.com/a2', pubDate: iso(31) }, // same publisher → not a new outlet
    { source: 'Community Impact', link: 'https://ci.com/c', pubDate: iso(40), _tier: 'inferred' },
    { source: 'Reddit', link: 'https://reddit.com/d', pubDate: iso(5), _tier: 'reported' },
  ],
};

const { others, distinct } = otherOutlets(lead, { isAlt: (s) => /reddit/i.test(s) });
ok(others.length === 2, 'two OTHER outlets (KHOU, Community Impact) — same-publisher + lead excluded');
ok(others[0].source === 'KHOU Houston', 'first other outlet is KHOU');
ok(!others.some((o) => /reddit/i.test(o.source)), 'alt source (Reddit) excluded from coverage');
ok(!others.some((o) => o.source === 'Houston Chronicle'), 'the lead publisher is not repeated');
ok(distinct === 3, 'distinct outlet count = 3 (Chronicle + KHOU + Community Impact)');
ok(others[1].tier === 'inferred', 'member trust tier carried onto the sub-line');

// no cluster / single item → nothing to stack
ok(otherOutlets({ source: 'AP', link: 'x' }).others.length === 0, 'no cluster members → no stack');
ok(otherOutlets({ source: 'AP', link: 'x', _clusterMembers: [{ source: 'AP', link: 'x' }] }).others.length === 0, 'only the lead → no other outlets');
ok(otherOutlets(null).others.length === 0, 'null item safe');

console.log(`\nCOVERAGE-STACK — ${fail} failures, ${pass} passed`);
console.log(fail ? 'FAIL' : 'ALL PASS');
process.exit(fail ? 1 : 0);
