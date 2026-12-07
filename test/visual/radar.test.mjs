// AI3 Block B: rival-check matching. 3 rivals share a story the hub lacks → shown as missing; a
// hub-covered story is not shown. Pure, no network.
import { sameHeadline, rivalGaps } from '../../src/modules/radar/rival.js';

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };

ok(sameHeadline('Fed holds interest rates steady', 'Federal Reserve holds rates steady again') === true, 'same story (shared tokens: holds/rates/steady)');
ok(sameHeadline('Apple unveils new iPhone', 'Taylor Swift announces tour') === false, 'different stories → not same');
ok(sameHeadline('OpenAI launches GPT model', 'OpenAI model launch draws scrutiny') === true, 'shared entity OpenAI + word → same');

// 3 rivals share "LNG export deal" which the hub lacks → missing; a Fed story the hub HAS → not missing.
{
  const rivalItems = [
    { title: 'US approves major LNG export deal', source: 'reuters.com', url: 'r1' },
    { title: 'Major LNG export deal approved by US', source: 'apnews.com', url: 'a1' },
    { title: 'US greenlights big LNG export deal', source: 'cnn.com', url: 'c1' },
    { title: 'Fed holds interest rates steady', source: 'cnbc.com', url: 'f1' },
    { title: 'Federal Reserve holds rates steady', source: 'foxnews.com', url: 'x1' },
    { title: 'A lone CNN exclusive nobody else has', source: 'cnn.com', url: 'c2' }, // 1 rival → not major
  ];
  const hubItems = [{ title: 'Fed keeps interest rates steady at todays meeting' }]; // hub covers the Fed story
  const r = rivalGaps(rivalItems, hubItems, { minRivals: 2 });
  ok(r.total === 2, `two major stories (LNG x3, Fed x2); the 1-rival exclusive excluded (total=${r.total})`);
  ok(r.covered === 1, 'hub covers the Fed story → covered=1');
  ok(r.missing.length === 1 && /LNG/.test(r.missing[0].title), 'the LNG deal (3 rivals, hub lacks) → missing');
  ok(r.missing[0].rivals.length === 3, 'missing story lists its 3 rivals');
}

console.log(`\nRADAR — ${fail} failures, ${pass} passed`);
console.log(fail === 0 ? 'ALL PASS' : 'FAILURES ABOVE');
process.exit(fail ? 1 : 0);
