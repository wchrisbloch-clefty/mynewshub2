// V2.2 (AU): on a market-DOMINANT day (|S&P|≥2% / |Dow|≥2% / oil-gas≥4%) the top market cluster
// leads, even against a fresher soft story, and market-impact clusters get an 80% recency floor so a
// 5–6h-old "S&P sinks 2.9%" doesn't decay out of the lead. Replays CB's Dec-10 evening evidence:
// S&P −2.91%; AP/NYT market clusters aged ~5–6h; the McLean op-ed cluster at 45 min.
import { pickHero, importanceScore } from '../../src/modules/importance/index.js';
import { marketMode } from '../../src/modules/market/quote-cache.js';

let fail = 0; const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };
const storyKey = a => ((a.title || '').slice(0, 60).toLowerCase().replace(/\s+/g, ''));
const usableImage = u => !!u;
const now = Date.now(); const iso = h => new Date(now - h * 3600e3).toISOString();
const CORE = ['Reuters', 'AP News', 'CNBC Top News', 'Bloomberg', 'WSJ Business', 'The New York Times', 'The Guardian US'];
const clus = (title, n, hAgo, img) => Array.from({ length: n }, (_, i) => ({ title, source: CORE[i % CORE.length], pubDate: iso(hAgo), cat: 'general', img: img || '' }));

const items = [
  ...clus('S&P 500 sinks 2.9%, Dow drops 1,500 as rate fears mount', 6, 5.5),              // market, 6 core, 5.5h
  ...clus('Don McLean’s American Pie is a song so big it’ll never die', 7, 0.75), // op-ed-ish soft, 45 min
];
const ctxDom = { now, marketTrigger: true, marketDominant: true };

// marketMode flags a −2.91% S&P as a dominant day — DURING the regular session (X5.5a). Use a fixed
// Wed 10:00 ET so the assertion is deterministic (not dependent on when the suite runs).
const REG = Date.parse('2026-12-09T15:00:00Z'); // Wed 10:00 EST
const SAT = Date.parse('2026-12-12T15:00:00Z'); // Sat → recap
const mode = marketMode({ '^GSPC': { pct: -2.91 }, '^DJI': { pct: -3.13 }, '^IXIC': { pct: -3.03 } }, REG);
ok(mode.active === true && mode.spx === -2.91, `marketMode active on S&P −2.91% in-session (active=${mode.active})`);
ok(marketMode({ '^GSPC': { pct: -0.8 } }, REG).active === false, 'a −0.8% S&P day is NOT dominant');
// X5.5a: the SAME −2.91% move on a Saturday is RECAP, not dominant.
const sat = marketMode({ '^GSPC': { pct: -2.91 }, '^DJI': { pct: -3.13 } }, SAT);
ok(sat.active === false && sat.recap === true, `off-session: dominance off, recap on (active=${sat.active} recap=${sat.recap})`);

// the market cluster leads (slot 1), not the fresher McLean cluster
const pick = pickHero(items, ctxDom, { storyKey, usableImage, now });
ok(pick && /S&P 500 sinks/.test(pick.hero.title), `slot 1 = the market cluster (got "${pick.hero.title.slice(0, 32)}")`);
ok(!/American Pie/.test(pick.hero.title), 'the fresher soft story does NOT lead on a market-dominant day');

// components.market > 0 on the market cluster, and the recency floor holds (≥80% of 15 = 12)
const marketMembers = items.filter(a => /S&P 500 sinks/.test(a.title)).map(a => ({ source: a.source, pubDate: a.pubDate, cat: a.cat }));
const sc = importanceScore({ title: 'S&P 500 sinks 2.9%, Dow drops 1,500 as rate fears mount', cat: 'general', pubDate: iso(5.5), _clusterMembers: marketMembers }, ctxDom);
ok(sc.parts.market > 0, `importance.market component > 0 (${sc.parts.market})`);
ok(sc.parts.recency >= 12, `recency floored at ≥12 on a dominant day for the 5.5h market story (${sc.parts.recency})`);
// without dominance the same 5.5h story decays below the floor
const scQuiet = importanceScore({ title: 'S&P 500 sinks 2.9%, Dow drops 1,500 as rate fears mount', cat: 'general', pubDate: iso(5.5), _clusterMembers: marketMembers }, { now });
ok(scQuiet.parts.recency < 12, `no floor on a quiet day (${scQuiet.parts.recency} < 12)`);

console.log(`\nMARKET-DOMINANCE-V2-2 — ${fail ? fail + ' FAIL' : 'ALL PASS'}`);
process.exit(fail ? 1 : 0);
