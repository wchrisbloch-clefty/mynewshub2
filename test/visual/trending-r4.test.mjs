// R4 — Trending leaks (booth live report Dec 20, page=general). Terms verbatim from the report.
import { trendVerdict } from '../../src/modules/trending-v2/index.js';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const T = (term, o = {}) => ({ term, signals: ['gtrends'], extCount: 1, cat: null, outlets: 0, matchedKey: null, matchedTitle: '', ...o });
const v1 = trendVerdict(T('jacksonville jaguars vs texans match player stats'), null);
ok(!v1.ok && v1.reason === 'search-query', `raw search query rejected (${v1.reason})`);
const v2 = trendVerdict(T('Block Anthropic traffic from your websites', { signals: ['hn'] }), null);
ok(!v2.ok && v2.reason === 'hn-no-news-tie', `HN item without a news tie rejected (${v2.reason})`);
const v3 = trendVerdict(T('The free-energy principle: a unified brain theory? (2010) [pdf]', { signals: ['hn'] }), null);
ok(!v3.ok, `HN paper rejected (${v3.reason})`);
const v4 = trendVerdict(T('Jaguars', { matchedKey: 'k', matchedTitle: 'Jaguars beat Texans 24-20 to clinch AFC South', cat: 'sports', outlets: 3 }), null);
ok(!v4.ok && /sport/.test(v4.reason), `routine sports trend rejected on General (${v4.reason})`);
const v5 = trendVerdict(T('Patrick Mahomes', { matchedKey: 'k', matchedTitle: 'Patrick Mahomes tears ACL, out for the season', cat: 'sports', outlets: 9 }), null);
ok(v5.ok, 'sports trend with ≥8 families passes on General (sports exception)');
ok(trendVerdict(T('Hezbollah', { matchedKey: 'k', matchedTitle: 'Tens of thousands of Hezbollah supporters stage mass protest in central Beirut', cat: 'general', outlets: 4 }), null).ok, 'hard-news trend passes');
ok(trendVerdict(T('Claude Code', { signals: ['hn'], matchedKey: 'k', matchedTitle: 'Anthropic ships Claude Code update', cat: 'tech', outlets: 3 }), null).ok, 'HN item with a ≥2-family news tie passes');
ok(trendVerdict(T('Jaguars', { matchedKey: 'k', matchedTitle: 'Jaguars beat Texans 24-20 to clinch AFC South', cat: 'sports', outlets: 3 }), 'sports').ok, 'sports trend passes on the Sports page');
console.log(fail ? `\nFAIL (${fail})` : '\nR4 TRENDING: ALL PASS'); process.exit(fail ? 1 : 0);
