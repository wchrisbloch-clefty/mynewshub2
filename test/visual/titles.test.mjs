// ADD-7.8: strip a trailing " - <Publisher>" / " | <Publisher>" (Google-News-served titles) only
// when the suffix is a known publisher — a real hyphenated subtitle must survive.
import { stripPublisherSuffix } from '../../lib/titles.js';

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };

ok(stripPublisherSuffix('Warren Buffett dies at 96 - AP News') === 'Warren Buffett dies at 96', 'strips " - AP News"');
ok(stripPublisherSuffix('US House passes landmark energy permitting bill | Reuters') === 'US House passes landmark energy permitting bill', 'strips " | Reuters"');
ok(stripPublisherSuffix('John Wayne’s name stripped from airport — CNN') === 'John Wayne’s name stripped from airport', 'strips " — CNN" (em dash)');
ok(stripPublisherSuffix('Opinion: the funding fight - The Guardian') === 'Opinion: the funding fight', 'strips " - The Guardian"');
// must NOT strip a non-publisher trailing segment
ok(stripPublisherSuffix('A real - hyphenated headline stays') === 'A real - hyphenated headline stays', 'keeps a non-publisher hyphen segment');
ok(stripPublisherSuffix('Nvidia unveils new AI chip') === 'Nvidia unveils new AI chip', 'no suffix → unchanged');
ok(stripPublisherSuffix('Market report - Q3 earnings season') === 'Market report - Q3 earnings season', 'keeps " - Q3 earnings season" (not a publisher)');

console.log(`\nTITLES — ${fail} failures, ${pass} passed`);
console.log(fail === 0 ? 'ALL PASS' : 'FAILURES ABOVE');
process.exit(fail ? 1 : 0);
