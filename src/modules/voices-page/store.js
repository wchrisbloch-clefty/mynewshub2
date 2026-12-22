// R48 — Voices data for this load (lazy chunk; App starts it once the feeds are in and the page is idle).
// ONE request for all confirmed YouTube voices, then everything is derived from what is already loaded.
// Nothing here reads X, LinkedIn or Instagram.
import { isConfirmed, ytKey, buildPosts, newsFor, qualifyTrending } from './model.js';
import { blindPlatforms, topicGaps, suggestVoices, quietVoices } from './radar.js';
import { isAlt } from '../ranking/rank.js';

let state = { status: 'idle', voices: [], answers: {}, posts: [], trends: [], error: null };
const subs = new Set(); let today = '', asked = '', timer = null, arts = [], opts = {};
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
export function radar(arts0 = arts) { // R69: the page passes the stories it is showing, so the cards and the report read one snapshot
  const kept = rd(KEPT, {}), dismissed = rd(DISMISS, []);
  return { blind: blindPlatforms(state.voices, state.answers), gaps: topicGaps(state.posts, arts0, { isTracked: opts.isTracked }), ...suggestVoices(arts0, { voices: state.voices, dismissed }), quiet: quietVoices(state.voices, state.answers, { kept }) };
}
async function load(keys) {
  set({ status: 'loading' });
  try {
    const r = await fetch(`/api/signals?kind=voice-youtube&h=${encodeURIComponent(keys)}`, { signal: AbortSignal.timeout(20000) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    set({ status: 'ready', answers: (await r.json()).voices || {}, error: null });
  } catch (e) { set({ status: 'error', error: e && e.name === 'TimeoutError' ? 'timeout' : String((e && e.message) || 'unreachable') }); }
  derive();
}
export function sync(next) {
  arts = next.arts || []; opts = next; const changed = next.voices !== state.voices; if (changed) state = { ...state, voices: next.voices || [] };
  const keys = [...new Set(state.voices.filter(v => isConfirmed(v) && v.handles.youtube).map(v => ytKey(v.handles.youtube)))].sort().slice(0, 25).join(',');
  if (keys && keys !== asked && state.status !== 'loading') { asked = keys; load(keys); return; }
  if (!keys && state.status === 'idle') state.status = 'ready';
  clearTimeout(timer); if (changed) derive(); else timer = setTimeout(derive, 250); // a dropped voice leaves at once
}
// A failed load is NOT retried by itself (no request loop); the page has a Retry button.
export const retry = () => { asked = ''; sync({ ...opts, arts, voices: state.voices }); };

let shown = null;
export function rendered(n, r, needs) { shown = { n, r, needs }; report(); }
function report() {
  if (typeof window === 'undefined' || !window.__dbg) return;
  const ok = state.voices.filter(isConfirmed); const by = p => ok.filter(v => v.handles[p]).length;
  const r = shown && shown.r;
  window.__dbg.voicesReport = { voicesTotal: state.voices.length, confirmed: ok.length, byPlatform: { x: by('x'), youtube: by('youtube'), linkedin: by('linkedin'), instagram: by('instagram') }, needsHandle: (shown && shown.needs) || state.voices.filter(v => !isConfirmed(v)).map(v => v.name), status: state.status, fetched: Object.values(state.answers).filter(a => a.ok).length,
    failed: ok.filter(v => v.handles.youtube).map(v => [v, state.answers[ytKey(v.handles.youtube)]]).filter(([, a]) => (a ? !a.ok || a.stale : state.status === 'error')).map(([v, a]) => ({ voice: v.name, platform: 'youtube', reason: a ? (a.stale ? `stale copy (${a.reason})` : a.reason) : state.error })),
    postsLoaded: state.posts.length, postsRendered: shown ? shown.n : 0, qualifiedToTrending: state.trends.map(t => ({ term: t.term, voices: t.voices, why: t.rule })), xApiReads: 0,
    radar: r ? { blind: r.blind, gaps: r.gaps.map(g => ({ topic: g.topic, voices: g.voices, age: Math.round((Date.now() - new Date(g.pubDate)) / 3600e3) + 'h' })), suggested: r.suggested.map(({ name, outlets, stories, category, roleCue }) => ({ name, outlets, stories, category, roleCue })), excludedOfficeHolders: r.excludedOfficeHolders, quiet: r.quiet.map(q => q.name) } : 'open the Voices tab to compute' };
}
