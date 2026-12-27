// /api/discover.js — coverage-gap discovery.
//
// Runs a SECOND, wider scan independent of the reader's followed sources, so a big
// story can surface even when none of their configured feeds carried it. Keyed off
// the category's topic keywords (passed from App.jsx). Discovery feeds: Google News
// topic search (aggregates many outlets, each item carries its <source>), Hacker News
// (Algolia) for tech, and Reddit search RSS. Returns only stories that (a) multiple
// discovery outlets cover AND (b) none of the reader's own sources touched. Every
// returned item is capped at 'reported' tier — found via a wide net, not the reader's
// curated primaries. Standalone file; does not touch other /api functions.

import { makeQueryCache, makeThrottle, normQuery, originAllowed, clientIp } from '../lib/search-guard.js';
import { askGoogle, isGoogle } from '../lib/google-news.js'; // R135
// AO5: warm-instance 10-min cache for mode=newsletters (content changes slowly; no key leaks).
let _nlCache = null;
// R2: warm-instance query cache + per-IP throttle for mode=search (bounded; in-memory by design).
const _SEARCH_CACHE = makeQueryCache();
const _SEARCH_THROTTLE = makeThrottle();

async function readBody(req) {
  if (req.body && typeof req.body === 'object' && !req.body.on) return req.body;
  if (typeof req.body === 'string') { try { return JSON.parse(req.body); } catch { return {}; } }
  return new Promise(resolve => {
    let d = '';
    req.on('data', c => { d += c; });
    req.on('end', () => { try { resolve(JSON.parse(d || '{}')); } catch { resolve({}); } });
    req.on('error', () => resolve({}));
  });
}

const decode = s => String(s || '')
  .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n))
  .trim();

const STOP = new Set('the a an of to in on for and or but with from as at by is are was were be been has have had will would this that these those it its他 he she they we you i new news says say after over into more amid'.split(' '));
function tokens(title) {
  return (title.toLowerCase().match(/[a-z0-9]{3,}/g) || []).filter(w => !STOP.has(w));
}
function titleKey(title) {
  return tokens(title).slice(0, 6).sort().join(' ');
}
function similar(aTokens, bTokens) {
  const b = new Set(bTokens);
  const shared = aTokens.filter(t => b.has(t)).length;
  return shared >= 3; // ≥3 shared meaningful tokens ≈ same story
}

// Parse a Google-News-style RSS: each <item> has <title>, <link>, <source>.
function parseGoogleNews(xml) {
  const items = [];
  const re = /<item>([\s\S]*?)<\/item>/g;
  let m;
  while ((m = re.exec(xml)) && items.length < 40) {
    const block = m[1];
    const title = decode((block.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || '');
    const link = decode((block.match(/<link>([\s\S]*?)<\/link>/) || [])[1] || '');
    const source = decode((block.match(/<source[^>]*>([\s\S]*?)<\/source>/) || [])[1] || '');
    const pubDate = decode((block.match(/<pubDate>([\s\S]*?)<\/pubDate>/) || [])[1] || '');
    if (title && link) items.push({ title: title.replace(/ - [^-]*$/, '').trim(), link, source: source || 'Web', pubDate });
  }
  return items;
}

async function getFeed(url) {
  try {
    const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; MyNewsHub/1.0)' }, signal: AbortSignal.timeout(9000) });
    return r.ok ? { ok: true, items: parseGoogleNews(await r.text()) } : { ok: false, status: r.status, err: `HTTP ${r.status}` };
  } catch (e) { return { ok: false, status: 0, err: e && e.name === 'TimeoutError' ? 'timeout' : 'network' }; }
}
// R135: the same rules as the feeds: once per few minutes, a few at a time, the last good answer when Google refuses
const fetchFeed = async url => (await (isGoogle(url) ? askGoogle(url, () => getFeed(url), { kind: 'scan' }) : getFeed(url))).items || [];

const norm = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
function isFollowed(source, followedNorm) {
  const s = norm(source);
  if (!s) return false;
  return followedNorm.some(f => f && (f.includes(s) || s.includes(f)));
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });

  let body;
  try { body = await readBody(req); } catch { return res.status(400).json({ error: 'Bad body' }); }

  // AJ1 + R2: web-search ladder (Brave → Firecrawl under the shared+web caps → handoff buttons). No
  // new api file. A POST ignores s-maxage, so we cache in-function (10 min), same-site-guard the POST,
  // and throttle per IP (20/10 min → handoff, never an error) to protect the Brave/Firecrawl quota.
  if (body.mode === 'search') {
    const q = String(body.q || '').slice(0, 300);
    const e = encodeURIComponent(q);
    const handoffs = [{ name: 'Google', url: `https://www.google.com/search?q=${e}` }, { name: 'DuckDuckGo', url: `https://duckduckgo.com/?q=${e}` }, { name: 'Bing', url: `https://www.bing.com/search?q=${e}` }];
    if (q.trim().length < 2) return res.status(200).json({ results: [], provider: 'handoff', note: 'Type at least 2 characters.', capLeft: 0, handoffs });
    try {
      if (!originAllowed(req.headers)) return res.status(200).json({ results: [], provider: 'handoff', note: 'Open your search outside the hub.', capLeft: 0, handoffs });
      if (!_SEARCH_THROTTLE.allow(clientIp(req.headers))) return res.status(200).json({ results: [], provider: 'handoff', note: 'Too many searches — use the buttons.', capLeft: 0, handoffs });
      const ck = normQuery(q);
      const cached = _SEARCH_CACHE.get(ck);
      if (cached) return res.status(200).json({ ...cached, cached: true });
      const { runWebSearch } = await import('../lib/search-web.js');
      const out = await runWebSearch(q);
      if (out.results && out.results.length) _SEARCH_CACHE.set(ck, out); // cache only non-empty
      return res.status(200).json(out);
    } catch {
      return res.status(200).json({ results: [], provider: 'handoff', note: 'Web search unavailable — use the buttons.', capLeft: 0, handoffs });
    }
  }
  // AO5 + AP1: SmartBrief inbound READ path. Returns the latest ≤3 newsletters per publisher from
  // public.newshub_newsletters (server key only — never a key to the client); [] when the table is
  // empty or no server key is configured. Cached 10 min in-function (the content changes slowly).
  //
  // AP1 — OWNER GATE: this content is CB's subscriber-only inbox, so the request must carry the
  // owner token (x-newshub-owner == env NEWSHUB_OWNER_TOKEN). The gate runs BEFORE the cache read,
  // so a non-owner can never be served a cached owner response, and any miss returns the same
  // empty 200 with no hint why. The cache therefore only ever holds, and only ever serves, data
  // to an authenticated owner.
  if (body.mode === 'newsletters') {
    try {
      const { ownerOk } = await import('../lib/owner-gate.js');
      if (!ownerOk(req.headers)) return res.status(200).json({ newsletters: [] });
      const now = Date.now();
      if (_nlCache && now - _nlCache.at < 10 * 60e3) return res.status(200).json({ newsletters: _nlCache.v, cached: true });
      const { readNewsletters } = await import('../lib/newsletters-read.js');
      const nl = await readNewsletters({});
      _nlCache = { at: now, v: nl };
      return res.status(200).json({ newsletters: nl });
    } catch { return res.status(200).json({ newsletters: [] }); }
  }

  const keywords = (Array.isArray(body.keywords) ? body.keywords : []).filter(Boolean).slice(0, 4);
  const followedNorm = (Array.isArray(body.followedSources) ? body.followedSources : []).map(norm).filter(Boolean);
  const category = String(body.category || 'general');
  // mode 'gap' (default): coverage gaps only — clusters ≥2 outlets cover that none of
  // the reader's sources touched. mode 'feed': the FULL wide multi-source scan for a
  // topic/team/league — every matching story (≥1 outlet), no followed-source exclusion,
  // so a followed team surfaces stories from ANY outlet, not just the reader's feeds.
  const mode = body.mode === 'feed' ? 'feed' : 'gap';
  if (!keywords.length) return res.status(200).json({ items: [] });

  // Build discovery feed URLs (Google News topic search per keyword; HN for tech).
  const urls = keywords.map(k => `https://news.google.com/rss/search?q=${encodeURIComponent(k)}&hl=en-US&gl=US&ceid=US:en`);
  if (category === 'tech') urls.push('https://hnrss.org/newest?points=100');

  const results = await Promise.all(urls.map(fetchFeed));
  const all = results.flat();
  if (!all.length) return res.status(200).json({ items: [] });

  // Cluster near-duplicate titles across outlets.
  const clusters = [];
  for (const it of all) {
    const tk = tokens(it.title);
    if (tk.length < 3) continue;
    let placed = false;
    for (const c of clusters) {
      if (similar(tk, c.tokens)) { c.items.push(it); c.sources.add(norm(it.source)); placed = true; break; }
    }
    if (!placed) clusters.push({ key: titleKey(it.title), tokens: tk, items: [it], sources: new Set([norm(it.source)]) });
  }

  const toItem = c => {
    // Lead = most recent item in the cluster (feed) or first (gap ordering by outlets).
    const lead = mode === 'feed'
      ? c.items.slice().sort((a, b) => new Date(b.pubDate || 0) - new Date(a.pubDate || 0))[0]
      : c.items[0];
    const outlets = [...new Set(c.items.map(it => it.source).filter(Boolean))];
    return {
      title: lead.title,
      link: lead.link,
      source: lead.source,
      pubDate: lead.pubDate || '',
      outlets: outlets.slice(0, 5),
      outletCount: c.sources.size,
      tier: 'reported', // capped — found via a wide net, never 'verified'
    };
  };

  let items;
  if (mode === 'feed') {
    // Full wide scan: every matching cluster (≥1 outlet), most-recent first, up to 24.
    // No followed-source exclusion — a followed team gets stories from ANY outlet.
    items = clusters
      .map(toItem)
      .sort((a, b) => new Date(b.pubDate || 0) - new Date(a.pubDate || 0))
      .slice(0, 24);
  } else {
    // A gap = covered by ≥2 distinct discovery outlets AND none of the reader's sources.
    items = clusters
      .filter(c => c.sources.size >= 2)
      .filter(c => !c.items.some(it => isFollowed(it.source, followedNorm)))
      .map(toItem)
      .sort((a, b) => b.outletCount - a.outletCount)
      .slice(0, 6);
  }

  res.setHeader('Cache-Control', 's-maxage=900, stale-while-revalidate=3600');
  return res.status(200).json({ items });
}
