// AJ1: Search v2 — Web provider ladder (PURE logic; fetch injected). Order: (a) Brave Search API
// when BRAVE_SEARCH_API_KEY is present server-side; (b) Firecrawl search under the shared daily cap;
// (c) always-available handoff buttons (Google/DuckDuckGo/Bing) so the reader can ALWAYS search
// outside the platform. This runs server-side via api/discover.js?mode=search; the client only sees
// {results, provider, handoffs, capLeft}. No keys reach the browser.

export const HANDOFFS = (q) => {
  const e = encodeURIComponent(q || '');
  return [
    { name: 'Google', url: `https://www.google.com/search?q=${e}` },
    { name: 'DuckDuckGo', url: `https://duckduckgo.com/?q=${e}` },
    { name: 'Bing', url: `https://www.bing.com/search?q=${e}` },
  ];
};

const normBrave = (j) => ((j && j.web && j.web.results) || []).map((r) => ({ title: r.title, url: r.url, domain: (() => { try { return new URL(r.url).host.replace(/^www\./, ''); } catch { return ''; } })(), snippet: (r.description || '').replace(/<[^>]+>/g, '').slice(0, 220) }));
const normFirecrawl = (j) => ((j && (j.data || j.results)) || []).map((r) => ({ title: r.title || r.metadata?.title || '', url: r.url, domain: (() => { try { return new URL(r.url).host.replace(/^www\./, ''); } catch { return ''; } })(), snippet: (r.description || r.snippet || '').slice(0, 220) })).filter((r) => r.url);

/**
 * Run the web ladder. `deps`: { brave?: async(q)->json, firecrawl?: async(q)->json, braveKey:bool,
 * fcAllowed:bool }. Returns { results, provider, handoffs, note }. Always returns handoffs.
 */
export async function webSearch(q, deps = {}) {
  const handoffs = HANDOFFS(q);
  const base = { handoffs, results: [], provider: 'handoff', note: '' };
  if (!q || !q.trim()) return base;
  // (a) Brave
  if (deps.braveKey && deps.brave) {
    try { const j = await deps.brave(q); const results = normBrave(j); if (results.length) return { handoffs, results, provider: 'brave', note: '' }; } catch { /* fall through */ }
  }
  // (b) Firecrawl, under the shared daily cap
  if (deps.fcAllowed && deps.firecrawl) {
    try { const j = await deps.firecrawl(q); const results = normFirecrawl(j); if (results.length) return { handoffs, results, provider: 'firecrawl', note: '' }; } catch { /* fall through */ }
  }
  // (c) handoff only
  return { handoffs, results: [], provider: 'handoff', note: deps.fcAllowed === false ? 'Web search is rate-limited today — use the buttons.' : 'Open your search outside the hub.' };
}
