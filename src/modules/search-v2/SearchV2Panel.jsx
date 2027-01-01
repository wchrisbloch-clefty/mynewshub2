// AJ1: Search v2 full page (LAZY). Scopes: My feed | News | Web | Sources. My feed is relevance-
// ranked + typo-tolerant + clustered (rankMyFeed, client, works offline). News merges Google + Bing
// RSS via the app proxy. Web runs the server ladder (/api/discover?mode=search) and ALWAYS shows
// handoff buttons. Operators help popover. History in localStorage. The small search INPUT stays in
// the initial chunk; this panel is lazy.
import { useEffect, useMemo, useRef, useState } from 'react';
import './SearchV2Panel.css';
import { parseQuery, whenToken } from './parse.js';
import { rankMyFeed, mergeNews } from './rank.js';
import { firstTime, ONE_ROW } from './fold.js';

const SCOPES = [['feed', 'My feed'], ['news', 'News'], ['web', 'Web'], ['sources', 'Sources']];
const ld = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } };
const sv = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* */ } };
const host = (u) => { try { return new URL(u).host.replace(/^www\./, ''); } catch { return ''; } };

export function SearchV2Panel({ articles = [], initialQuery = '', onReadItem, onClose, onFollowSearch }) {
  const [q, setQ] = useState(initialQuery);
  const [scope, setScope] = useState('feed');
  const [news, setNews] = useState(null);
  const [web, setWeb] = useState(null);
  const [showHelp, setShowHelp] = useState(false);
  const [history, setHistory] = useState(() => ld('searchHistory', []));
  const abortRef = useRef(null);
  const debRef = useRef(null);

  // R159: closing gives the page back where it was (an iPhone moves it when the keyboard comes up)
  const [y0] = useState(() => window.scrollY);
  useEffect(() => () => requestAnimationFrame(() => { if (Math.abs(window.scrollY - y0) > 1) window.scrollTo(0, y0); }), [y0]);
  const parsed = useMemo(() => parseQuery(q), [q]);
  const feedRows = useMemo(() => (q.trim() ? rankMyFeed(articles, q) : []), [articles, q]);

  const remember = (query) => { if (!query.trim()) return; setHistory((h) => { const n = [query, ...h.filter((x) => x !== query)].slice(0, 12); sv('searchHistory', n); return n; }); };

  // News + Web fetch when their scope is active (debounced, abortable). My feed is instant/offline.
  useEffect(() => {
    if (!q.trim() || (scope !== 'news' && scope !== 'web')) return;
    clearTimeout(debRef.current);
    debRef.current = setTimeout(async () => {
      abortRef.current && abortRef.current.abort();
      const ctrl = new AbortController(); abortRef.current = ctrl; const signal = ctrl.signal;
      try {
        if (scope === 'news') {
          const when = whenToken(parsed);
          const gq = encodeURIComponent((parsed.raw || q) + (when ? ` when:${when}` : ''));
          const urls = [
            `https://news.google.com/rss/search?q=${gq}&hl=en-US&gl=US&ceid=US:en`,
            `https://www.bing.com/news/search?q=${encodeURIComponent(parsed.raw || q)}&format=rss`,
          ];
          const lists = await Promise.all(urls.map(async (u) => {
            try { const r = await fetch(`/api/feed?url=${encodeURIComponent(u)}`, { signal }); if (!r.ok) return []; const j = await r.json(); return j.items || []; } catch { return []; }
          }));
          if (!signal.aborted) setNews(mergeNews(lists));
        } else {
          const r = await fetch('/api/discover', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode: 'search', q: parsed.raw || q }), signal });
          const got = r.ok ? await r.json() : { results: [], provider: 'handoff', handoffs: [] }, fresh = firstTime();
          if (!signal.aborted) setWeb({ ...got, results: (got.results || []).filter(x => fresh(x.url)) }); // R168
        }
      } catch { if (!signal.aborted) { scope === 'news' ? setNews([]) : setWeb({ results: [], provider: 'handoff', handoffs: [] }); } }
    }, 300);
    return () => clearTimeout(debRef.current);
  }, [q, scope, parsed]);

  useEffect(() => () => abortRef.current && abortRef.current.abort(), []);

  const open = (item) => { remember(q); onReadItem && onReadItem(item); };
  const g = (name, url) => <a key={name} className="s2-handoff" href={url} target="_blank" rel="noreferrer">{`Search on ${name} ↗`}</a>;

  return (
    <div className="s2-overlay" onClick={onClose}>
      <div className="s2-panel" onClick={(e) => e.stopPropagation()}>
        <div className="s2-bar">
          <input className="s2-input" autoFocus placeholder="Search everything…" value={q}
            onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') remember(q); }} aria-label="Search"/>
          <button className="s2-help-btn" onClick={() => setShowHelp((v) => !v)} aria-label="Search operators">?</button>
          <button className="s2-close" onClick={onClose} aria-label="Close search">✕</button>
        </div>
        {showHelp && (
          <div className="s2-help">
            <code>"exact phrase"</code> · <code>-exclude</code> · <code>site:domain</code> · <code>source:Name</code> · <code>when:7d</code> · <code>in:energy</code>
          </div>
        )}
        <div className="s2-scopes" role="tablist">
          {SCOPES.map(([k, label]) => (
            <button key={k} role="tab" aria-selected={scope === k} className={`s2-scope ${scope === k ? 'on' : ''}`} onClick={() => setScope(k)}>{label}</button>
          ))}
        </div>

        <div className="s2-body">
          {!q.trim() && history.length > 0 && (
            <div className="s2-history">
              <div className="s2-sec-label">Recent</div>
              {history.map((h, i) => <button key={i} className="s2-hist-item" onClick={() => setQ(h)}>{h}</button>)}
              <button className="s2-hist-clear" onClick={() => { setHistory([]); sv('searchHistory', []); }}>Clear recent</button>
            </div>
          )}

          {q.trim() && scope === 'feed' && (
            feedRows.length ? feedRows.map((r, i) => (
              <button key={ONE_ROW ? r._key : r.item.link || i} className="s2-row" onClick={() => open(r.item)}>
                <div className="s2-title">{r.item.title}</div>
                <div className="s2-meta"><span>{r.item.source}</span>{r.alsoCount > 0 && <span className="s2-also">also covered by {r.alsoCount}</span>}</div>
              </button>
            )) : <div className="s2-empty">No matches in your feed. Try the News or Web tabs.</div>
          )}

          {q.trim() && scope === 'news' && (
            news === null ? <div className="s2-empty">Searching news…</div>
              : news.length ? news.map((r, i) => (
                <button key={ONE_ROW ? r._key : r.link || i} className="s2-row" onClick={() => open(r)}>
                  <div className="s2-title">{r.title}</div>
                  <div className="s2-meta"><span>{r.source || host(r.link)}</span>{r.alsoCount > 0 && <span className="s2-also">+{r.alsoCount} more</span>}</div>
                </button>
              )) : <div className="s2-empty">No news results. {SCOPES && <>Try <button className="s2-inline" onClick={() => setScope('web')}>Web</button>.</>}</div>
          )}

          {q.trim() && scope === 'web' && (
            <>
              {web && web.results && web.results.length > 0 && web.results.map((r, i) => (
                <a key={i} className="s2-row s2-weblink" href={r.url} target="_blank" rel="noreferrer">
                  <div className="s2-title">{r.title}</div>
                  <div className="s2-webdomain">{r.domain || host(r.url)}</div>
                  {r.snippet && <div className="s2-snippet">{r.snippet}</div>}
                </a>
              ))}
              {(!web || !web.results || !web.results.length) && (
                <div className="s2-empty">{(web && web.note) || 'Web results appear here.'}</div>
              )}
              <div className="s2-handoffs">
                {(web && web.handoffs ? web.handoffs : [{ name: 'Google', url: `https://www.google.com/search?q=${encodeURIComponent(q)}` }, { name: 'DuckDuckGo', url: `https://duckduckgo.com/?q=${encodeURIComponent(q)}` }, { name: 'Bing', url: `https://www.bing.com/search?q=${encodeURIComponent(q)}` }]).map((h) => g(h.name, h.url))}
              </div>
              {web && web.capLeft != null && <div className="s2-note">Web searches left today: {web.capLeft}</div>}
            </>
          )}

          {q.trim() && scope === 'sources' && (
            <div className="s2-empty">
              Find a publisher to follow in <button className="s2-inline" onClick={onClose}>Customize → Sources</button>, or follow this search:
              {onFollowSearch && <button className="s2-follow" onClick={() => onFollowSearch(q)}>★ Follow “{q}”</button>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
