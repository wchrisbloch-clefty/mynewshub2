// R128 + R130 — connections share a name, never a trade word; a suggested topic is a name, a place or a curated topic. Node only.
import { readFileSync } from 'node:fs';
import { findConnections } from '../../src/modules/connections/connections.js';
import { nameTopics, oneWordOk, isTopic } from '../../src/modules/names/index.js';
import { TOPICS } from '../../src/modules/hub/catalog.js';
import { searchChipsGen } from '../../src/modules/search-chips/index.js';
import { topicRows } from '../../src/modules/threads/topics.js';
import { drain } from '../../src/modules/perf/sliced.js';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const app = readFileSync(new URL('../../src/App.jsx', import.meta.url), 'utf8'), kw = eval('(' + app.match(/const DEFAULT_KW = (\{[\s\S]*?\n\});/)[1] + ')');
let n = 0; const now = Date.now(), a = (title, cat, source, desc = '') => ({ title, cat, source, desc, link: `https://x.test/${n++}`, pubDate: new Date(now - n * 6e4).toISOString() });
const conn = l => findConnections(l, { kw, max: 9 });
ok(!conn([a('Orbell Markets lowers its 2026 revenue outlook on AI data center delays', 'business', 'Paper A'), a('AI data center demand strains the grid in three states', 'bloom', 'Paper B')]).length, 'two stories that share only "AI" and "data center": no connection');
ok(!conn([a('Lynxes clinch playoff berth due to Drovers loss', 'sports', 'Paper A', 'The game is on TV and streaming tonight.'), a('A quiet drama is the best thing on TV', 'popculture', 'Paper B', 'Now streaming.')]).length, 'two stories that share only "streaming" and "TV": no connection');
ok(conn([a('Power use will rise, says Quorvane Energy as it opens in Port Norvane', 'bloom', 'Paper A'), a('Shares of Quorvane Energy jump after the Port Norvane deal', 'business', 'Paper B')]).length === 1, 'two stories that share a company and a place: a connection');
// found on the live site after merge B
ok(!conn([a('Longtime surf contest in SoCal canceled over El Niño fears', 'general', 'Paper A'), a('SoCal surf contest canceled over El Niño fears', 'sports', 'Paper B')]).length, 'one story told in two sections: no connection');
ok(!conn([a('Longtime surf contest in SoCal canceled over El Niño fears', 'general', 'Paper A'), a('Farms in SoCal brace for El Niño rain', 'business', 'Paper B')]).some(c => c.shared.includes('ni')), '"El Niño" is never cut to "ni"');
{ const c = conn([a('Twelve dramas to stream this weekend', 'popculture', 'Paper C', 'One is a pre-Orbell Labs story by Quorvane Films.'), a('Lenders expect that Orbell Labs and Quorvane Films will merge next year', 'business', 'Paper A'), a('Young actors at Quorvane Films learn their lines with help from Orbell Labs', 'tech', 'Paper B')]);
  ok(c.length === 1 && c[0].members.length === 2 && !/Twelve/.test(c[0].lead.title), 'a story that names it only in its summary does not join, and never gives the block its headline'); }
ok(!conn([a('Bears hold off Packers as Talmo Brandt scores twice', 'general', 'Paper A'), a('Talmo Brandt on the late Bears drive: I saw a gap', 'sports', 'Paper B')]).length, 'a game report in the News feed is a sports story: no connection with Sports');
ok(/scoped\.length < 2 \? NO_ROWS/.test(app) && /conn\.length < 2 \? NO_ROWS/.test(app), 'one connection alone: the block stays hidden');
const T = ['Fans cheer as Talia Merrow wins in Norvania', 'Why Talia Merrow left Norvania', 'Winter travel is slow, and travel costs more', 'How to plan travel', 'Officials in Norvania say trade will grow', 'Trade talks stall again in the capital'];
ok(JSON.stringify(nameTopics(['travel', 'Talia Merrow', 'Norvania', 'trade', 'LNG', 'winter travel', 'Real estate'], T)) === JSON.stringify(['Talia Merrow', 'Norvania', 'LNG', 'Real estate']), `kept: ${nameTopics(['travel', 'Talia Merrow', 'Norvania', 'trade', 'LNG', 'winter travel', 'Real estate'], T).join(', ')}`);
// every recorded pool: what the chips would offer, and what would be offered as a topic
const curated = new Set(TOPICS.map(c => c.label.toLowerCase()));
for (const f of ['briefing-corpus-r107', 'briefing-unseen-r119', 'editor-labels-r123', 'editor-unseen-r123']) {
  const rows = JSON.parse(readFileSync(new URL(`./fixtures/${f}.json`, import.meta.url))).map((r, i) => ({ title: r[0], source: r[1], cat: 'general', link: `https://x.test/${f}/${i}`, pubDate: new Date(now - i * 3e5).toISOString() })), arts = { general: rows }, low = rows.map(r => ` ${r.title.toLowerCase().replace(/[^a-z0-9]+/g, ' ')} `);
  const chips = drain(searchChipsGen(topicRows(rows, { now }), arts)).map(c => c.text), words = [...new Set(rows.flatMap(r => r.title.match(/[A-Za-z]{4,}/g) || []))], topics = nameTopics([...chips, ...words], arts);
  const small = w => rows.some(r => new RegExp(`(?<![A-Za-z])${w[0].toLowerCase()}${w.slice(1)}(?![A-Za-z])`).test(r.title)), bad = topics.filter(t => !/\s/.test(t) && !curated.has(t.toLowerCase()) && (isTopic(t.toLowerCase()) || small(t)));
  ok(!bad.length && chips.every(c => oneWordOk(c, rows)) && low.length > 0, `${f}: ${chips.length} chips, ${topics.length} words of ${words.length} pass as topics, common words among them: ${bad.join(', ') || 'none'}`);
}
console.log(`\nNAMES-R128 — ${fail} failure(s)`); process.exit(fail ? 1 : 0);
