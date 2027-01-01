import '../interests/words.js'; // R129: For Me's word list travels with the feed reader
// AH2: one fetch-with-fallback rule, pure + unit-tested (inject doFetch(url)→{items,status}).
// Trigger: the fallback runs when the primary yields NO items — whether that is a non-200, a 200 with
// 0 items, or a timeout/error (status 0). A "thin" primary (a few items) plus a mergeFallbackUrl
// fetches both and merges (dedupe by link). If a fallback also returns 0 items the result is a neutral
// "no items" (usedFallback:true), never a hard failure. Items keep the feed's name upstream, so the
// source's rank/sub/alt are unchanged.
// AG1/AH2: Google News `site:` search is the reliable fallback for a publisher whose own RSS blocks
// or 404s. Derived from the primary host; never GNews → GNews.
export function gnewsFallback(url) {
  try {
    const h = new URL(url).hostname.replace(/^www\./, '');
    if (!h || h.includes('news.google.com')) return '';
    return `https://news.google.com/rss/search?q=when:2d%20site:${h}&hl=en-US&gl=US&ceid=US:en`;
  } catch { return ''; }
}

// AP2: instrumentation — count EVERY real /api/feed request (batch POST + single GET), split by
// kind and by section, so the ?debug report can show WHERE the first-load fan-out comes from.
// Zero-cost in production: writes only when window.__dbg already exists (set under ?debug=1).
function fcStats() {
  if (typeof window === 'undefined' || !window.__dbg) return null;
  // AR1.3: batchStatus makes an endpoint-level crash visible in ONE line of the report (the Dec-7
  // P0 showed up only as 120 "empty" sources); lastBatchError carries the most recent 4xx/5xx/throw.
  return (window.__dbg.feedCalls = window.__dbg.feedCalls || { batchPosts: 0, urlsPerBatch: [], singleGets: 0, fallbacks: 0, failures: 0, retries: 0, bySection: {}, batchStatus: { '200': 0, '4xx': 0, '5xx': 0, other: 0 }, lastBatchError: null });
}
function fcSection(s) {
  const st = fcStats(); if (!st || !s) return null;
  return (st.bySection[s] = st.bySection[s] || { batchPosts: 0, fallbacks: 0, singleGets: 0, failures: 0 });
}

// R135: one page load asks for a Google News address once. Two sources (or two sections) with the same address share the
// answer; a good one stands for 5 minutes, a refusal for one.
const ASKED = new Map(), ONCE_MS = 5 * 60e3;
const known = u => { const e = ASKED.get(u); if (!e || Date.now() - e.at > e.ms) return null; return e.p; };
const once = (u, p) => { const e = { at: Date.now(), ms: ONCE_MS, p }; ASKED.set(u, e); p.then(r => { if (!(r && (r.items || []).length)) e.ms = 60e3; }, () => ASKED.delete(u)); return p; };
export const __forgetAsked = () => ASKED.clear();
// An answer the server kept from before: every story carries the time it was really fetched.
const kept = d => (d.stale ? (d.items || []).map(i => ({ ...i, _at: d.at })) : d.items || []);

// AH2: the /api/feed proxy fetch, built in this lazy chunk (takes App's fetchWithTimeout) so it stays
// out of the initial bundle. Returns { items, status } with the real upstream status.
export function makeProxyFetch(fetchWithTimeout) {
  const ask = async u => {
    const st = fcStats(); if (st) st.singleGets++;
    const r = await fetchWithTimeout(`/api/feed?url=${encodeURIComponent(u)}`, 10000);
    if (r.ok) { const d = await r.json(); return { items: kept(d), status: d.status || ((d.items && d.items.length) ? 200 : 0) }; }
    if (st) st.failures++;
    return { items: [], status: r.status || 0 };
  };
  return u => (isGNewsUrl(u) ? known(u) || once(u, ask(u)) : ask(u));
}

// AN6: ONE POST to /api/feed for up to 12 feeds → Map(url → {items,status,error}). Reduces the
// first-load fan-out from ~147 function invocations to ≤20. Returns null on transport failure so
// the caller can fall back to per-feed GET.
export function makeBatchFetch(fetchWithTimeout) {
  // AR1.3: a batch call that fails at the ENDPOINT (4xx/5xx/throw) no longer returns a bare null
  // that the caller records as "empty"/httpStatus 0. It returns a status-carrying map so every feed
  // in the batch reads `reason: batch-5xx|batch-4xx|batch-throw` with the real HTTP status, and it
  // records batchStatus + lastBatchError so a crash like the Dec-7 P0 is one glance in the report.
  const bucket = (st, code) => { if (!st) return; const b = st.batchStatus; if (code >= 500) b['5xx']++; else if (code >= 400) b['4xx']++; else if (code >= 200 && code < 300) b['200']++; else b.other++; };
  const errMap = (urls, status, error) => { const m = new Map(); for (const u of urls) m.set(u, { items: [], status, error, ms: 0 }); return m; };
  const post = async (urls) => {
    const st = fcStats(); if (st) { st.batchPosts++; st.urlsPerBatch.push(urls.length); }
    try {
      const r = await fetchWithTimeout('/api/feed', 12000, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ urls }),
      });
      bucket(st, r.status);
      if (!r.ok) {
        if (st) { st.failures++; st.lastBatchError = { status: r.status, at: Date.now() }; }
        return errMap(urls, r.status, r.status >= 500 ? 'batch-5xx' : 'batch-4xx');
      }
      const d = await r.json();
      const map = new Map();
      for (const res of (d.results || [])) map.set(res.url, { items: kept(res), status: res.status || 0, error: res.error, ms: res.ms || 0 });
      return map;
    } catch (e) {
      if (st) { st.failures++; st.batchStatus.other++; st.lastBatchError = { status: 0, err: (e && e.message) || 'throw', at: Date.now() }; }
      return errMap(urls, 0, 'batch-throw');
    }
  };
  return async urls => {
    const have = new Map(); for (const u of urls) if (isGNewsUrl(u) && known(u)) have.set(u, known(u));
    const rest = urls.filter((u, i) => !have.has(u) && !(isGNewsUrl(u) && urls.indexOf(u) < i)), p = rest.length ? post(rest) : Promise.resolve(new Map());
    for (const u of rest) if (isGNewsUrl(u)) once(u, p.then(m => m.get(u)));
    const out = new Map(await p); for (const [u, q] of have) out.set(u, (await q) || { items: [], status: 0 });
    return out;
  };
}

// AQ2: normalize a feed outcome into a stable reason code for the per-source health table.
export function reasonCode(status, err) {
  if (err === 'batch-5xx' || err === 'batch-4xx' || err === 'batch-throw') return err; // AR1.3: endpoint-level failure, not an empty feed
  if (err === 'blocked') return 'blocked';
  if (err === 'too-large') return 'too-large';
  if (err === 'timeout') return 'timeout';
  if (err === 'network') return 'network';
  if (err === 'exception' || err === 'parse') return err;
  if (status >= 400) return `http-${status}`;
  if (status === 0 && err) return err;
  return 'empty'; // 200 but 0 items parsed
}

// AN6: the batch already tried the PRIMARY url; when it came back empty, try ONLY the fallback
// (never re-fetch the primary) so an empty feed costs at most ONE extra request, not two or three.
export async function fetchFallbackOnly(url, { fallbackUrl, mergeFallbackUrl, gnews, doFetch, primaryStatus = 0 } = {}) {
  const fb = fallbackUrl || mergeFallbackUrl || (gnews ? gnews(url) : '');
  if (!fb || fb === url) return { items: [], status: primaryStatus, usedFallback: false, reason: `unavailable${primaryStatus ? ` (${primaryStatus})` : ''}` };
  try { const r = await doFetch(fb); const items = (r && r.items) || []; if (items.length) return { items, status: 200, usedFallback: true, via: 'Google News', reason: '' }; }
  catch { /* fall through */ }
  return { items: [], status: primaryStatus, usedFallback: true, reason: 'no items' };
}

// AN6 + AP2: load a whole category's feeds with FEW requests, from this LAZY chunk (keeps the
// orchestration out of the initial bundle). Two batched passes:
//   PASS 1 — batch all simple PRIMARY urls (≤12/POST).
//   PASS 2 — AP2 fix: the feeds that came back empty each need a fallback. The OLD code fetched
//            those fallbacks with ONE GET PER FEED — on live feeds, where many primaries are
//            blocked/slow, that is where the ~144 first-load fan-out came from. Now we collect the
//            fallback urls and BATCH them (≤12/POST) too. Same fallback urls fetched → ZERO
//            coverage loss, but the request count drops from O(empty feeds) to O(empty feeds / 12).
// thin-MERGE feeds (just DCF + VentureBeat per category) keep the per-feed merge path.
// Returns Map(feed → result). `section` is for the debug breakdown only.
// AV.2 B7 (D12): a known-SLOW host (hnrss.org — it timed out at ~3.1s and, inside the shared POST,
// held EVERY AI & Tech source to ~5.3s) never rides in the category batch. It gets its OWN POST, raced
// against a 1.5s cap and run IN PARALLEL with the category's batches; if it misses the cap, Hacker News
// comes from the Firebase API the app already calls for Trending (`hnFallback`).
const SLOW_FEED_RE = /hnrss\.org/i;
// R3: hosts OBSERVED slow (a fetch >2 s) join the slow lane on later loads — learned, never a URL list.
// Session memory + localStorage (7 days), both optional.
const SLOW_KEY = 'mnh_slow_hosts_v1';
const hostOf = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
let learned = null;
function slowHosts() {
  if (learned) return learned;
  learned = new Map();
  try { const o = JSON.parse(localStorage.getItem(SLOW_KEY) || '{}'); for (const [h, at] of Object.entries(o)) if (Date.now() - at < 7 * 864e5) learned.set(h, at); } catch { /* no storage */ }
  return learned;
}
export function learnSlowHost(url, ms) {
  const h = hostOf(url); if (!h || !(ms > 2000)) return;
  slowHosts().set(h, Date.now());
  try { localStorage.setItem(SLOW_KEY, JSON.stringify(Object.fromEntries(slowHosts()))); } catch { /* no storage */ }
}
export const isSlowFeed = f => { const u = String((f && f.url) || ''); return SLOW_FEED_RE.test(u) || slowHosts().has(hostOf(u)); };
const capped = (p, ms) => Promise.race([p, new Promise(res => setTimeout(() => res(null), ms))]);
// Hacker News front page from the Firebase API (top stories → items), as feed items. Pure over fetchJson.
export async function hnFirebaseItems(fetchJson, { limit = 20 } = {}) {
  const ids = await fetchJson('https://hacker-news.firebaseio.com/v0/topstories.json');
  const top = (Array.isArray(ids) ? ids : []).slice(0, limit);
  const items = await Promise.all(top.map(id => fetchJson(`https://hacker-news.firebaseio.com/v0/item/${id}.json`).catch(() => null)));
  return items.filter(x => x && x.title).map(x => ({
    title: x.title, link: x.url || `https://news.ycombinator.com/item?id=${x.id}`,
    pubDate: x.time ? new Date(x.time * 1000).toISOString() : '', desc: '',
  }));
}

// R28: sources whose PUBLISHER blocks us (EIA 403s every datacenter request; 247Sports 406s behind a
// bot challenge) or has no public feed (Watcher Guru). Known by NAME so saved feed lists are covered
// too. Their primary URL is NEVER requested: straight to the existing fallback, or — with none —
// "unavailable" with the reason and no network call.
export const BLOCKED_BY_PUBLISHER = {
  'EIA Today in Energy': 'blocks datacenter requests',
  '247Sports': 'bot challenge (406)',
  'Watcher Guru': 'no public feed',
  'Kentucky Sports Radio': 'blocks us (403)', // R127: and Google News has nothing from it, so nothing is asked at all
};
const NO_SECOND = new Set(['Kentucky Sports Radio']);
export function blockedReason(f) { return (f && (BLOCKED_BY_PUBLISHER[f.name] || (f.blocked === 'publisher' && (f.blockedReason || 'blocked by publisher')))) || ''; }
const isGNewsUrl = u => /news\.google\.com\//i.test(String(u || ''));
// the fallback a blocked source is served from ('' = none): its own fallback, or a primary that is
// ALREADY a Google News fallback (Watcher Guru), or the derived Google News site: search.
export function blockedFallbackUrl(f, gnews) { return (f && !NO_SECOND.has(f.name) && (f.fallbackUrl || f.mergeFallbackUrl || (isGNewsUrl(f.url) ? f.url : (gnews ? gnews(f.url) : '')))) || ''; }
export async function loadBlocked(feeds, { doFetch, gnews } = {}) {
  const out = new Map();
  await Promise.all((feeds || []).map(async f => {
    const why = blockedReason(f); const fb = blockedFallbackUrl(f, gnews);
    const base = { primarySkipped: true, blockedReason: why, ms: 0, via: fb ? 'Google News' : '' };
    if (!fb) { out.set(f, { ...base, items: [], status: 0, usedFallback: false, reason: `blocked-by-publisher: ${why}` }); return; }
    let items = [];
    try { const r = await doFetch(fb); items = (r && r.items) || []; } catch { items = []; }
    out.set(f, { ...base, items, status: items.length ? 200 : 0, usedFallback: true, reason: items.length ? '' : `blocked-by-publisher: ${why} (fallback empty)` });
  }));
  return out;
}

// R43: feed resilience. (a) a primary that answered 403/429/503 COOLS DOWN for 30 min (15 for Google News)
// — not requested again, its fallback / last-good copy serves meanwhile, the report says
// primarySkipped:"cooldown(<m>m)". (b) a host that timed out ≥2 times in 24 h gets ONE second-chance fetch
// (6 s cap) AFTER first paint, merged in late — never blocking. (c) every fallback-served source carries
// `primaryError` (status class or timeout). Session memory + localStorage, both optional.
const CD_KEY = 'mnh_feed_cooldown_v1', TO_KEY = 'mnh_feed_timeouts_v1';
const _mem = {};
function _load(k) { if (_mem[k]) return _mem[k]; let v = {}; try { v = JSON.parse(localStorage.getItem(k) || '{}') || {}; } catch { v = {}; } return (_mem[k] = v); }
function _save(k) { try { localStorage.setItem(k, JSON.stringify(_mem[k] || {})); } catch { /* storage blocked */ } }
export const COOLDOWN_STATUSES = new Set([403, 429, 503]);
export function cooldownMinutes(url) { return /news\.google\.com\//i.test(String(url || '')) ? 15 : 30; }
export function startCooldown(url, status, now = Date.now()) {
  if (!COOLDOWN_STATUSES.has(Number(status))) return null;
  const m = cooldownMinutes(url); const cd = _load(CD_KEY); cd[url] = { until: now + m * 60e3, status: Number(status) }; _save(CD_KEY); return cd[url];
}
// R87: a primary that fails with `network` on 3 page loads in a row is not asked again for 24 h (one try after
// that). Only a source with a fallback, counted once per page load; any other answer resets the count.
// R127: the same for an address that refuses or is gone (401, 402, 403, 404, 410, 451): not asked for 7 days.
const NET_KEY = 'mnh_feed_netfail_v1', NET_LOADS = 3, NET_SKIP_MS = 24 * 3600e3, GONE = new Set([401, 402, 403, 404, 410, 451]), GONE_SKIP_MS = 7 * 864e5;
let LOAD_ID = String(typeof performance !== 'undefined' ? Math.round(performance.timeOrigin) : Date.now());
export function __newLoad(id) { LOAD_ID = String(id); }
export function noteNetwork(url, failed, now = Date.now(), status = 0) {
  const m = _load(NET_KEY), e = m[url];
  if (!failed) { if (e) { delete m[url]; _save(NET_KEY); } return 0; }
  if (e && e.load === LOAD_ID) return e.n;
  const n = ((e && e.n) || 0) + 1; m[url] = { n, load: LOAD_ID }; _save(NET_KEY);
  if (n >= NET_LOADS) { const cd = _load(CD_KEY); cd[url] = GONE.has(status) ? { until: now + GONE_SKIP_MS, status } : { until: now + NET_SKIP_MS, status: 'network' }; _save(CD_KEY); }
  return n;
}
export function cooldownLeft(url, now = Date.now()) { const e = _load(CD_KEY)[url]; if (!e) return 0; const left = e.until - now; if (left <= 0) { delete _load(CD_KEY)[url]; _save(CD_KEY); return 0; } return Math.ceil(left / 60e3); }
export function noteTimeout(url, now = Date.now()) {
  const h = hostOf(url); if (!h) return 0; const to = _load(TO_KEY); const list = (to[h] || []).filter(t => now - t < 24 * 3600e3); list.push(now); to[h] = list; _save(TO_KEY); return list.length;
}
export function timeoutsIn24h(url, now = Date.now()) { const h = hostOf(url); return ((_load(TO_KEY)[h]) || []).filter(t => now - t < 24 * 3600e3).length; }
export function __resetResilience() { ASKED.clear(); for (const k of [CD_KEY, TO_KEY, NET_KEY]) { _mem[k] = {}; _save(k); } }
export const SECOND_CHANCE_MS = 6000;
// R54 (2): a REAL class — never "http-200" (a 200 that fell back means the primary had nothing usable).
// 403 / 429 / 5xx → their code; timeout; parse-error; a 200 with zero items → empty-200 (or no-items).
export function primaryErrorOf(status, err) {
  const st = Number(status) || 0; const e = String(err || '');
  if (st === 403 || st === 429) return String(st);
  if (st >= 400) return `http-${st}`;
  if (/timeout|abort/i.test(e)) return 'timeout';
  if (/parse|xml|json|syntax|unexpected token/i.test(e)) return 'parse-error';
  if (st === 200 || st === 0 && !e) return st === 200 ? 'empty-200' : 'no-items';
  return e ? e.slice(0, 24) : 'no-items';
}

// R87: a fallback that answers with nothing newer than 30 days is a dead feed. Its items are not used, so it
// never counts as an outlet; the source stays in the list and the report names it. An item without a date is not proof.
const DEAD_MS = 30 * 864e5;
export function markDead(res, now = Date.now()) {
  for (const [f, got] of res) {
    let r = got; if (!r || !(r.items || []).length) continue;
    // R118: most of the feed is more than 30 days old → its items without a date are most likely as old. They are left out, and Sources says so.
    { const when = r.items.map(i => new Date(i.pubDate).getTime()), old = when.filter(t => now - t > DEAD_MS).length; if (old * 2 > r.items.length) { const items = r.items.filter((_, i) => Number.isFinite(when[i])); r = { ...r, items, mostlyOld: true }; res.set(f, r); } }
    if (!r.usedFallback) continue;
    const newest = Math.max(...r.items.map(i => { const t = new Date(i.pubDate).getTime(); return Number.isFinite(t) ? t : Infinity; }));
    if (now - newest > DEAD_MS) res.set(f, { ...r, items: [], reason: 'dead-feed', newestAgeH: Math.round((now - newest) / 3600e3) });
  }
  return res;
}
export async function loadCategory(feeds, opts = {}) { const { onLate } = opts; return markDead(await loadFeeds(feeds, { ...opts, ...(onLate ? { onLate: m => onLate(markDead(m)) } : {}) })); }

export async function loadFeeds(feeds, { doFetch, batch, gnews, section, slowCapMs = 1500, hnFallback = null, onLate = null } = {}) {
  // R174: the feeds added in Round 27 go in a batch of their own beside the page's own, and the page waits for them 1.5 s at most (or as long
  // as its own take). Silent ones cost nothing more; what comes later joins like any late source.
  const added = onLate && batch ? (feeds || []).filter(f => f._new) : [], own = added.length ? feeds.filter(f => !f._new) : [];
  if (own.length) {
    const o = { doFetch, batch, gnews, section, slowCapMs, hnFallback, onLate }, late = loadFeeds(added, o), soon = capped(late, slowCapMs), r = await loadFeeds(own, o), n = await soon;
    if (n) return new Map([...r, ...n]);
    late.then(onLate).catch(() => {});
    return new Map([...r, ...added.map(f => [f, { items: [], status: 0, pending: true, usedFallback: false, reason: 'pending-late', ms: 0 }])]);
  }
  // R28: publisher-blocked sources skip their primary entirely
  const blocked = (feeds || []).filter(f => blockedReason(f));
  if (blocked.length) {
    const rest = (feeds || []).filter(f => !blocked.includes(f));
    const [b, r] = await Promise.all([loadBlocked(blocked, { doFetch, gnews }), rest.length ? loadFeeds(rest, { doFetch, batch, gnews, section, slowCapMs, hnFallback, onLate }) : new Map()]);
    return new Map([...r, ...b]);
  }
  // R43 (a): primaries in cooldown are not requested — fallback / last-good serves
  const cooled = (feeds || []).filter(f => cooldownLeft(f.url) > 0);
  if (cooled.length) {
    const rest = (feeds || []).filter(f => !cooled.includes(f));
    // R64: in PARALLEL with the healthy sources — these fallbacks used to finish before the category's own
    // batch even started, so every new cooldown pushed that page's first paint back by a full fetch.
    const cdRes = new Map(); const cdP = Promise.all(cooled.map(async f => {
      const m = cooldownLeft(f.url); const fb = f.fallbackUrl || f.mergeFallbackUrl || (gnews ? gnews(f.url) : '');
      const base = { primarySkipped: `cooldown(${m}m)`, primaryError: (s => s === 'network' ? 'network-3-loads' : `cooldown-after-http-${s || ''}`)((_load(CD_KEY)[f.url] || {}).status), ms: 0 };
      if (!fb || fb === f.url) { cdRes.set(f, { ...base, items: [], status: 0, usedFallback: false, reason: `cooldown(${m}m)` }); return; }
      let items = []; try { const r = await doFetch(fb); items = (r && r.items) || []; } catch { items = []; }
      cdRes.set(f, { ...base, items, status: items.length ? 200 : 0, usedFallback: true, via: 'Google News', reason: items.length ? '' : `cooldown(${m}m)` });
    }));
    const [r] = await Promise.all([rest.length ? loadFeeds(rest, { doFetch, batch, gnews, section, slowCapMs, hnFallback, onLate }) : new Map(), cdP]);
    return new Map([...r, ...cdRes]);
  }
  const out = new Map();
  const sec = fcSection(section);
  const slowFeeds = batch ? (feeds || []).filter(f => !f.mergeFallbackUrl && isSlowFeed(f)) : [];
  const t0 = Date.now();
  // R3: with onLate the slow lane is NOT capped and NOT awaited — the category paints from its fast
  // feeds and the slow ones merge in later (the "↑ N new" pill). Without onLate: B7 behaviour.
  const slowRaw = slowFeeds.length ? batch(slowFeeds.map(f => f.url)) : Promise.resolve(null);
  const slowP = onLate ? slowRaw : capped(slowRaw, slowCapMs);
  const simple = (feeds || []).filter(f => !f.mergeFallbackUrl && !slowFeeds.includes(f));
  const complex = (feeds || []).filter(f => f.mergeFallbackUrl);
  const per = f => fetchWithFallback(f.url, { fallbackUrl: f.fallbackUrl, mergeFallbackUrl: f.mergeFallbackUrl, gnews, doFetch });
  if (!batch) { await Promise.all((feeds || []).map(async f => out.set(f, await per(f)))); return out; }
  // R3: thin-MERGE feeds run IN PARALLEL with the batches (they used to start only after both passes,
  // so VentureBeat's queueMs was the whole batch time).
  if (sec) sec.singleGets += complex.length;
  const complexP = Promise.all(complex.map(async f => out.set(f, await per(f))));

  // PASS 1 — primaries, batched (chunks in parallel).
  const empties = []; // feeds whose primary returned nothing → candidates for a fallback
  const secondChance = []; // R43 (b): hosts that timed out ≥2× in 24 h
  const chunks1 = []; for (let i = 0; i < simple.length; i += 12) chunks1.push(simple.slice(i, i + 12));
  await Promise.all(chunks1.map(async chunk => {
    if (sec) sec.batchPosts++;
    const res = await batch(chunk.map(f => f.url));
    chunk.forEach(f => {
      const r = res && res.get(f.url);
      if (r && r.ms) learnSlowHost(f.url, r.ms);
      const gone = !!r && !(r.items || []).length && GONE.has(Number(r.status)); // R127
      if (r && r.items && r.items.length) { noteNetwork(f.url, false); out.set(f, { items: r.items, status: r.status || 200, usedFallback: false, reason: '', ms: (r && r.ms) || 0 }); }
      else {
        empties.push({ f, primaryStatus: (r && r.status) || 0, primaryErr: (r && r.error) || '', primaryMs: (r && r.ms) || 0 });
        startCooldown(f.url, r && r.status); // R43 (a)
        noteNetwork(f.url, (gone || (!!r && r.error === 'network')) && !!(f.fallbackUrl || (gnews && gnews(f.url))), Date.now(), gone ? Number(r.status) : 0); // R87: after the 30-minute rule, so the longer wait stands
        if (/timeout|abort/i.test(String((r && r.error) || '')) && noteTimeout(f.url) >= 2) secondChance.push(f); // R43 (b)
      }
    });
  }));

  // PASS 2 — AP2: batch the fallbacks for the empties (never re-fetch a primary).
  const withFb = [], withoutFb = [];
  for (const e of empties) {
    const fb = e.f.fallbackUrl || (gnews ? gnews(e.f.url) : '');
    if (fb && fb !== e.f.url) withFb.push({ ...e, fb }); else withoutFb.push(e);
  }
  withoutFb.forEach(e => out.set(e.f, { items: [], status: e.primaryStatus, usedFallback: false, reason: reasonCode(e.primaryStatus, e.primaryErr), ms: e.primaryMs }));
  const gstat = fcStats();
  const chunks2 = []; for (let i = 0; i < withFb.length; i += 12) chunks2.push(withFb.slice(i, i + 12));
  await Promise.all(chunks2.map(async chunk => {
    if (sec) { sec.batchPosts++; sec.fallbacks += chunk.length; }
    if (gstat) gstat.fallbacks += chunk.length; // global fallback-feed count (POSTs are counted in makeBatchFetch)
    const res = await batch(chunk.map(e => e.fb));
    chunk.forEach(e => {
      const r = res && res.get(e.fb);
      if (r && r.items && r.items.length) out.set(e.f, { items: r.items, status: 200, usedFallback: true, via: 'Google News', reason: '', primaryError: primaryErrorOf(e.primaryStatus, e.primaryErr), ms: (e.primaryMs || 0) + ((r && r.ms) || 0) });
      else out.set(e.f, { items: [], status: e.primaryStatus, usedFallback: true, reason: reasonCode(e.primaryStatus, e.primaryErr), primaryError: primaryErrorOf(e.primaryStatus, e.primaryErr), ms: (e.primaryMs || 0) + ((r && r.ms) || 0) });
    });
  }));
  await complexP;
  // R43 (b): one second-chance fetch per chronic-timeout host, AFTER first paint (never awaited here)
  if (secondChance.length && onLate) {
    Promise.all(secondChance.map(async f => { let r = null; try { r = await capped(doFetch(f.url), SECOND_CHANCE_MS); } catch { r = null; } return [f, r]; }))
      .then(pairs => { const m = new Map(); for (const [f, r] of pairs) if (r && r.items && r.items.length) m.set(f, { items: r.items, status: 200, usedFallback: false, reason: '', secondChance: true, ms: SECOND_CHANCE_MS }); if (m.size) onLate(m); })
      .catch(() => {});
  }

  const settleSlow = async (target) => {
    const res = await slowP;
    for (const f of slowFeeds) {
      const r = res && res.get(f.url);
      if (r && r.ms) learnSlowHost(f.url, r.ms);
      if (r && r.items && r.items.length) { target.set(f, { items: r.items, status: r.status || 200, usedFallback: false, reason: '', ms: (r && r.ms) || (Date.now() - t0) }); continue; }
      let items = [];
      if (hnFallback && /hnrss\.org/i.test(f.url)) { try { items = (await capped(hnFallback(), slowCapMs)) || []; } catch { items = []; } }
      target.set(f, items.length
        ? { items, status: 200, usedFallback: true, via: 'Hacker News API', reason: '', ms: Date.now() - t0 }
        : { items: [], status: (r && r.status) || 0, usedFallback: !!hnFallback, reason: res ? reasonCode((r && r.status) || 0, (r && r.error) || '') : 'slow-cap', ms: Date.now() - t0 });
    }
    return target;
  };
  if (slowFeeds.length && onLate) {
    for (const f of slowFeeds) out.set(f, { items: [], status: 0, pending: true, usedFallback: false, reason: 'pending-late', ms: 0 });
    settleSlow(new Map()).then(m => { try { onLate(m); } catch { /* caller */ } }, () => {});
  } else if (slowFeeds.length) await settleSlow(out);
  return out;
}

function dedupeByLink(items) {
  const seen = new Set(); const out = [];
  for (const i of items || []) { const k = i && i.link; if (k && seen.has(k)) continue; if (k) seen.add(k); out.push(i); }
  return out;
}

// `thin` only ever triggers a merge for a feed that carries an explicit mergeFallbackUrl (just DCF +
// VentureBeat), so a higher value is safe — it never adds a second fetch to any other feed.
export async function fetchWithFallback(url, { fallbackUrl, mergeFallbackUrl, gnews, thin = 10, doFetch } = {}) {
  const get = async u => { try { const r = await doFetch(u); return { items: (r && r.items) || [], status: (r && r.status) || 0 }; } catch { return { items: [], status: 0 }; } };
  const prim = await get(url);

  // THIN merge: a working-but-sparse primary + an explicit merge fallback → fetch both, merge+dedupe.
  if (prim.items.length > 0 && prim.items.length < thin && mergeFallbackUrl) {
    const ex = await get(mergeFallbackUrl);
    const merged = dedupeByLink([...prim.items, ...ex.items]);
    return { items: merged, status: 200, usedFallback: merged.length > prim.items.length, via: 'Google News', reason: '' };
  }
  if (prim.items.length > 0) return { items: prim.items, status: prim.status || 200, usedFallback: false, reason: '' };

  // Primary yielded nothing (non-200 / 0 items / timeout) → try ONE fallback: an explicit fallbackUrl,
  // else the feed's mergeFallbackUrl (a thin-merge feed whose primary is DOWN still gets its
  // publisher-name GNews search — fixes DCF 404 / VentureBeat 429 returning empty), else derived GNews.
  const fb = fallbackUrl || mergeFallbackUrl || (gnews ? gnews(url) : '');
  if (fb && fb !== url) {
    const fr = await get(fb);
    if (fr.items.length) return { items: fr.items, status: 200, usedFallback: true, via: 'Google News', reason: '' };
    return { items: [], status: prim.status || 0, usedFallback: true, reason: 'no items' }; // tried, empty → neutral
  }
  return { items: [], status: prim.status || 0, usedFallback: false, reason: `unavailable${prim.status ? ` (${prim.status})` : ''}` };
}
