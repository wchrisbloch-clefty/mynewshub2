// V2.5 (AU): the Market-moving chip is TRUTHFUL — it exists only when a watched index/commodity is
// genuinely moving over LIVE quotes (an index ≥1% or a commodity ≥3%), it names only the real movers
// (biggest magnitude first), and a quote with a missing/NaN pct can never fabricate a mover. The chip
// is rendered inline (MarketMoveBanner returns null when !moving), not as a persistent band.
import { marketMove, marketMode } from '../../src/modules/market/quote-cache.js';

let fail = 0; const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };

// (1) no quotes → not moving, no movers (the chip renders nothing)
const none = marketMove({});
ok(none.moving === false && none.moves.length === 0, 'empty quotes → not moving, zero movers (chip hidden)');

// (2) a sub-threshold day (±<1% indices, <3% commodities) → not moving
const quiet = marketMove({ '^GSPC': { pct: 0.4 }, '^DJI': { pct: -0.9 }, 'CL=F': { pct: 2.1 } });
ok(quiet.moving === false, 'a sub-threshold day is not moving (no false chip)');

// (3) a real move → moving, and ONLY the real movers are named, biggest magnitude first
const live = marketMove({ '^GSPC': { pct: -1.2 }, '^DJI': { pct: -0.5 }, '^IXIC': { pct: -2.4 }, 'CL=F': { pct: 5.1 }, 'NG=F': { pct: 1.0 } });
ok(live.moving === true, 'a ≥1% index / ≥3% commodity day is moving');
const labels = live.moves.map(m => m.label);
ok(labels.includes('S&P 500') && labels.includes('Nasdaq') && labels.includes('Oil'), 'names the real movers (S&P, Nasdaq, Oil)');
ok(!labels.includes('Dow') && !labels.includes('Nat gas'), 'does NOT name the sub-threshold symbols (Dow −0.5%, Nat gas +1.0%)');
ok(Math.abs(live.moves[0].pct) >= Math.abs(live.moves[live.moves.length - 1].pct), 'movers are ordered biggest-magnitude first');

// (4) truthfulness: a present quote with a missing/NaN pct is never counted as a mover
const bad = marketMove({ '^GSPC': { pct: null }, '^DJI': {}, '^IXIC': { pct: NaN }, 'CL=F': { pct: 'x' } });
ok(bad.moving === false && bad.moves.length === 0, 'a quote with no finite pct cannot fabricate a mover');

// (5) the dominance mode shares the same honest moving bar
const mode = marketMode({ '^GSPC': { pct: -1.2 } });
ok(mode.moving === true && mode.active === false, 'marketMode.moving tracks the ≥1% bar while active stays the stricter ≥2% bar');

console.log(`\nMARKET-CHIP-V2-5 — ${fail ? fail + ' FAIL' : 'ALL PASS'}`);
process.exit(fail ? 1 : 0);
