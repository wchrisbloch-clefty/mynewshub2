// U4c3 — the shared quote cache + market-move trigger + the +15 importance boost. Pure.
import { marketMove, setMarketQuotes, getMarketQuotes } from '../../src/modules/market/quote-cache.js';
import { importanceScore } from '../../src/modules/importance/index.js';

let fail = 0; const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };

// thresholds: index ≥1%, commodity (=F) ≥3%.
ok(!marketMove({ '^GSPC': { pct: 0.4 } }).moving, 'a 0.4% S&P move is NOT "moving"');
ok(marketMove({ '^GSPC': { pct: -2.6 } }).moving, 'a −2.6% S&P move IS moving');
ok(!marketMove({ 'CL=F': { pct: 2 } }).moving, 'a 2% oil move is below the 3% commodity threshold');
ok(marketMove({ 'CL=F': { pct: 4 } }).moving, 'a 4% oil move IS moving');
const mv = marketMove({ '^GSPC': { pct: -2.6 }, 'CL=F': { pct: 4 }, '^DJI': { pct: -0.3 } });
ok(mv.moves.length === 2 && mv.moves[0].sym === 'CL=F', 'movers sorted by magnitude; sub-threshold (Dow −0.3%) dropped');
ok(!marketMove({}).moving && !marketMove({ '^GSPC': { pct: NaN } }).moving, 'no/NaN quotes → not moving (never a false banner)');

// the +15 boost: the SAME macro story scores 15 higher when the market is moving.
const now = Date.now();
const macro = { title: 'Stocks sink after Fed hikes rates', cat: 'general', pubDate: new Date(now).toISOString(),
  _clusterMembers: [{ source: 'Reuters', cat: 'general', pubDate: new Date(now).toISOString() }] };
const quiet = importanceScore(macro, { now, marketTrigger: false }).score;
const moving = importanceScore(macro, { now, marketTrigger: true }).score;
ok(moving === quiet + 15, `+15 market boost on a macro story when markets move (${quiet} → ${moving})`);
// a NON-macro story gets no boost even when the market moves.
const soft = { title: 'Local bakery wins a ribbon', cat: 'general', pubDate: new Date(now).toISOString(), _clusterMembers: [{ source: 'KHOU', cat: 'general', pubDate: new Date(now).toISOString() }] };
ok(importanceScore(soft, { now, marketTrigger: true }).score === importanceScore(soft, { now, marketTrigger: false }).score, 'a non-macro story gets no market boost');

// the cache round-trips and the default marketMove() reads the live snapshot.
setMarketQuotes({ '^GSPC': { pct: -2.6 } });
ok(getMarketQuotes()['^GSPC'].pct === -2.6 && marketMove().moving, 'setMarketQuotes → getMarketQuotes + default marketMove read the snapshot');

console.log(`\nMARKET-MOVE-U4C — ${fail ? fail + ' FAIL' : 'ALL PASS'}`);
process.exit(fail ? 1 : 0);
