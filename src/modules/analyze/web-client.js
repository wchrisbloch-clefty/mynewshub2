// Moved out of App.jsx in R76 (lazy): the pasted-link listen call and the web search behind a search box.
export async function fetchListen(url) {
  try {
    const r = await fetch('/api/listen', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url }),
      signal: AbortSignal.timeout(60000),
    });
    if (!r.ok) return { summary: '', provenance: 'show-notes', error: `HTTP ${r.status}` };
    return await r.json();
  } catch (e) {
    return { summary: '', provenance: 'show-notes', error: e.name === 'TimeoutError' ? 'Timed out' : 'Network error' };
  }
}

export async function fetchWebSearch(query, { fetchRSS, fetchWithTimeout }) {
  // Primary: Google News RSS via existing CORS proxy chain — returns real recent articles
  try {
    const gnUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=en-US&gl=US&ceid=US:en`;
    const { items } = await fetchRSS(gnUrl);
    if (items && items.length > 0) {
      return items.slice(0, 8).map(item => ({
        title: item.title,
        desc: item.desc ? item.desc.replace(/<[^>]*>/g, '').slice(0, 200) : '',
        link: item.link,
        source: item.source || 'Google News',
        pubDate: item.pubDate,
      }));
    }
  } catch {}

  // Fallback: DuckDuckGo Instant Answer
  try {
    const r = await fetchWithTimeout(`https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_redirect=1&no_html=1`, 6000);
    if (r.ok) {
      const d = await r.json();
      const results = [];
      if (d.AbstractText && d.AbstractURL) {
        results.push({ title: d.Heading || query, desc: d.AbstractText, link: d.AbstractURL, source: d.AbstractSource || 'Web' });
      }
      (d.RelatedTopics || []).slice(0, 5).forEach(t => {
        if (t.Text && t.FirstURL) {
          results.push({ title: t.Text.split(' - ')[0] || t.Text, desc: t.Text, link: t.FirstURL, source: 'DuckDuckGo' });
        }
      });
      if (results.length > 0) return results;
    }
  } catch {}
  return [];
}
