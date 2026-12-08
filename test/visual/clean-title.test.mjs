// AP5 — cleanTitle(title, source): strip a trailing " - Publisher" / " | Publisher" when it matches
// the item's source (exact or known alias) or a known publisher; NEVER a dash that is part of the
// headline. Exact strings from CB's live State-of-Play report + a counter-example.
import { cleanTitle, stripPublisherSuffix } from '../../lib/titles.js';

let pass = 0, fail = 0;
const eq = (got, want, m) => { if (got === want) pass++; else { fail++; console.log(`FAIL: ${m}\n   got:  ${got}\n   want: ${want}`); } };

// From the report (source given → alias match)
eq(cleanTitle('Anthropic proves Big Tech can say no to China - Washington Times', 'Washington Times'), 'Anthropic proves Big Tech can say no to China', 'Washington Times stripped (exact source)');
eq(cleanTitle('How Trump checked Putin from the street - Washington Times', 'The Washington Times'), 'How Trump checked Putin from the street', 'Washington Times stripped (source has leading The)');
eq(cleanTitle('National food magazine with Houston ties in trouble, claim writers - Chron', 'Houston Chronicle'), 'National food magazine with Houston ties in trouble, claim writers', 'Chron stripped (alias of Houston Chronicle)');
eq(cleanTitle('FOX 26 Houston reporter and anchor announces emotional farewell - Chron', 'Houston Chronicle'), 'FOX 26 Houston reporter and anchor announces emotional farewell', 'Chron stripped even though headline mentions FOX 26');
eq(cleanTitle('Houston developer charged in scheme that paid Cunningham Elementary teachers - KHOU', 'KHOU'), 'Houston developer charged in scheme that paid Cunningham Elementary teachers', 'KHOU stripped (exact source)');
eq(cleanTitle("The Data Center Industry Can't Educate Its Way Out of a Trust Crisis - Data Center Frontier", 'Data Center Frontier'), "The Data Center Industry Can't Educate Its Way Out of a Trust Crisis", 'Data Center Frontier stripped');

// Known-publisher list still works WITHOUT a source (GNews-style)
eq(cleanTitle('Veteran broadcaster dies at 96 - AP News', ''), 'Veteran broadcaster dies at 96', 'known publisher stripped without a source');
eq(cleanTitle('Markets rally on rate hopes | CNBC', 'CNBC'), 'Markets rally on rate hopes', 'pipe separator + CNBC stripped');

// Counter-examples — a real hyphenated headline is NEVER truncated
eq(cleanTitle('Biden - Trump debate: what to watch', 'CNN'), 'Biden - Trump debate: what to watch', 'headline dash kept (tail is not the source/publisher)');
eq(cleanTitle('Half-Life 3 - what we know so far', 'IGN'), 'Half-Life 3 - what we know so far', 'headline em-dash subtitle kept (tail not a publisher)');
eq(cleanTitle('A record $8 billion payout', 'CNBC'), 'A record $8 billion payout', 'no separator → unchanged');
// Source mismatch: do NOT strip a trailing name that is not this item's source nor a known publisher
eq(cleanTitle('City council meeting recap - Springfield Gazette', 'Houston Chronicle'), 'City council meeting recap - Springfield Gazette', 'unknown non-source publisher kept (not in list, not the source)');

console.log(`\nCLEAN-TITLE — ${fail} failures, ${pass} passed`);
console.log(fail ? 'FAIL' : 'ALL PASS');
process.exit(fail ? 1 : 0);
