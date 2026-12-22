// R10 — no empty Trending modules; every drop explained; Sports Trending rows carry a reason.
// Terms quoted from the booth report; headlines for Miami/Iowa/Texas Tech RECONSTRUCTED.
import { trendDropReason } from '../../src/modules/trending-v2/index.js';
import { TRENDING_COPY } from '../../src/modules/trending-v2/view.js';
import { topicRows } from '../../src/modules/threads/topics.js'; // R66: the word-count engine is retired
import { reasonLine } from '../../src/modules/trending-v2/entities.js';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const key = (s) => String(s).toLowerCase().slice(0, 48);
const oil = { term: 'Oil Surges as Iran Intensifies Attacks', why: '3 outlets · via your lanes', cat: 'world', signals: ['velocity'], extCount: 1, matchedKey: 'k', matchedTitle: 'Oil Surges as Iran Intensifies Attacks', outlets: 3 };
// on Energy, a world-lane trend is off-lane — and that reason is now reported
ok(trendDropReason(oil, { laneCat: 'bloom' }) === 'off-lane:world', `Energy: "Oil Surges…" drop reason = ${trendDropReason(oil, { laneCat: 'bloom' })}`);
// already on the page (Top Stories / Top Headlines) → already-on-page
ok(trendDropReason({ ...oil, cat: 'bloom' }, { laneCat: 'bloom', exclude: new Set([key(oil.term)]), keyOf: key }) === 'already-on-page', 'already shown on the page → already-on-page');
ok(trendDropReason({ ...oil, cat: 'bloom' }, { laneCat: 'bloom' }) === null, 'an on-lane, not-yet-shown trend is kept');
ok(trendDropReason({ ...oil, why: '' }, {}) === 'no-context-line', 'no context line → no-context-line');
ok(typeof TRENDING_COPY.stripEmpty === 'string' && /Nothing trending/.test(TRENDING_COPY.stripEmpty), `empty strip shows one honest line ("${TRENDING_COPY.stripEmpty}")`);
// Sports Trending — each row has a one-line reason
const now = Date.now(); const at = (m) => new Date(now - m * 60e3).toISOString();
const items = [
  { title: 'CFP: Miami outlasts Texas A&M in 2OT thriller - ESPN', pubDate: at(30) },
  { title: 'Miami advances to CFP quarterfinal vs. Ohio State', pubDate: at(60) },
  { title: 'Iowa lands Texas Tech transfer QB in portal splash', pubDate: at(20) },
  { title: 'Texas Tech loses starting QB to Iowa via transfer portal', pubDate: at(50) },
  // R51 (c): an entity needs ≥3 distinct stories from ≥2 outlets — a third story per entity, real outlets
  { title: 'Miami fans flood Arlington ahead of the quarterfinal', pubDate: at(70), source: 'The Athletic' },
  { title: 'Iowa transfer haul ranks top 10 nationally', pubDate: at(80), source: 'The Athletic' },
];
items.forEach((x, i) => { if (!x.source) x.source = ['ESPN', 'CBS Sports', 'On3', 'Yahoo Sports'][i % 4]; });
const rows = topicRows(items, { max: 5 });
topicRows([...items, ...['Chiefs trade Kelce to Bears in stunner - ESPN', 'Kelce trade: Bears land Chiefs star', 'Why the Chiefs made the Kelce trade'].map((title, i) => ({ title, pubDate: at(10 + i), source: ['ESPN', 'CBS Sports', 'On3'][i] }))], { max: 5 }).forEach(r => rows.push(r));
ok(rows.length >= 1 && rows.every(r => /^\d+ outlets · .+ · lead: .{12,}/.test(r.reason)), `every row says why it trends (${rows.map(r => `${r.term}: ${r.reason}`).join(' | ')})`); // R66
ok(!rows.some(r => /^(miami|iowa|texas)$/i.test(r.term)), 'a bare place / school word is not a row (R66)');
ok(rows.every(r => !/ - ESPN/.test(r.reason)), 'publisher tail stripped from the reason');
ok(reasonLine('A'.repeat(10) + ' ' + 'word '.repeat(30)).length <= 65, 'reason clipped at a word boundary');
console.log(fail ? `\nFAIL (${fail})` : '\nR10 TRENDING: ALL PASS'); process.exit(fail ? 1 : 0);
