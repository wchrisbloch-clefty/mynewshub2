// V2.1b (AU): the hero is the highest-IMPORTANCE cluster ≤24h — an image never changes rank. Proves
// CB's evidence case: a 1-day-old single-outlet Thoroughbred PHOTO story must NOT lead over a fresh,
// widely-covered (6/9-outlet) text story; and the hero's score is ≥ every other candidate's.
import { pickHero, importanceScore } from '../../src/modules/importance/index.js';

let fail = 0; const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };
const storyKey = a => ((a.title || '').slice(0, 60).toLowerCase().replace(/\s+/g, ''));
const usableImage = u => !!u && !/logo|sprite|placeholder|default|avatar|icon/i.test(u);
const now = Date.now(); const iso = h => new Date(now - h * 3600e3).toISOString();
const CORE = ['ESPN', 'AP News', 'CBS Sports', 'Reuters', 'Yahoo Sports', 'The Athletic', 'Fox Sports', 'NBC Sports', 'SI'];
const cluster = (title, n, hAgo, img) => Array.from({ length: n }, (_, i) => ({ title, source: CORE[i % CORE.length], pubDate: iso(hAgo), cat: 'sports', img: img || '' }));

const items = [
  ...cluster('NFL star traded in a blockbuster deadline deal', 6, 0.2),                 // 6 outlets, 12 min, TEXT
  ...cluster('College Football playoff bracket set after a wild weekend', 9, 0.23),      // 9 outlets, 14 min, TEXT
  ...cluster('NBA MVP race tightens after overtime thriller', 4, 0.25),                  // 4 outlets, 15 min
  { title: 'Thoroughbred trainer suspended after a positive test at the track', source: 'Thoroughbred Daily News', pubDate: iso(26), cat: 'sports', img: 'https://cdn.x.com/horse-photo-800x450.jpg' }, // 1 outlet, 26h, PHOTO
];

const pick = pickHero(items, { now }, { storyKey, usableImage, now });
ok(!!pick, 'pickHero returns a hero');
ok(/College Football/.test(pick.hero.title), `hero = the 9-outlet CFB story (got "${pick.hero.title.slice(0, 40)}")`);
ok(!/Thoroughbred/.test(pick.hero.title), 'the 1-day-old single-outlet racing PHOTO does NOT lead');
ok(pick.hasImage === false, 'hero is a TEXT hero (its cluster carries no usable image) — image did not change rank');

// the winner's score is ≥ every other cluster's importance
const keys = [...new Set(items.map(storyKey))];
const byKey = {}; for (const a of items) (byKey[storyKey(a)] = byKey[storyKey(a)] || []).push({ source: a.source, pubDate: a.pubDate, cat: a.cat });
const maxOther = Math.max(...keys.filter(k => k !== pick.key).map(k => { const rep = items.find(a => storyKey(a) === k); return importanceScore({ title: rep.title, desc: '', cat: 'sports', pubDate: rep.pubDate, _clusterMembers: byKey[k] }, { now }).score; }));
ok(pick.score >= maxOther, `hero score ${pick.score} ≥ every other candidate (${maxOther})`);

console.log(`\nHERO-IMPORTANCE-V2 — ${fail ? fail + ' FAIL' : 'ALL PASS'}`);
process.exit(fail ? 1 : 0);
