// AJ1: server-side web search ladder for api/discover.js?mode=search. Resolves keys from env (never
// to the client), applies a hard daily cap on Firecrawl web searches (default 5/day), and always
// returns handoff buttons. No new api/ file. Pure ladder logic lives in modules/search-v2/providers.
import { webSearch } from '../src/modules/search-v2/providers.js';

const WEB_CAP = Number(process.env.WEB_SEARCH_DAILY_CAP || 5);
// Per-instance daily counter (resets on cold start; NEEDS-DEVICE for cross-instance persistence —
// same trade-off as the extract budget). Reported as capLeft so the client/debug can show it.
let _day = '', _used = 0;
function roll() { const d = new Date().toISOString().slice(0, 10); if (d !== _day) { _day = d; _used = 0; } }

async function braveFetch(q) {
  const key = process.env.BRAVE_SEARCH_API_KEY;
  const r = await fetch(`https://api.search.brave.com/res/v1/web/search?q=${encodeURIComponent(q)}&count=10`, {
    headers: { Accept: 'application/json', 'X-Subscription-Token': key }, signal: AbortSignal.timeout(6000),
  });
  if (!r.ok) throw new Error('brave ' + r.status);
  return r.json();
}
async function firecrawlFetch(q) {
  const key = process.env.FIRECRAWL_API_KEY;
  const r = await fetch('https://api.firecrawl.dev/v2/search', {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
    body: JSON.stringify({ query: q, limit: 8 }), signal: AbortSignal.timeout(9000),
  });
  if (!r.ok) throw new Error('firecrawl ' + r.status);
  return r.json();
}

/** Run the ladder for a query. Returns { results, provider, handoffs, note, capLeft }. */
export async function runWebSearch(q) {
  roll();
  const braveKey = !!process.env.BRAVE_SEARCH_API_KEY;
  const fcKey = !!process.env.FIRECRAWL_API_KEY;
  const fcAllowed = fcKey && _used < WEB_CAP;
  // wrap firecrawl so a successful call consumes one unit of the daily cap
  const firecrawl = fcAllowed ? async (query) => { _used += 1; return firecrawlFetch(query); } : null;
  const out = await webSearch(q, { braveKey, brave: braveKey ? braveFetch : null, fcAllowed, firecrawl });
  return { ...out, capLeft: Math.max(0, WEB_CAP - _used), cap: WEB_CAP };
}

/** Report-safe web-search budget for ?debug (booleans + counts; no keys). */
export function webSearchDebug() {
  roll();
  return { braveKey: !!process.env.BRAVE_SEARCH_API_KEY, firecrawlKey: !!process.env.FIRECRAWL_API_KEY, webUsedToday: _used, webCap: WEB_CAP };
}
