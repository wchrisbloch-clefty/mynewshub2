// AP5 — cleanTitle(title, source): strip a trailing " - Publisher" / " | Publisher" when it matches
// the item's source (exact or known alias) or a known publisher; NEVER a dash that is part of the
// headline. Exact strings from CB's live State-of-Play report + a counter-example.
import { cleanTitle, stripPublisherSuffix, repeatedSuffixes, stripSuffixes } from '../../lib/titles.js';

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

// ── AQ5: host-derived publisher (the suffix matches the host, not a known name) ──
eq(cleanTitle('Coherent ships a new 800G transceiver - Lightwave Online', '', 'https://www.lightwaveonline.com/x'), 'Coherent ships a new 800G transceiver', 'host-derived: Lightwave Online ↔ lightwaveonline.com');
eq(cleanTitle('Daily AI roundup for builders - Superpower Daily', '', 'https://superpowerdaily.com/p/123'), 'Daily AI roundup for builders', 'host-derived: Superpower Daily ↔ superpowerdaily.com');
eq(cleanTitle('Houston gas prices tick up this week - NewsBreak: Local News & Alerts', '', 'https://www.newsbreak.com/a/1'), 'Houston gas prices tick up this week', 'host-derived first-segment: NewsBreak: … ↔ newsbreak.com');
// without a matching host it is kept (no false strip)
eq(cleanTitle('Coherent ships a new 800G transceiver - Lightwave Online', '', 'https://example.com/x'), 'Coherent ships a new 800G transceiver - Lightwave Online', 'host mismatch → suffix kept');
// a real headline dash is never stripped by the host rule
eq(cleanTitle('Biden - Trump debate: what to watch', 'CNN', 'https://cnn.com/x'), 'Biden - Trump debate: what to watch', 'headline dash kept (host rule)');

// ── AQ5: repeated-suffix set pass ──
const set = ['A story - Patch', 'B story - Patch', 'C story - Patch', 'D headline - what to watch'];
const rep = repeatedSuffixes(set);
eq(rep.has('Patch') && !rep.has('what to watch'), true, 'repeatedSuffixes: " - Patch" (3×) flagged, singleton not');
eq(stripSuffixes('A story - Patch', rep), 'A story', 'stripSuffixes removes the repeated " - Patch"');
eq(stripSuffixes('D headline - what to watch', rep), 'D headline - what to watch', 'stripSuffixes keeps a non-repeated suffix');

console.log(`\nCLEAN-TITLE — ${fail} failures, ${pass} passed`);
console.log(fail ? 'FAIL' : 'ALL PASS');
process.exit(fail ? 1 : 0);
