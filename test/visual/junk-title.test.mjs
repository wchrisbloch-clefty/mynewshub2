// AN3 — magazine-issue / edition / TOC titles are junk; hyperlocal mags are Local-only.
import { isJunkTitle, isIssueOrIndexTitle, isLocalOnlySource } from '../../src/modules/breaking/index.js';
import { selectStateOfPlay } from '../../src/modules/state-of-play/select.js';

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL:', m); } };
const art = (title, source = 'X', extra = {}) => ({ title, source, link: 'https://e.com/' + encodeURIComponent(title), pubDate: new Date().toISOString(), ...extra });

// the exact offending title + sibling issue patterns
ok(isIssueOrIndexTitle('SportzBuzz - December 2026 - The Buzz Magazines'), 'exact SportzBuzz issue title → issue');
ok(isJunkTitle(art('SportzBuzz - December 2026 - The Buzz Magazines', 'The Buzz Magazines')), 'SportzBuzz issue → junk');
ok(isIssueOrIndexTitle('The Memorial Buzz | November 2026'), 'pipe-delimited month-year → issue');
ok(isIssueOrIndexTitle('River Oaks — October 2025 — The Buzz'), 'em-dash month-year → issue');
ok(isJunkTitle(art('Subscribe to our newsletter')), 'newsletter subscribe → junk');
ok(isJunkTitle(art('In this issue: fall preview')), 'in this issue → junk');
ok(isJunkTitle(art('Calendar of Events')), 'calendar of events → junk');
ok(isJunkTitle(art('Digital Edition — The Buzz')), 'digital edition → junk');

// must NOT flag real news that merely mentions a month or the word issue
ok(!isIssueOrIndexTitle('Fed signals rate cut in December 2026 amid cooling inflation'), 'month-year mid-sentence is NOT an issue segment');
ok(!isJunkTitle(art('Supreme Court to hear major abortion issue this term')), '"issue" mid-headline is not junk');
ok(!isJunkTitle(art('Texans clinch playoff berth with overtime win over Colts')), 'normal headline not junk');

// local-only sources
ok(isLocalOnlySource('The Buzz Magazines'), 'Buzz is local-only');
ok(isLocalOnlySource('community impact'), 'Community Impact is local-only (case-insensitive)');
ok(!isLocalOnlySource('Reuters'), 'Reuters is not local-only');

// regression: the issue page + local-only mag never reach State of Play
const items = [
  art('SportzBuzz - December 2026 - The Buzz Magazines', 'The Buzz Magazines', { _clusterSize: 15 }),
  art('Bellaire council approves new park budget after debate', 'The Buzz Magazines'), // local-only mag, real title
  art('Federal Reserve holds rates steady, cites labor market strength', 'Reuters'),
  art('Senate passes sweeping energy permitting reform bill tonight', 'AP News'),
  art('Hurricane warning issued for the upper Texas coast as storm nears', 'KHOU Houston'),
];
const sop = selectStateOfPlay({ items });
const sopTitles = JSON.stringify(sop);
ok(!/SportzBuzz/.test(sopTitles), 'issue page absent from State of Play');
ok(!/Bellaire council/.test(sopTitles), 'local-only mag (even a real title) absent from State of Play');
ok(/Federal Reserve|Senate passes|Hurricane warning/.test(sopTitles), 'real national/local news still present in SoP');

console.log(`\nJUNK-TITLE — ${fail} failures, ${pass} passed`);
console.log(fail ? 'FAIL' : 'ALL PASS');
process.exit(fail ? 1 : 0);
