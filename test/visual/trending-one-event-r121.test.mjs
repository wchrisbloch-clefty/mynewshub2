// R121 — a Trending topic is one event: industry words never make one, the label and the lead share the event, "1 outlet",
// your world is today's, a Wikipedia page needs fresh news, chips and addresses as readers write them. Node only, invented names.
import { readFileSync } from 'node:fs';
import { topicRows, topicWhy } from '../../src/modules/threads/topics.js';
import { clusterStories } from '../../src/modules/clustering/index.js';
import { buildTrends, trendDropReason, pageLanes } from '../../src/modules/trending-v2/index.js';
import { whyLine } from '../../src/modules/trending-v2/engine.js';
import { asPrinted } from '../../src/modules/search-chips/index.js';
import { parseRoute } from '../../src/modules/routing/index.js';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const now = Date.now(), F = ['AP News', 'CBS News', 'NBC News', 'BBC News', 'NPR', 'CNN', 'Politico', 'The Hill']; let n = 0;
const run = (titles, cat = 'tech') => topicRows(clusterStories(titles.map(([title, h], i) => ({ title, source: F[i % 8], cat, pubDate: new Date(now - h * 36e5).toISOString(), link: 'https://x.test/' + ++n }))), { now });
// evidence 9
const dc = run([['eMarket plans 24.9MW data center in Carden City, Norvada', 31], ['Humarin signs deals for AI data center power infrastructure', 33], ['Ostrand town votes on new AI data center power line', 35], ['Data center power demand strains the grid, utility says', 40], ['Novacor to invest $4 billion in AI data center in Texas', 34], ['Brimwell data center plans face water questions', 36], ['AI data center boom lifts power stocks', 38]]);
ok(!dc.length, 'seven data center stories from seven towns are no topic');
ok(!run([['AI Q&A Part 1: Artificial intelligence history, definitions and uses', 5], ['How artificial intelligence is used in schools', 8], ['Artificial intelligence and the future of work', 6], ['What artificial intelligence means for banks', 9], ['Artificial intelligence stocks: what to know', 10]]).length, 'five "artificial intelligence" pieces are no topic');
const one = run([['Novacor data center in Brimwell approved after 10-hour council vote', 3], ['Brimwell council approves Novacor data center after long vote', 4], ['Novacor wins Brimwell council vote for $2 billion data center', 5]]);
ok(one.length === 1 && /Brimwell/.test(one[0].term), `one data center's own story still is (${one[0] && one[0].term})`);
const king = run([['King Aldric, Edmund, Catrin and kids step out for Christmas service', 2], ['King Aldric warns AI must not eclipse humanity in Christmas speech', 1], ['King Aldric warns AI must not eclipse humanity', 1.2], ['King Aldric uses Christmas message to warn that AI must not replace humanity', 1.5], ['King Aldric, Catrin and royal kids walk to Christmas service', 2.5], ['King Aldric and family greet crowds after Christmas service', 3]], 'general');
ok(king.length && king.every(r => /humanity/.test(r.term) === /humanity/.test(r.lead)), `the label and the lead are the same event (${king.map(r => `${r.term} ← ${r.lead}`).join(' · ')})`);
ok(topicWhy({ outlets: 1, newestAgeH: 2, same: true }) === '1 outlet · 2h' && /^2 outlets/.test(topicWhy({ outlets: 2, newestAgeH: 2, same: true })) && whyLine({ velocity: 1 }) === '1 outlet', '"1 outlet", "2 outlets"');
const T = (term, h) => ({ term, cat: 'tech', _topic: true, outlets: 5, newestAgeH: h, lead: term, why: 'x' }), L = pageLanes({ topics: [T('Old plan for a plant', 25), T('New plan for a mill', 3)], laneOf: () => 'in' });
ok(L.in.length === 1 && /mill/.test(L.in[0].term) && L.beyond.some(t => /plant/.test(t.term)), 'a topic with nothing newer than 24 h leaves "In your world"');
const wiki = (title, h) => { const t = buildTrends({ signals: { wikipedia: [{ term: 'Carden-by-the-Sea, California', spike: 4, views: 9e5 }] }, clusters: title ? [{ key: 'k', title, outlets: 3, cat: 'bloom', newestAt: now - h * 36e5 }] : [], now }); return [...t.in, ...t.beyond].find(x => x.term === 'Carden-by-the-Sea, California'); };
ok(!wiki('California grid operator warns of power shortfall', 2)?.matchedKey, 'a town in California is not every California story');
ok(trendDropReason(wiki('Carden-by-the-Sea pipeline leak shuts beach', 60), { laneCat: 'bloom' }) === 'wiki-no-recent-news' && trendDropReason(wiki('Carden-by-the-Sea pipeline leak shuts beach', 5), { laneCat: 'bloom' }) !== 'wiki-no-recent-news', 'a Wikipedia page needs a matching story from the last 48 h on a category page');
ok(asPrinted('pope aurelio', ["Pope Aurelio's first Christmas blessing", 'Crowds greet Pope Aurelio in the square']) === 'Pope Aurelio' && asPrinted('openai', ['Why OpenAI is hiring']) === 'OpenAI' && asPrinted('red cross', ['Red Cross Sells Its Old Home', 'Sale of Red Cross building questioned']) === 'Red Cross' && asPrinted('transfer portal', ['Star Enters Transfer Portal', 'Star to enter transfer portal']) === 'transfer portal', 'chips are printed the way the headlines print them');
ok(['energy:bloom', 'markets:finance', 'ai:tech', 'bloom:bloom', 'tech:tech', 'nowhere:general'].every(x => { const [p, c] = x.split(':'); return parseRoute('/' + p).category === c; }) && parseRoute('/energy/power').subcategory === 'power', '/energy, /markets and /ai open their pages');
const css = readFileSync(new URL('../../src/modules/trending-v2/TrendingV2Section.css', import.meta.url), 'utf8'); ok(!/min-height/.test(/\.tv2-row-term \{[^}]*\}/.exec(css)[0]) && /\.tv2-sk-row \{ height: 57px/.test(css), 'a row is as tall as its own label; only the loading rows keep the room for two lines');
console.log(`\nTRENDING-ONE-EVENT-R121 — ${fail} failure(s)`); process.exit(fail ? 1 : 0);
