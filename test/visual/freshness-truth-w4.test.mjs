// W4 (AV): freshness & truth — the wrong-hero bug and its siblings. One section per sub-item, each
// a pure unit test over the real modules, with fixtures built from CB's Dec-11 iPad report.
import { importanceScore, pickHero, BETTING_RE } from '../../src/modules/importance/index.js';
import { qualifyBreaking } from '../../src/modules/breaking/index.js';
import { rankSportsTop } from '../../src/modules/sports-rank/select.js';
import { favScore, favTeamName } from '../../src/modules/sports/fav.js';
import { interestBoost } from '../../src/modules/interests/model.js';

let fail = 0; const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };
const now = Date.now(); const iso = h => new Date(now - h * 3600e3).toISOString(); const isoM = m => new Date(now - m * 60000).toISOString();
const CORE = ['Reuters', 'AP News', 'Bloomberg', 'CNBC Top News', 'WSJ Business', 'The New York Times'];
const mems = (title, n, hAgo, cat = 'general') => Array.from({ length: n }, (_, i) => ({ source: CORE[i % CORE.length], pubDate: iso(hAgo), cat, title }));
const sc = (title, n, hAgo, ctx = {}, cat = 'general') => importanceScore({ title, cat, pubDate: iso(hAgo), _clusterMembers: mems(title, n, hAgo, cat) }, { now, ...ctx });

console.log('— 4a floor expiry —');
const dom = { marketTrigger: true, marketDominant: true };
ok(sc('S&P 500 sinks 2.9% as rate fears mount', 4, 5.5, dom).parts.recency >= 12, '5.5h macro item on a dominant day keeps the floor (≥12)');
ok(sc('S&P 500 sinks 2.9% as rate fears mount', 4, 26, dom).parts.recency < 12, '26h macro item does NOT get the floor (>18h) → decays');
ok(sc('S&P 500 sinks 2.9% as rate fears mount', 4, 19, dom).parts.recency < 12, '19h macro item is past the 18h cap');

console.log('— 4b market precision —');
ok(sc('U.S. hemp THC restrictions take effect after shoppers rush to stock up', 4, 2, dom).parts.market === 0, 'the "stock up" idiom scores market=0');
ok(sc('S&P 500 sinks 2.9%, Dow drops 1,500 as rate fears mount', 4, 2, dom).parts.market === 15, 'a real index move scores market=15');
ok(sc('Shoppers stock the shelves ahead of the holiday', 4, 2, dom).parts.market === 0, '"stock the shelves" is not market impact');
// ≤2 of 6 tagged on a soft day: 6 stories, only the real macro one is market-moving
const six = [sc('S&P 500 sinks 2.9%', 4, 2, dom), sc('Local shoppers stock up on hemp', 3, 1, dom), sc('Taylor Swift tour news', 3, 1, dom), sc('New museum opens downtown', 3, 1, dom), sc('School board meets tonight', 3, 1, dom), sc('Marathon road closures', 3, 1, dom)];
ok(six.filter(s => s.parts.market >= 15).length <= 2, `≤2 of 6 tagged market-moving (got ${six.filter(s => s.parts.market >= 15).length})`);

console.log('— 4d breaking guard —');
const strip = qualifyBreaking([
  { title: 'Death on the Stairs: a new mystery | Case by Case | "48 Hours" Podcast', source: 'CBS News', link: 'p1', pubDate: isoM(20), cat: 'general' },
  { title: 'Chinese CEO charged as Megaspeed diverted Nvidia AI chips, prosecutors say', source: 'Reuters', link: 'm1', pubDate: isoM(3), cat: 'general' },
  { title: 'Megaspeed diverted Nvidia chips in sanctions-busting scheme', source: 'Bloomberg', link: 'm2', pubDate: isoM(4), cat: 'general' },
  { title: 'Nvidia chips diverted by Megaspeed, US says', source: 'AP News', link: 'm3', pubDate: isoM(6), cat: 'general' },
  { title: 'Explosion and evacuation reported near the Houston Ship Channel', source: 'Reuters', link: 'f1', pubDate: isoM(8), cat: 'general' },
], { now });
ok(!strip.some(b => /48 hours|podcast|case by case/i.test(b.title)), 'the podcast/serial item is never Breaking');
ok(strip.length > 0 && /Megaspeed/.test(strip[0].title), `the 3-outlet Megaspeed cluster leads the strip (outlets-desc), got "${strip[0] && strip[0].title.slice(0, 30)}"`);

console.log('— 4e slot-1 freshness —');
const items = [
  ...Array.from({ length: 5 }, (_, i) => ({ title: 'Americans get some inflation relief as prices cool', source: CORE[i % CORE.length], pubDate: iso(14), cat: 'general', img: '' })),
  ...Array.from({ length: 4 }, (_, i) => ({ title: 'Trump says Putin agreed to a holiday ceasefire in Ukraine', source: CORE[i % CORE.length], pubDate: isoM(14), cat: 'general', img: '' })),
];
const hero = pickHero(items, { now, cat: 'general' }, { storyKey: a => (a.title || '').slice(0, 50).toLowerCase().replace(/\s+/g, ''), usableImage: u => !!u, now });
ok(hero && /Putin/.test(hero.hero.title), `a 14h cluster yields slot 1 to the fresh ≥3-outlet serious cluster (got "${hero && hero.hero.title.slice(0, 28)}")`);

console.log('— 4f sports top stories —');
ok(BETTING_RE.test('Best Kentucky sportsbook promos and bonus bets'), 'betting content is detected');
ok(sc('Best Kentucky sportsbook promos and bonus bets', 1, 1, {}, 'sports').parts.pen.includes('betting-affiliate'), 'betting content takes the −40 penalty');
const sport = rankSportsTop([
  ...Array.from({ length: 12 }, (_, i) => ({ title: 'Wake Forest fires coach Jake Dickert after a losing season', source: CORE[i % CORE.length] + i, link: 'd' + i, pubDate: isoM(30), cat: 'sports', desc: '' })),
  ...Array.from({ length: 9 }, (_, i) => ({ title: 'Ohio State names a new starting quarterback for the playoff', source: 'OSU' + i, link: 'q' + i, pubDate: isoM(40), cat: 'sports', desc: '' })),
  { title: 'Best KY sportsbook promos: bonus bet apps ranked', source: 'Fox', link: 'b1', pubDate: isoM(10), cat: 'sports', desc: '' },
  { title: 'Bracketology update from two days ago', source: 'ESPN', link: 'br1', pubDate: iso(48), cat: 'sports', desc: '' },
], { now });
ok(sport.length && /Dickert/.test(sport[0].title), `the 12-outlet Dickert story leads Sports Top (got "${sport[0] && sport[0].title.slice(0, 24)}")`);
ok(!sport.some(a => /bracketology update from two days/i.test(a.title)), 'the 2-day-old bracketology item is dropped (>24h)');
const bettingRank = sport.findIndex(a => /sportsbook/i.test(a.title));
ok(bettingRank === -1 || bettingRank > 1, 'the betting promo never leads Sports Top');

console.log('— 4g team matching —');
const uk = [{ match: 'Kentucky', name: 'Kentucky', sport: 'cbb' }];
ok(favScore({ title: 'Kentucky routs Duke 90-70 behind a freshman star', desc: '' }, uk) === 1, 'a real Kentucky basketball game matches UK');
ok(favScore({ title: 'Kentucky bracketology: Pope’s squad a 3-seed', desc: '' }, uk) === 1, 'Kentucky bracketology matches UK');
ok(favScore({ title: 'Rich Strike to Stand at Kentucky’s Crestwood stud farm in 2027', desc: 'thoroughbred' }, uk) === 0, 'a Kentucky stud-farm/horse story does NOT match UK');
ok(favScore({ title: 'Kentucky Sports Betting: Best KY Sportsbook Promos & Apps', desc: '' }, uk) === 0, 'Kentucky sportsbook betting does NOT match UK');
ok(favTeamName({ title: 'Kentucky legislature passes a new budget bill', desc: '' }, uk) === null, 'a Kentucky legislature story does NOT match UK');

console.log('— 4h FOR YOU disambiguation —');
const follows = [{ id: 'place:memorial', type: 'place', label: 'Memorial', weight: 'follow', muted: false }];
ok(interestBoost({ title: 'A Japanese zoo’s monkey born on Memorial Day draws crowds', desc: '', source: 'AP' }, follows).matched.length === 0, 'a non-local "Memorial" story does NOT match the Memorial follow');
ok(interestBoost({ title: 'Memorial-area flooding closes roads across west Houston', desc: '', source: 'KHOU' }, follows).matched.length === 1, 'a Houston "Memorial" story matches the Memorial follow');
ok(interestBoost({ title: 'Memorial Villages update', desc: 'Harris County crews respond', source: 'Community Impact' }, follows).matched.length === 1, 'a local-source Memorial story matches');

console.log(`\nFRESHNESS-TRUTH-W4 — ${fail ? fail + ' FAIL' : 'ALL PASS'}`);
process.exit(fail ? 1 : 0);
