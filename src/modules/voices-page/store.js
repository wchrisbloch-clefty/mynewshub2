// R48 — Voices data for this load (lazy chunk; App starts it once the feeds are in and the page is idle).
// ONE request for all confirmed YouTube voices, then everything is derived from what is already loaded.
// Nothing here reads X, LinkedIn or Instagram.
import { isConfirmed, ytKey, buildPosts, newsFor, qualifyTrending } from './model.js';
import { blindPlatforms, topicGaps, suggestVoices, quietVoices } from './radar.js';
import { samePerson, splitNeeds } from './people.js';
import { isAlt } from '../ranking/rank.js';

let state = { status: 'idle', voices: [], answers: {}, posts: [], trends: [], error: null, meta: { concurrency: 0, retries: 0 } };
const subs = new Set(); let today = '', asked = new Set(), timer = null, arts = [], opts = {};
export const get = () => state;
export const subscribe = (f) => { subs.add(f); return () => subs.delete(f); };
const set = (p) => { state = { ...state, ...p }; subs.forEach(f => f()); report(); };
const DISMISS = 'voices_dismissed', KEPT = 'voices_quiet_kept';
const rd = (k, d) => { try { return JSON.parse(localStorage.getItem('v26_' + k)) || d; } catch { return d; } };
const wr = (k, v) => { try { localStorage.setItem('v26_' + k, JSON.stringify(v)); } catch { /* private mode */ } };
export function dismiss(name) { wr(DISMISS, [...new Set([...rd(DISMISS, []), name])]); set({}); }
export function keepQuiet(id) { wr(KEPT, { ...rd(KEPT, {}), [id]: Date.now() }); set({}); }

function derive() {
  const posts = buildPosts(state.voices, state.answers, { isAlt }).map(p => ({ ...p, news: newsFor(p, arts) }));
  set({ posts, trends: qualifyTrending(posts) });
  // the phone Today strip: ≤2 fresh posts from different voices, news-linked first; live data only
  const who = new Set(); const two = posts.filter(p => !p.stale && Date.now() - new Date(p.pubDate) < 864e5).sort((a, b) => (b.news ? b.news.outlets : 0) - (a.news ? a.news.outlets : 0)).filter(p => !who.has(p.voiceId) && who.add(p.voiceId)).slice(0, 2)
    .map(p => ({ link: p.link, voice: p.voice, title: p.title, cat: p.cat, why: `${p.alt ? 'Alt view · ' : ''}${p.news ? `On the news: ${p.news.outlets} ${p.news.outlets === 1 ? 'outlet' : 'outlets'}` : 'New on YouTube'}` }));
  const k = two.map(p => p.link).join(); if (k !== today) { today = k; window.dispatchEvent(new CustomEvent('mnh:voices', { detail: two })); }
}
const known = r => ({ ...r, suggested: r.suggested.filter(x => !state.voices.some(v => isConfirmed(v) && samePerson(v.name, x.name))) }); // R78: "Chris" is not new when "Christopher" is followed
export function radar(arts0 = arts) { // R69: the page passes the stories it is showing, so the cards and the report read one snapshot
  const kept = rd(KEPT, {}), dismissed = rd(DISMISS, []);
  return { blind: blindPlatforms(state.voices, state.answers), gaps: topicGaps(state.posts, arts0, { isTracked: opts.isTracked }), ...known(suggestVoices(arts0, { voices: state.voices, dismissed })), quiet: quietVoices(state.voices, state.answers, { kept }) };
}
// ── R77: the last good copy of each voice, on this device (newest 15 posts) ──
const YT = 'voice_yt_', KEEP = 15;
const lastGood = k => { const c = rd(YT + k, null); return c && Array.isArray(c.posts) && c.posts.length ? c : null; };
function settle(k, a, now = Date.now()) {
  if (a && a.ok && !a.stale && a.posts.length) { wr(YT + k, { at: now, posts: a.posts.slice(0, KEEP).map(p => ({ ...p, desc: (p.desc || '').slice(0, 200) })) }); return a; }
  const c = lastGood(k); if (!c || (a && a.stale && (a.at || 0) >= c.at)) return a;
  if (a && a.ok && !a.stale) return a; // read fine, the channel has no posts
  return { ok: true, stale: true, at: c.at, posts: c.posts, reason: (a && a.reason) || state.error || 'unreachable', code: (a && a.code) || 'unreachable' };
}
const ytVoices = () => state.voices.filter(v => isConfirmed(v) && v.handles.youtube);
const ytKeys = () => [...new Set(ytVoices().map(v => ytKey(v.handles.youtube)))].sort().slice(0, 25);
async function load(keys, again) {
  set({ status: 'loading' }); let got = {}, meta = null, error = null;
  try {
    const r = await fetch(`/api/signals?kind=voice-youtube&h=${encodeURIComponent(keys.join(','))}${again ? '&retry=1' : ''}`, { signal: AbortSignal.timeout(24000) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const j = await r.json(); got = j.voices || {}; meta = j.meta;
  } catch (e) { error = e && e.name === 'TimeoutError' ? 'timeout' : String((e && e.message) || 'unreachable'); }
  state.error = error; const answers = { ...state.answers };
  for (const k of keys) { const a = settle(k, got[k]); if (a && (a.ok || !answers[k] || !answers[k].ok)) answers[k] = a; }
  const m = state.meta; set({ status: error ? 'error' : 'ready', answers, error, meta: { concurrency: Math.max(m.concurrency, (meta && meta.concurrency) || 0), retries: m.retries + ((meta && meta.retries) || 0) } });
  derive();
}
export function sync(next) {
  arts = next.arts || []; opts = next; const changed = next.voices !== state.voices; if (changed) state = { ...state, voices: next.voices || [] };
  const keys = ytKeys(), fresh = keys.filter(k => !asked.has(k));
  if (fresh.length && state.status !== 'loading') { fresh.forEach(k => asked.add(k)); load(fresh); return; } // a changed handle reads only itself
  if (!keys.length && state.status === 'idle') state.status = 'ready';
  clearTimeout(timer); if (changed) derive(); else timer = setTimeout(derive, 250); // a dropped voice leaves at once
}
// Every YouTube voice and how it went: 'read' | 'cached' (last good copy shown) | 'attention'
export function ytState() {
  return ytVoices().map(v => { const a = state.answers[ytKey(v.handles.youtube)]; return { v, a, state: a ? (a.ok ? (a.stale ? 'cached' : 'read') : 'attention') : state.status === 'error' || state.status === 'ready' ? 'attention' : 'waiting' }; });
}
// R114: channels YouTube says do not exist, also when an old copy of their posts is still shown
export const missing = () => ytState().filter(x => x.a && x.a.code === 'not-found').map(x => x.v);
// A failed load is NOT retried by itself (no request loop). The Retry button asks again for the failed
// voices only; a channel that does not exist is not asked again until its handle is fixed.
const retryable = () => [...new Set(ytState().filter(x => (x.state === 'cached' || x.state === 'attention') && !(x.a && x.a.code === 'not-found')).map(x => ytKey(x.v.handles.youtube)))];
export const canRetry = () => retryable().length > 0;
export const retry = () => { const k = retryable(); if (k.length && state.status !== 'loading') load(k, true); };

let shown = null;
export function rendered(n, r, needs, orgs) { shown = { n, r, needs, orgs }; report(); }
function report() {
  if (typeof window === 'undefined' || !window.__dbg) return;
  const ok = state.voices.filter(isConfirmed); const by = p => ok.filter(v => v.handles[p]).length;
  const r = shown && shown.r, yt = ytState(), split = splitNeeds(state.voices.filter(v => !isConfirmed(v)), ok), nm = l => l.map(v => v.name);
  window.__dbg.voicesReport = { voicesTotal: state.voices.length, confirmed: ok.length, byPlatform: { x: by('x'), youtube: by('youtube'), linkedin: by('linkedin'), instagram: by('instagram') }, needsHandle: (shown && shown.needs) || nm(split.people), notVoices: (shown && shown.orgs) || [], needsHandleSplit: { people: (shown && shown.needs) || nm(split.people), organizations: (shown && shown.orgs) || nm(split.orgs) }, quiet: quietVoices(state.voices, state.answers).map(q => ({ voice: q.name, ageD: q.days, ...(q.cached ? { cached: true } : {}) })), // R85
    status: state.status, fetched: yt.filter(x => x.state === 'read').length,
    youtube: { requested: yt.length, fetched: yt.filter(x => x.state === 'read').length, cached: yt.filter(x => x.state === 'cached').length, failed: yt.filter(x => x.state === 'attention').length, ...state.meta },
    failed: yt.filter(x => x.state === 'cached' || x.state === 'attention').map(({ v, a, state: st }) => ({ voice: v.name, platform: 'youtube', reason: st === 'cached' ? 'cached' : (a && a.code) || 'unreachable', cause: (a && a.code) || 'unreachable', detail: (a && a.reason) || state.error, ...(a && a.at ? { ageH: Math.round((Date.now() - a.at) / 36e5) } : {}) })),
    postsLoaded: state.posts.length, postsRendered: shown ? shown.n : 0, qualifiedToTrending: state.trends.map(t => ({ term: t.term, voices: t.voices, why: t.rule })), xApiReads: 0,
    radar: r ? { blind: r.blind, gaps: r.gaps.map(g => ({ topic: g.topic, voices: g.voices, age: Math.round((Date.now() - new Date(g.pubDate)) / 3600e3) + 'h' })), suggested: r.suggested.map(({ name, outlets, stories, category, roleCue }) => ({ name, outlets, stories, category, roleCue })), excludedOfficeHolders: r.excludedOfficeHolders, quiet: r.quiet.map(q => q.name) } : 'open the Voices tab to compute' };
}
