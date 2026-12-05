// AJ1: Search v2 — operator parser, typo tolerance, My-feed ranking, News merge/dedupe, web provider
// ladder (injected fetch). Live providers = NEEDS-DEVICE / MOCKED.
import { parseQuery, whenToken, editDistance, tokenMatches } from '../../src/modules/search-v2/parse.js';
import { scoreItem, rankMyFeed, mergeNews } from '../../src/modules/search-v2/rank.js';
import { webSearch, HANDOFFS } from '../../src/modules/search-v2/providers.js';

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const NOW = Date.UTC(2026, 11, 5, 12, 0, 0);
const hAgo = (h) => new Date(NOW - h * 3600e3).toISOString();

// ── operator parser ──
{
  const p = parseQuery('"natural gas" lng -crypto site:reuters.com source:AP when:7d in:energy ercot');
  ok(p.phrases[0] === 'natural gas', 'quoted phrase');
  ok(p.excludes.includes('crypto'), '-exclude');
  ok(p.sites.includes('reuters.com'), 'site:');
  ok(p.sources.includes('ap'), 'source:');
  ok(p.when && p.when.n === 7 && p.when.unit === 'd', 'when:7d parsed');
  ok(p.in === 'energy', 'in:energy');
  ok(p.terms.includes('lng') && p.terms.includes('ercot'), 'plain terms kept');
  ok(whenToken(p) === '7d', 'whenToken → 7d');
  ok(parseQuery('Fed Rate').raw === 'Fed Rate', 'case preserved (no force-lowercase)');
}

// ── typo tolerance ──
ok(editDistance('energy', 'enenrgy', 1) === 1, 'edit distance 1 (insertion)');
ok(editDistance('energy', 'enxrxy', 1) > 1, 'edit distance >1 bails');
ok(tokenMatches('energy', 'enery') === true, 'typo "enery" (deletion, >=5 chars) matches');
ok(tokenMatches('lng', 'lnh') === false, 'short token (3) does NOT fuzzy-match');
ok(tokenMatches('ener', 'energy') === true, 'prefix matches');

// ── My-feed ranking: relevance, title>desc, typo, cluster "also covered by N" ──
{
  const items = [
    { title: 'Energy demand surges across Texas', desc: 'grid', source: 'Reuters', pubDate: hAgo(2), link: 'a' },
    { title: 'Local bakery opens', desc: 'mentions energy drinks in passing', source: 'Blog', pubDate: hAgo(1), link: 'b' },
    { title: 'Energy demand surges across Texas', desc: 'same story', source: 'AP News', pubDate: hAgo(3), link: 'c' }, // dup cluster
    { title: 'Sports recap', desc: 'nothing relevant', source: 'ESPN', pubDate: hAgo(1), link: 'd' },
  ];
  const ranked = rankMyFeed(items, 'energy', { now: NOW });
  ok(ranked[0].item.title.startsWith('Energy demand'), 'title match ranks first (over desc-only match)');
  ok(ranked[0].alsoCount >= 1, 'duplicate story clustered → "also covered by N"');
  ok(!ranked.some((r) => r.item.title === 'Sports recap'), 'irrelevant item excluded');
  // typo query still finds it
  ok(rankMyFeed(items, 'enery', { now: NOW }).length > 0, 'typo query "enery" still finds energy stories');
  // operators constrain
  ok(rankMyFeed(items, 'energy -texas', { now: NOW }).every((r) => !/texas/i.test(r.item.title)), '-texas excludes');
  ok(rankMyFeed(items, 'energy source:AP', { now: NOW }).every((r) => /ap/i.test(r.item.source)), 'source:AP filters');
}

// ── News merge/dedupe across providers ──
{
  const gnews = [{ title: 'LNG export deal approved', source: 'Reuters', pubDate: hAgo(1), link: 'g1' }];
  const bing = [{ title: 'LNG export deal approved', source: 'AP', pubDate: hAgo(2), link: 'b1' }, { title: 'Pipeline news', source: 'Bloomberg', pubDate: hAgo(1), link: 'b2' }];
  const merged = mergeNews([gnews, bing]);
  ok(merged.length === 2, 'same story from two providers merged to one');
  const lng = merged.find((m) => /LNG/.test(m.title));
  ok(lng && lng.alsoCount === 1, 'merged story records "also covered by 1"');
}

// ── web provider ladder (injected) ──
{
  const brave = async () => ({ web: { results: [{ title: 'Brave result', url: 'https://x.com/a', description: 'snippet' }] } });
  const fc = async () => ({ data: [{ title: 'FC result', url: 'https://y.com/b', description: 's' }] });
  const a = await webSearch('lng', { braveKey: true, brave, fcAllowed: true, firecrawl: fc });
  ok(a.provider === 'brave' && a.results[0].domain === 'x.com', 'Brave used first when key present');
  const b = await webSearch('lng', { braveKey: false, fcAllowed: true, firecrawl: fc });
  ok(b.provider === 'firecrawl' && b.results[0].title === 'FC result', 'Firecrawl used when no Brave key');
  const c = await webSearch('lng', { braveKey: false, fcAllowed: false });
  ok(c.provider === 'handoff' && c.results.length === 0 && c.handoffs.length === 3, 'no providers → handoff buttons (Google/DDG/Bing)');
  ok(/rate-limited/.test(c.note), 'honest note when cap exhausted');
  const bfail = await webSearch('lng', { braveKey: true, brave: async () => { throw new Error('402'); }, fcAllowed: true, firecrawl: fc });
  ok(bfail.provider === 'firecrawl', 'Brave failure falls through to Firecrawl');
  ok(HANDOFFS('a b').every((h) => h.url.includes('a%20b')), 'handoff URLs are query-encoded');
}

console.log(`\nSEARCH-V2 — ${fail} failures, ${pass} passed`);
console.log(fail === 0 ? 'ALL PASS' : 'FAILURES ABOVE');
process.exit(fail ? 1 : 0);
