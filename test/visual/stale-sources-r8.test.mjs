// R8 — stale sources must not shrink a story. Live: Google News feeds 429'd (AP News, The Athletic,
// Google News — Sports stale); AP dropped out of the Lake Ontario cluster (outlets 5 → 3, score 68 → 61).
// MOCKED: a fake localStorage + clock drive the real last-good cache; titles RECONSTRUCTED.
import { createLastGood, LGC_TTL } from '../../src/modules/source-health/lastGood.js';
import { storyBreadth } from '../../src/modules/importance/index.js';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const mem = new Map(); const storage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)) };
let clock = Date.parse('2026-12-20T15:00:00Z'); const now = () => clock;
const lgc = createLastGood({ storage, now, prefix: 'v26_' });
const T = 'Lake Ontario shoreline communities brace for record flooding';
const iso = (m) => new Date(clock - m * 60e3).toISOString();
const feeds = { Reuters: 'https://www.reuters.com/rss', CNN: 'http://rss.cnn.com/rss/cnn_topstories.rss', 'CBS News': 'https://www.cbsnews.com/latest/rss/main',
  'AP (Google News)': 'https://news.google.com/rss/search?q=when:1d%20site:apnews.com', 'NBC News': 'https://feeds.nbcnews.com/nbcnews/public/news' };
// one load: every source ok → cache them; returns the story's members (fresh or last-good)
function load(fail429 = new Set()) {
  const out = [];
  for (const [name, url] of Object.entries(feeds)) {
    if (!fail429.has(name)) { const items = [{ title: `${T} (${name})`, link: `${url}#1`, pubDate: iso(30), source: name.replace(' (Google News)', ' News') }]; lgc.set(name, items); out.push({ ...items[0], cat: 'general' }); }
    else { const c = lgc.get(name); if (c) for (const i of c.v) out.push({ ...i, cat: 'general', _stale: true }); }
  }
  return out;
}
const story = (ms) => ({ title: T, source: 'Reuters', cat: 'general', _members: ms });
const n0 = storyBreadth(story(load())).n;
ok(n0 === 5, `fresh load: 5 outlet families (${n0})`);
clock += 2 * 3600e3; // 2 h later AP's Google News feed 429s
const m1 = load(new Set(['AP (Google News)'])); const n1 = storyBreadth(story(m1)).n;
ok(n1 === n0, `429 on AP inside 6 h: outlet count unchanged (${n0} → ${n1})`);
ok(m1.some(m => m._stale && /AP/.test(m.source)), 'AP counted from its last-good copy, marked stale');
clock += 3.9 * 3600e3; // 5.9 h after AP's last good fetch
ok(storyBreadth(story(load(new Set(['AP (Google News)'])))).n === n0, 'still counted at 5.9 h');
clock += 0.2 * 3600e3; // 6.1 h
ok(storyBreadth(story(load(new Set(['AP (Google News)'])))).n === n0 - 1, 'dropped after 6 h (no zombie breadth)');
ok(LGC_TTL === 6 * 3600e3, 'TTL is 6 h (was 30 min)');
// pacing: a news.google.com feed fetched <5 min ago is served from cache; other hosts are not paced
clock += 60e3; lgc.set('AP (Google News)', [{ title: 'x', link: 'https://apnews.com/x', pubDate: iso(1) }]);
clock += 3 * 60e3;
ok(!!lgc.paced('AP (Google News)', feeds['AP (Google News)']), 'news.google.com feed paced inside 5 min');
ok(!lgc.paced('Reuters', feeds.Reuters), 'other hosts never paced');
clock += 3 * 60e3;
ok(!lgc.paced('AP (Google News)', feeds['AP (Google News)']), 'refetched after 5 min');
const broken = createLastGood({ storage: { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } }, now });
broken.set('x', [{ title: 't' }]); ok(broken.get('x') === null, 'blocked storage degrades to no cache, no throw');
console.log(fail ? `\nFAIL (${fail})` : '\nR8 STALE SOURCES: ALL PASS'); process.exit(fail ? 1 : 0);
