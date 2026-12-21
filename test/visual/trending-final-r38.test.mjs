// R38 — Trending showed rows its own engine rejected. Live lists (CB's report, build 2026-12-21T20:37Z):
// Home/Business rendered "Nvidia and SpaceXSI Join the Frontier Model Forum" (trendingRejected:
// hn-no-news-tie) and "Going postal" (no-trend-context); Energy rendered seeded "Energy" / "Oil"; Home showed
// both Avengers titles; Sports had rails.trending rows but trendingRendered null. MOCKED.
import { finalStripRows, termKey, franchiseKey } from '../../src/modules/trending-v2/index.js';
import { readFileSync } from 'node:fs';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const rejected = [{ term: 'Nvidia and SpaceXSI Join the Frontier Model Forum', reason: 'hn-no-news-tie' }, { term: 'Going postal', reason: 'no-trend-context' }];
const rejectedKeys = new Set(rejected.map(r => termKey(r.term)));
const home = finalStripRows([
  { term: 'Nvidia and SpaceXSI Join the Frontier Model Forum' }, { term: 'Going postal' }, { term: 'Avengers: Secret Wars', why: 'Wikipedia +16%' },
  { term: 'Avengers: Doomsday', why: 'Wikipedia +9%' }, { term: 'Senate passes defense bill', why: '6 outlets' },
], { rejectedKeys });
ok(!home.some(t => rejectedKeys.has(termKey(t.term))), `0 rendered terms are in trendingRejected (${home.map(t => t.term).join(' | ')})`);
ok(home.filter(t => /Avengers/.test(t.term)).length === 1 && home.find(t => /Avengers/.test(t.term)).term === 'Avengers: Secret Wars', 'Avengers appears once (strongest kept)');
const energy = finalStripRows([{ term: 'Energy', seeded: true, topic: true, readmittedBy: 'lane-topic', why: '1 story on this page · your lanes' }, { term: 'Oil', seeded: true, topic: true, readmittedBy: 'lane-topic' }], { rejectedKeys: new Set() });
ok(energy.length === 0, 'Energy: seeded one-word "Energy" / "Oil" never render → strip hidden (min rows 0)');
ok(finalStripRows([{ term: 'Rejected thing', readmittedBy: 'lane-topic' }], { rejectedKeys: new Set([termKey('Rejected thing')]) }).length === 1, 'a rejected term renders only with readmittedBy');
ok(franchiseKey('Avengers: Doomsday') === franchiseKey('Avengers: Secret Wars') && franchiseKey('Frankie Valli dies at 92') === 'frankie valli', 'franchise key = prefix before ":" or the leading proper name');
const sec = readFileSync(new URL('../../src/modules/trending-v2/TrendingV2Section.jsx', import.meta.url), 'utf8');
ok(/stripRows = finalStripRows\(stripRows, \{ rejectedKeys \}\)/.test(sec) && /if \(variant === 'strip' && status === 'ok' && stripShown\.length === 0\) return null;/.test(sec), 'the strip runs the final pass and hides when empty');
const ent = readFileSync(new URL('../../src/modules/trending-v2/TrendingEntities.jsx', import.meta.url), 'utf8');
ok(/window\.__dbg\.trendingRendered = \{ laneCat: 'sports', variant: 'entities', rows:/.test(ent), 'Sports entity list publishes trendingRendered (rows = what it renders)');
console.log(fail ? `\n${fail} FAILED` : '\nALL PASS'); process.exit(fail ? 1 : 0);
