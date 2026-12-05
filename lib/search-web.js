// AJ1 + R1: server-side web search ladder for api/discover.js?mode=search. Resolves keys from env
// (never to the client). Firecrawl web-search usage counts against the SAME persistent Firecrawl
// budget as extract (25/day, 600/month — lib/fc-budget) AND a separate persistent 5/day web sub-cap,
// so a day of web searches can't blow the shared cap. In-memory fallback only when there is no safe
// server key. Brave does NOT touch the Firecrawl budget. Always returns handoff buttons.
import { webSearch } from '../src/modules/search-v2/providers.js';
import { makePersistentBudget } from './fc-budget.js';

export const WEB_CAP = Number(process.env.WEB_SEARCH_DAILY_CAP || 5);

// Shared Firecrawl budget (id 'firecrawl', 25/600 — combined with extract) + the web sub-cap row.
const shared = makePersistentBudget();                                   // 25/day, 600/month
const webSub = makePersistentBudget(WEB_CAP, 100000, () => Date.now(), { id: 'firecrawl-web' }); // 5/day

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

/** Run the ladder for a query. Returns { results, provider, handoffs, note, capLeft, persistent }. */
export async function runWebSearch(q, deps = {}) {
  const sb = deps.shared || shared, ws = deps.webSub || webSub;
  const braveKey = deps.braveKey != null ? deps.braveKey : !!process.env.BRAVE_SEARCH_API_KEY;
  const fcKey = deps.fcKey != null ? deps.fcKey : !!process.env.FIRECRAWL_API_KEY;
  const brave = deps.brave || (braveKey ? braveFetch : null);
  const fcRaw = deps.firecrawl || (fcKey ? firecrawlFetch : null);

  // Decide, BEFORE calling Firecrawl, whether both the web sub-cap and the shared cap allow it.
  let fcAllowed = false, capLeft = 0, persistent = false, reason = '';
  if (fcKey && fcRaw) {
    const w = await ws.check(null);           // tighter 5/day sub-cap first
    persistent = !!w.persistent;
    if (!w.allowed) { reason = 'web-cap'; }
    else {
      const s = await sb.check(null);         // shared 25/600 (combined with extract)
      persistent = persistent && !!s.persistent;
      if (!s.allowed) { reason = s.reason || 'budget'; }
      else fcAllowed = true;
    }
  }
  try { const st = await ws.state(); capLeft = Math.max(0, (st.dayCap || WEB_CAP) - (st.dayUsed || 0)); } catch { capLeft = 0; }

  // Firecrawl is allowed only when both caps passed; Brave is independent of the Firecrawl budget.
  const firecrawl = fcAllowed ? fcRaw : null;
  const out = await webSearch(q, { braveKey, brave, fcAllowed, firecrawl });
  if (!fcAllowed && reason && out.provider === 'handoff') out.note = reason === 'web-cap' ? 'Web search daily limit reached — use the buttons.' : 'Firecrawl budget reached for today — use the buttons.';
  return { ...out, capLeft, cap: WEB_CAP, persistent };
}

/** Report-safe web-search status for ?debug (booleans + counts; no keys). */
export async function webSearchDebug(deps = {}) {
  const sb = deps.shared || shared, ws = deps.webSub || webSub;
  let webState = {}, sharedState = {};
  try { webState = await ws.state(); } catch { /* */ }
  try { sharedState = await sb.state(); } catch { /* */ }
  return {
    braveKey: deps.braveKey != null ? deps.braveKey : !!process.env.BRAVE_SEARCH_API_KEY,
    firecrawlKey: deps.fcKey != null ? deps.fcKey : !!process.env.FIRECRAWL_API_KEY,
    webUsedToday: webState.dayUsed || 0, webCap: webState.dayCap || WEB_CAP,
    firecrawlDay: `${sharedState.dayUsed || 0}/${sharedState.dayCap || 25}`,
    firecrawlMonth: `${sharedState.monthUsed || 0}/${sharedState.monthCap || 600}`,
    persistent: webState.persistent !== false && sharedState.persistent !== false,
  };
}
