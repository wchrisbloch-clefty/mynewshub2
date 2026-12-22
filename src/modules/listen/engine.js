// R47 — ONE Listen engine (lazy chunk). Consumes the toSpeech contract, owns the queue, speaks with
// the free device voice (speechSynthesis) and — for page digests, when approved — the neural voice
// (ONE mp3 per digest from /api/listen action:'tts'), falling back to the device voice silently.
import { queueReducer, initialQueue, SPEEDS, QUEUE_MAX } from './queue.js';
import { chunkText, buildDigest, storyLine, speakNumbers, cleanForSpeech } from './text.js';
import { getSpeakable, listSpeakables } from './registry.js';
import { expandPayload } from './modules.js'; // R62
import { PAGE_COVERAGE, MODULE_COVERAGE, NOT_APPLICABLE } from './coverage.js';

export const NEURAL = { approved: true, provider: 'xai', cap: 60000 }; // Round 5 §1b (CB, Dec 21)
const LS = { speed: 'mnh_listen_speed', voice: 'mnh_listen_voice' };
const lsGet = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch {} };

let S = initialQueue();
const subs = new Set();
const synth = typeof window !== 'undefined' ? window.speechSynthesis : null;
const R = {
  supported: !!synth, engine: 'device', voiceChosen: null, speed: Number(lsGet(LS.speed)) || 1,
  neural: { approved: NEURAL.approved, provider: NEURAL.provider, charsToday: null, cap: NEURAL.cap, cacheHits: 0, fallbacks: 0, lastWhy: null, disabled: false },
};
export const getState = () => S;
export const getReport = () => R;
export function subscribe(f) { subs.add(f); return () => subs.delete(f); }
function publish() {
  subs.forEach(f => { try { f(S); } catch {} });
  try { if (window.__dbg) window.__dbg.listenReport = buildListenReport(); } catch {}
}
export function buildListenReport() {
  const regs = listSpeakables();
  return {
    supported: R.supported, engine: R.engine, voiceChosen: R.voiceChosen, state: S.state, queueLen: S.queue.length,
    sentenceIndex: S.sentence, interruptions: S.interruptions, lastError: S.lastError, lastDigest: R.lastDigest || null,
    neural: { approved: R.neural.approved, provider: R.neural.provider, charsToday: R.neural.charsToday, cap: R.neural.cap, cacheHits: R.neural.cacheHits, fallbacks: R.neural.fallbacks, lastWhy: R.neural.lastWhy },
    coverage: {
      pagesWithListen: PAGE_COVERAGE.filter(c => regs.some(r => r.key === c.key)).map(c => c.what),
      modulesWithListen: MODULE_COVERAGE.filter(c => c.key.startsWith('item:') || regs.some(r => r.key === c.key)).map(c => c.what),
      notApplicable: NOT_APPLICABLE,
    },
  };
}

// ── voice ─────────────────────────────────────────────────────────────────────────────────────────
let voice = null;
function pickVoice() {
  if (!synth) return null;
  const vs = synth.getVoices() || [];
  const saved = lsGet(LS.voice);
  const en = vs.filter(v => /^en(-|_|$)/i.test(v.lang));
  voice = (saved && vs.find(v => v.name === saved))
    || en.find(v => v.localService && /enhanced|premium|natural|neural/i.test(v.name))
    || en.find(v => v.localService && /en-US/i.test(v.lang)) || en.find(v => v.localService) || en[0] || null;
  R.voiceChosen = voice ? voice.name : null;
  return voice;
}
if (synth) { pickVoice(); try { synth.addEventListener('voiceschanged', () => { pickVoice(); publish(); }); } catch {} }
export function setSpeed(x) { R.speed = SPEEDS.includes(x) ? x : 1; lsSet(LS.speed, String(R.speed)); if (S.state === 'playing') restart(); publish(); }
export function cycleSpeed() { setSpeed(SPEEDS[(SPEEDS.indexOf(R.speed) + 1) % SPEEDS.length]); }

// ── playback ──────────────────────────────────────────────────────────────────────────────────────
let tok = 0, activeIndex = -1, audio = null;
function stopAll() { tok++; activeIndex = -1; try { synth && synth.cancel(); } catch {} if (audio) { try { audio.pause(); } catch {} } }
function restart() { stopAll(); sync(); }
function speakDevice(track, from, my) {
  R.engine = 'device';
  if (!synth) { set({ type: 'error', error: 'no-speechSynthesis' }); return; }
  try { synth.cancel(); } catch {}
  const go = (k) => {
    if (my !== tok) return;
    if (k >= track.chunks.length) { activeIndex = -1; set({ type: 'trackEnd' }); return; }
    if (S.sentence !== k) set({ type: 'sentence', sentence: k });
    const u = new SpeechSynthesisUtterance(track.chunks[k]);
    u.rate = R.speed; u.lang = (voice && voice.lang) || 'en-US'; if (voice) { try { u.voice = voice; } catch { /* stale/foreign voice object: default voice */ } }
    u.onend = () => go(k + 1);
    u.onerror = (e) => { if (my !== tok) return; const er = e && e.error; if (er === 'interrupted' || er === 'canceled') return; activeIndex = -1; set({ type: 'error', error: er || 'synth-error' }); };
    synth.speak(u);
  };
  go(from);
}
async function sha256(t) { try { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); } catch { return null; } }
function neuralFallback(why) { R.neural.fallbacks++; R.neural.lastWhy = why; if (why === 'needs-key' || why === 'daily-cap') R.neural.disabled = true; }
async function neuralBlob(text) {
  const h = await sha256(text); const key = h && (location.origin + '/__listen-cache/' + h);
  let cache = null; try { cache = await caches.open('mnh-listen-v1'); } catch {}
  if (cache && key) { try { const m = await cache.match(key); if (m) { R.neural.cacheHits++; return await m.blob(); } } catch {} }
  const ac = new AbortController(); const t = setTimeout(() => ac.abort(), 8000);
  try {
    const r = await fetch('/api/listen', { method: 'POST', signal: ac.signal, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'tts', text }) });
    const ct = r.headers.get('content-type') || '';
    if (!r.ok || !/audio\//.test(ct)) { let j = {}; try { j = await r.json(); } catch {} neuralFallback(j.why || `http-${r.status}`); return null; }
    if (r.headers.get('x-tts-cache') === 'hit') R.neural.cacheHits++;
    const today = Number(r.headers.get('x-tts-chars-today')); if (today) R.neural.charsToday = today;
    const blob = await r.blob();
    if (cache && key) { try { await cache.put(key, new Response(blob.slice(0), { headers: { 'Content-Type': 'audio/mpeg' } })); } catch {} }
    return blob;
  } catch (e) { neuralFallback(e && e.name === 'AbortError' ? 'timeout-8s' : 'network'); return null; }
  finally { clearTimeout(t); }
}
async function playNeural(track, my) {
  const blob = await neuralBlob(track.digestText);
  if (my !== tok) return;
  if (!blob) { publish(); speakDevice(track, 0, my); return; }
  R.engine = 'neural';
  if (!audio) { audio = new Audio(); audio.preload = 'auto'; }
  audio.src = URL.createObjectURL(blob); audio.playbackRate = R.speed;
  audio.onended = () => { if (my !== tok) return; activeIndex = -1; set({ type: 'trackEnd' }); };
  audio.onerror = () => { if (my !== tok) return; neuralFallback('audio-error'); speakDevice(track, 0, my); };
  try { await audio.play(); } catch { neuralFallback('autoplay-blocked'); speakDevice(track, 0, my); }
  publish();
}
function sync() {
  const t = S.queue[S.index];
  if (S.state === 'playing' && t) {
    if (activeIndex === S.index) return;
    stopAll(); const my = tok; activeIndex = S.index; media(t);
    if (t.digestText && NEURAL.approved && !R.neural.disabled && S.sentence === 0) playNeural(t, my); else speakDevice(t, S.sentence, my);
  } else if (activeIndex !== -1) stopAll();
}
function set(a) { S = queueReducer(S, a); sync(); publish(); }
function media(t) {
  try {
    if (!('mediaSession' in navigator)) return;
    navigator.mediaSession.metadata = new MediaMetadata({ title: t.title || 'Listen', artist: 'MyNewsHub', album: t.page || '' }); // no artwork: no pictures
    const h = { play: () => set({ type: 'play' }), pause: () => set({ type: 'pause' }), nexttrack: () => set({ type: 'next' }), previoustrack: () => set({ type: 'prev' }), stop: () => close() };
    for (const k of Object.keys(h)) { try { navigator.mediaSession.setActionHandler(k, h[k]); } catch {} }
  } catch {}
}
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (document.hidden && S.state === 'playing' && R.engine === 'device') { /* iOS suspends speechSynthesis in the background */ stopAll(); S = queueReducer(S, { type: 'interrupt' }); publish(); } });

// ── tracks ────────────────────────────────────────────────────────────────────────────────────────
export function trackFromDigest(key) {
  const e = getSpeakable(key); if (!e) return null;
  let payload = null; try { payload = expandPayload(e.fn()); } catch { payload = null; }
  const d = buildDigest(payload || { items: [] }, { label: e.label, max: (payload && payload.max) || 5, nfa: !!(payload && payload.nfa) });
  R.lastDigest = { page: e.label, key, items: d.items.length, chars: d.text.length };
  return { id: key + ':' + Date.now(), title: `${e.label} — top ${d.items.length}`, kind: 'digest', page: e.label, itemCount: d.items.length, chunks: chunkText(d.text), digestText: d.text };
}
export function trackFromItem(it) {
  const text = it.kind === 'story' ? storyLine(it) : speakNumbers(cleanForSpeech(`${it.title ? it.title + '. ' : ''}${it.text || ''}`));
  return { id: it.id || ('item:' + Date.now()), title: it.title || 'Story', kind: it.kind || 'item', page: it.page || '', chunks: chunkText(speakNumbers(text)) };
}
export function dispatch(cmd) {
  if (!cmd) return;
  if (cmd.type === 'target') { const t = trackFromDigest(cmd.key); if (t) set({ type: 'load', tracks: [t] }); return t; }
  if (cmd.type === 'items') { const ts = (cmd.items || []).map(trackFromItem); if (ts.length) set({ type: 'load', tracks: ts }); return ts; } // R49 "Play all"
  if (cmd.type === 'item') { const t = trackFromItem(cmd.item); set({ type: cmd.mode === 'next' ? 'playNext' : cmd.mode === 'add' ? 'add' : 'load', track: t, tracks: [t] }); return t; }
}
export const play = () => set({ type: 'play' });
export const pause = () => set({ type: 'pause' });
export const next = () => { activeIndex = -1; set({ type: "next" }); };
export const prev = () => { activeIndex = -1; set({ type: "prev" }); };
export const jump = (i) => { S = { ...S, index: Math.max(0, Math.min(S.queue.length - 1, i)), sentence: 0, state: 'playing' }; activeIndex = -1; sync(); publish(); };
export function close() { stopAll(); set({ type: 'close' }); }
export { QUEUE_MAX };
