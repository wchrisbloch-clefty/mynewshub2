// C1 — Rival Delta (QA). Fixture: Google News "Top stories" #1 is absent from our Top Stories / Top
// Headlines → flagged "missing"; a story we carry under a different headline (same cluster) is on-page.
import { rivalDelta, RIVAL_REF } from '../../src/modules/rival-delta/index.js';
import { readFileSync } from 'node:fs';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const now = Date.now(); const ago = m => new Date(now - m * 60e3).toISOString();
const G = 'Google News — Top stories';
const ref = (pos, title) => ({ title, link: `https://news.google.com/${pos}`, source: G, _feedName: G, _feedPos: pos, pubDate: ago(20 + pos) });
const items = [
  ref(0, 'Supreme Court agrees to hear challenge to federal tariff authority - Reuters'),
  ref(1, 'Senate passes $900 billion defense bill after late-night vote - AP News'),
  ref(2, 'Winter storm grounds thousands of flights across the Northeast - CNN'),
  { title: 'Unrelated local story', link: 'x', source: 'KHOU', _feedName: 'KHOU', _feedPos: 0, pubDate: ago(5) },
];
const ours = [
  { title: 'Senate approves $900 billion defense bill in late-night vote', link: 'https://apnews.com/1', pubDate: ago(25), _members: [{ title: 'Senate passes $900 billion defense bill after late-night vote', link: 'https://apnews.com/1b', pubDate: ago(24) }] },
  { title: 'Winter storm grounds thousands of flights across the Northeast', link: 'https://cnn.com/2', pubDate: ago(22) },
];
const r = rivalDelta({ cat: 'general', items, ours });
console.log('  ', JSON.stringify(r.top.map(x => [x.pos, x.onPage])), 'coverage', r.coverage);
ok(r.top.length === 3 && r.top[0].pos === 1 && /Supreme Court/.test(r.top[0].title), 'reference top-N in FEED ORDER (Google #1 first); other feeds ignored');
ok(r.missing.length === 1 && /Supreme Court/.test(r.missing[0].title), "Google's #1 story is absent from ours → flagged missing");
ok(r.top[1].onPage && r.top[2].onPage, 'stories we carry (same cluster, reworded) are on-page');
ok(rivalDelta({ cat: 'tech', items, ours }) === null, 'a page with no reference feed → null');
ok(RIVAL_REF.business.includes('CNBC Top News') && RIVAL_REF.sports.includes('Yahoo Sports'), 'reference feeds = names the app already ingests');
const app = readFileSync(new URL('../../src/App.jsx', import.meta.url), 'utf8');
const feeds = app.match(/name:'[^']+'/g).map(s => s.slice(6, -1));
ok(Object.values(RIVAL_REF).flat().every(n => feeds.includes(n)), 'every reference name exists in DEFAULT_FEEDS (no guessed feeds)');
ok(/_feedPos/.test(app) && /rivalDelta/.test(app), 'ingest stamps _feedPos; App publishes rivalDelta');
const ov = readFileSync(new URL('../../src/modules/debug/overlay.jsx', import.meta.url), 'utf8');
ok(/r\.rivalDelta =/.test(ov), 'report carries rivalDelta');
console.log(fail ? `\n${fail} FAILED` : '\nALL PASS'); process.exit(fail ? 1 : 0);
