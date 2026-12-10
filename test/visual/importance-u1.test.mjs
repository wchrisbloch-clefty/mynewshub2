// U1 — importance score. Fixtures built from CB's live report / screenshots (iPad, Dec 10 ~1:19 PM,
// Fed hiked rates, S&P −2.65%). Proves the acceptance cases; several FAIL on current main (which sorts
// by coverage+recency only, with no market-move component and no cross-category purity in the count).
import { importanceScore, realOutlets, whyItMatters } from '../../src/modules/importance/index.js';

const now = Date.now();
const iso = min => new Date(now - min * 60000).toISOString();
const core = ['Reuters', 'AP News', 'CNBC Top News', 'Bloomberg', 'WSJ Business', 'The Guardian US', 'NPR News', 'The Hill'];
// Build a cluster: n core outlets, recent, in `cat`.
const clus = (title, { nCore = 1, minAgo = 10, cat = 'general', extra = [], desc = '' } = {}) => {
  const srcs = [...core.slice(0, nCore).map(s => ({ source: s, pubDate: iso(minAgo), title, desc, cat })), ...extra];
  return { title, desc, cat, pubDate: iso(minAgo), _clusterMembers: srcs };
};

let fail = 0; const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };
const ctxMkt = { now, marketTrigger: true };
const sc = (cl, ctx = ctxMkt) => importanceScore(cl, ctx).score;

// ── (a) market-move day: Fed/stocks stories outrank ceremonial politics + a lone bankruptcy.
const stocks = clus('Stocks sink after Fed hikes rates for first time in years', { nCore: 6, minAgo: 40, cat: 'general', desc: 'S&P 500 fell 2.6%' });
const fed = clus("Fed rate hike exposes Trump's dimming influence over the economy", { nCore: 4, minAgo: 55, cat: 'general' });
const fbi = clus('Trump named honorary FBI special agent at graduation ceremony', { nCore: 3, minAgo: 20, cat: 'general' });
const harley = clus("Harley-Davidson's LiveWire files for bankruptcy", { nCore: 2, minAgo: 15, cat: 'business' });
ok(sc(stocks) > sc(fbi), `(a) "Stocks sink after Fed" (${sc(stocks)}) outranks "FBI special agent" (${sc(fbi)})`);
ok(sc(stocks) > sc(harley), `(a) "Stocks sink" (${sc(stocks)}) outranks "Harley bankruptcy" (${sc(harley)})`);
ok(sc(fed) > sc(fbi), `(a) "Fed rate hike" (${sc(fed)}) outranks "FBI special agent" (${sc(fbi)})`);
// documents the main gap: with NO market trigger the Fed story loses its +15 and the order can flip.
ok(importanceScore(stocks, { now }).score < sc(stocks), '(a) [documents main] without the market trigger the Fed story scores lower (what main does)');

// ── (b) celebrity/commerce ranks far below real news (never a Breaking/Top-Stories lead).
const danica = clus("Danica Patrick has 'magical weekend' watching another Aaron Rodgers ex get married", { nCore: 2, minAgo: 30, cat: 'sports' });
const realBrk = clus('Explosion and mass evacuation reported near the ship channel', { nCore: 4, minAgo: 20, cat: 'general', desc: 'disaster evacuation' });
ok(sc(danica) < sc(realBrk), `(b) Danica celebrity item (${sc(danica)}) ranks below a real disaster story (${sc(realBrk)})`);
ok(sc(danica) < sc(fbi), '(b) Danica celebrity item ranks below a national politics story');
// the NYC Council item is low-importance (single outlet, local) so it sinks below real news
const nyc = clus('NYC Council touts revamped delivery bill', { nCore: 1, minAgo: 10, cat: 'general' });
ok(sc(nyc) < sc(fbi), '(b) single-outlet NYC Council item ranks below a multi-outlet national story');

// ── (c) cluster purity: a CNBC Finance source on a Wake Forest sports story does not count as an outlet.
const wake = { title: 'Wake Forest fires coach Dickert after losing season', cat: 'sports', pubDate: iso(25),
  _clusterMembers: [ { source: 'ESPN', cat: 'sports', pubDate: iso(25) }, { source: 'CBS Sports', cat: 'sports', pubDate: iso(30) }, { source: 'CNBC Finance', cat: 'finance', pubDate: iso(28) } ] };
const wakeOutlets = realOutlets(wake, { category: 'sports' });
ok(!wakeOutlets.has('CNBC Finance'), '(c) CNBC Finance is dropped from the Wake Forest sports cluster');
ok(wakeOutlets.has('ESPN') && wakeOutlets.has('CBS Sports'), '(c) ESPN + CBS Sports still count');

// ── (d) commerce never ranks: an "editor-approved products" item scores near 0 (kept out of Top Stories).
const commerce = clus('Tired of using an app for everything? These editor-approved products will help', { nCore: 1, minAgo: 5, cat: 'general' });
ok(sc(commerce) <= 10, `(d) "editor-approved products" scores ≤10 (${sc(commerce)}) — kept out of Top Stories/Top now/Right now`);
ok(sc(commerce) < sc(fbi), '(d) commerce ranks below a real news story');

// ── (e) breadth beats recency: 8-outlet 2h story outranks a 1-outlet 3-min story.
const broad = clus('Eight-outlet major story', { nCore: 8, minAgo: 120, cat: 'general', desc: 'congress senate vote' });
const fresh1 = clus('Single blog post from three minutes ago', { nCore: 1, minAgo: 3, cat: 'general' });
ok(sc(broad, { now }) > sc(fresh1, { now }), `(e) 8-outlet 2h (${sc(broad, { now })}) outranks 1-outlet 3-min (${sc(fresh1, { now })})`);

// ── (f) U4c "why it matters": the chip reports the single most salient driver, null when weak.
ok(whyItMatters({ market: 15, outlets: 6, breadth: 30 }) === 'Market-moving', '(f) market move wins the chip');
ok(whyItMatters({ hub: 20, outlets: 2 }) === 'In your lanes', '(f) hub relevance → "In your lanes"');
ok(whyItMatters({ outlets: 8, breadth: 30, hub: 0, market: 0 }) === '8 outlets covering', '(f) broad coverage → "N outlets covering"');
ok(whyItMatters({ velocity: 10, outlets: 4, hub: 0, market: 0 }) === 'Developing fast', '(f) fast velocity → "Developing fast"');
ok(whyItMatters({ breadth: 5, category: 6, hub: 0, market: 0, velocity: 2, outlets: 1 }) === null, '(f) a weak story gets NO chip (null)');
// the market-day stocks cluster carries a non-null chip; the commerce item never does.
ok(whyItMatters(importanceScore(stocks, ctxMkt).parts), '(f) the Fed/stocks cluster earns a chip');
ok(whyItMatters(importanceScore(commerce, ctxMkt).parts) === null, '(f) commerce earns no chip');

console.log(`\nIMPORTANCE-U1 — ${fail} failures, ${21 - fail} passed`);
console.log(fail ? 'SOME FAILED' : 'ALL PASS');
process.exit(fail ? 1 : 0);
