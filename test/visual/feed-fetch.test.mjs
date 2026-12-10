// AH2: fetch-with-fallback rule. The fallback must fire on EVERY no-items case: 404, 200+0 items,
// code 0, and timeout. Thin primaries merge. A fallback that also returns 0 items is neutral.
import { fetchWithFallback, makeBatchFetch, reasonCode, loadFeeds } from '../../src/modules/feed-fetch/index.js';

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const item = t => ({ title: t, link: 'l-' + t });
const gnews = () => 'https://news.google.com/rss/search?q=site:x.com';

// doFetch that returns a scripted result per URL (and records calls)
function scripted(map) { const calls = []; const doFetch = async u => { calls.push(u); const v = map[u]; if (v instanceof Error) throw v; return v; }; return { doFetch, calls }; }

async function run() {
  // ── the four no-items trigger cases: fallback fires, items + usedFallback ──
  for (const [label, prim] of [
    ['404', { items: [], status: 404 }],
    ['200+0 items', { items: [], status: 200 }],
    ['code 0', { items: [], status: 0 }],
  ]) {
    const { doFetch } = scripted({ 'P': prim, 'FB': { items: [item('a')], status: 200 } });
    const r = await fetchWithFallback('P', { fallbackUrl: 'FB', doFetch });
    ok(r.items.length === 1 && r.usedFallback === true && r.via === 'Google News', `${label} → fallback fires (items, usedFallback)`);
  }
  // timeout (doFetch rejects on primary) → fallback fires
  {
    const { doFetch } = scripted({ 'P': new Error('timeout'), 'FB': { items: [item('a')], status: 200 } });
    const r = await fetchWithFallback('P', { fallbackUrl: 'FB', doFetch });
    ok(r.items.length === 1 && r.usedFallback === true, 'timeout → fallback fires');
  }

  // ── AR1.3: an endpoint-level 5xx/throw reads as batch-5xx/batch-throw with the real status —
  // NEVER as "empty"/httpStatus 0 (the Dec-7 crash was invisible because it logged as 120 "empty"). ──
  ok(reasonCode(500, 'batch-5xx') === 'batch-5xx', 'reasonCode(500,batch-5xx) → batch-5xx (not http-500/empty)');
  ok(reasonCode(0, 'batch-throw') === 'batch-throw', 'reasonCode(0,batch-throw) → batch-throw');
  {
    const batch5xx = makeBatchFetch(async () => ({ ok: false, status: 500, json: async () => ({}) }));
    const m = await batch5xx(['u1', 'u2']);
    ok(m instanceof Map && m.get('u1')?.error === 'batch-5xx' && m.get('u1')?.status === 500, 'makeBatchFetch 5xx → status-carrying error map (not null)');
    const out = await loadFeeds([{ url: 'u1' }], { batch: batch5xx, gnews: () => '', doFetch: async () => ({ items: [], status: 0 }) });
    const r = [...out.values()][0];
    ok(r?.reason === 'batch-5xx' && r?.status === 500, `loadFeeds 5xx (no fallback) → reason batch-5xx + httpStatus 500 (got ${r?.reason}/${r?.status})`);
  }
  {
    const batchThrow = makeBatchFetch(async () => { throw new Error('boom'); });
    const m = await batchThrow(['u1']);
    ok(m.get('u1')?.error === 'batch-throw' && m.get('u1')?.status === 0, 'makeBatchFetch throw → error map {status:0,error:batch-throw}');
  }

  // primary has items (not thin) → NO fallback fetched
  {
    const { doFetch, calls } = scripted({ 'P': { items: [item('a'), item('b'), item('c'), item('d')], status: 200 } });
    const r = await fetchWithFallback('P', { fallbackUrl: 'FB', doFetch });
    ok(r.items.length === 4 && r.usedFallback === false && calls.length === 1, 'healthy primary → no fallback call');
  }

  // THIN primary (1 item) + mergeFallbackUrl → merged + dedupe by link
  {
    const { doFetch } = scripted({ 'P': { items: [item('a')], status: 200 }, 'M': { items: [item('a'), item('b'), item('c')], status: 200 } });
    const r = await fetchWithFallback('P', { mergeFallbackUrl: 'M', doFetch });
    ok(r.items.length === 3 && r.usedFallback === true, 'thin primary merges with fallback, dedup by link');
  }

  // a MODERATELY thin primary (8 items) WITH a mergeFallbackUrl still merges (thin default 10)
  {
    const prim = { items: Array.from({ length: 8 }, (_, i) => item('p' + i)), status: 200 };
    const { doFetch } = scripted({ 'P': prim, 'M': { items: [item('p0'), item('x'), item('y')], status: 200 } });
    const r = await fetchWithFallback('P', { mergeFallbackUrl: 'M', doFetch });
    ok(r.items.length === 10 && r.usedFallback === true, '8-item primary + merge → merged (dedup), thin=10');
  }

  // DCF/VentureBeat: primary DOWN (0 items, not thin) + only a mergeFallbackUrl → the merge URL is
  // used as the 0-items fallback (its publisher-name GNews search), so a 404/429 primary still recovers.
  {
    const { doFetch, calls } = scripted({ 'P': { items: [], status: 429 }, 'M': { items: [item('a'), item('b')], status: 200 } });
    const r = await fetchWithFallback('P', { mergeFallbackUrl: 'M', doFetch });
    ok(r.items.length === 2 && r.usedFallback === true && calls.includes('M'), 'primary 0 + mergeFallbackUrl only → merge URL used as fallback (DCF/VentureBeat)');
  }

  // fallback ALSO returns 0 items → neutral "no items", usedFallback true, not a hard fail
  {
    const { doFetch } = scripted({ 'P': { items: [], status: 404 }, 'FB': { items: [], status: 200 } });
    const r = await fetchWithFallback('P', { fallbackUrl: 'FB', doFetch });
    ok(r.items.length === 0 && r.usedFallback === true && r.reason === 'no items', 'fallback empty → neutral "no items"');
  }

  // no fallback configured + GNews derivable → tries gnews; here gnews also empty → neutral
  {
    const { doFetch, calls } = scripted({ 'P': { items: [], status: 404 }, [gnews()]: { items: [], status: 200 } });
    const r = await fetchWithFallback('P', { gnews, doFetch });
    ok(calls.includes(gnews()) && r.usedFallback === true, 'derives GNews fallback when none configured');
  }

  // no fallback at all → unavailable (not usedFallback)
  {
    const { doFetch } = scripted({ 'P': { items: [], status: 500 } });
    const r = await fetchWithFallback('P', { doFetch }); // no gnews, no fallbackUrl
    ok(r.items.length === 0 && r.usedFallback === false && /unavailable/.test(r.reason), 'no fallback → unavailable');
  }
}

await run();
console.log(`\nFEED-FETCH — ${fail} failures, ${pass} passed`);
console.log(fail === 0 ? 'ALL PASS' : 'FAILURES ABOVE');
process.exit(fail ? 1 : 0);
