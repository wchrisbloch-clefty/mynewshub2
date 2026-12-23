// R68 — run long pure work in SHORT slices. A worker function is a generator that `yield`s at safe points;
// `drain` runs it in one go (tests, first paint), `runSliced` runs it a few milliseconds at a time and lets
// the browser handle taps and paints in between. Slices pause while the reader is interacting.
export const SLICE_MS = 5;
export function drain(gen) { let r = gen.next(); while (!r.done) r = gen.next(); return r.value; }
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
// yield to the browser: scheduler.yield/postTask where present, else a MessageChannel turn (setTimeout is
// clamped to ≥4 ms once nested), else setTimeout.
// R76: ONE queue for every job. Before, each job queued its own next slice, so with six jobs six slices ran back to
// back and a tap waited behind all of them. Now a finished slice first sends an empty message, and only when that comes
// round is the next slice queued: a touch that arrived meanwhile is always ahead of it.
let ch = null, turn = 0; const front = [], back = []; // turn: 0 idle · 1 next message runs a slice · 2 next message only lets others in
// `first`: what the open page is waiting for goes ahead of everything else in the queue.
export function yieldToBrowser(first = true) {
  const s = typeof scheduler !== 'undefined' ? scheduler : null; // eslint-disable-line no-undef
  if (s && s.postTask) return s.postTask(() => {}, { priority: first ? 'user-visible' : 'background' });
  if (typeof MessageChannel === 'undefined' || typeof window === 'undefined') return new Promise(r => setTimeout(r, 0));
  if (!ch) { ch = new MessageChannel(); ch.port1.onmessage = () => {
    if (turn === 2) { turn = front.length || back.length ? 1 : 0; if (turn) ch.port2.postMessage(0); return; }
    const f = front.length ? front.shift() : back.shift(); turn = 2; ch.port2.postMessage(0); if (f) f(); }; }
  return new Promise(r => { (first ? front : back).push(r); if (!turn) { turn = 1; ch.port2.postMessage(0); } });
}
let lastTap = 0;
// R76: a tap is answered BEFORE anything else runs. Several jobs work side by side, a slice each, and together they
// could hold back the picture that answers the tap; so from the touch until the browser has drawn, no slice starts.
let unanswered = 0;
const answered = () => { const mine = unanswered = Date.now(); const off = () => { if (unanswered === mine) unanswered = 0; };
  if (typeof requestAnimationFrame !== 'undefined') requestAnimationFrame(() => requestAnimationFrame(off)); setTimeout(off, 200); }; // 200 ms: a hidden tab draws nothing
export const tapPending = () => !!unanswered;
export const afterTap = async () => { while (unanswered) await new Promise(r => setTimeout(r, 8)); };
if (typeof window !== 'undefined' && window.addEventListener) for (const e of ['pointerdown', 'touchstart', 'keydown', 'wheel', 'touchmove']) window.addEventListener(e, () => { lastTap = Date.now(); if (e === 'pointerdown' || e === 'keydown') answered(); }, { capture: true, passive: true });
export const busy = () => lastTap + 250 > Date.now();
// Background commits: every category that lands within one window is committed TOGETHER, not while the reader is
// tapping, and never closer than GATE_MS apart — nine separate commits re-rendered the page nine times.
// R76: at startup they also wait for each other (`hold`, ≤1.8 s), so the page on screen is rebuilt once, not once
// per category — unless the reader has just opened one of the waiting pages (`hurry`).
export const GATE_MS = 400, HOLD_MS = 1800; let gate = null, gateAt = 0, hurries = [];
export function commitGate({ hold = () => false, hurry = () => false } = {}) {
  hurries.push(hurry); const go = () => hurries.some(f => f());
  if (!gate) gate = (async () => {
    const t0 = Date.now(), nap = ms => new Promise(r => setTimeout(r, ms));
    while (!go() && Date.now() - t0 < Math.max(120, gateAt + GATE_MS - t0)) await nap(60);
    while (!go() && hold() && Date.now() - t0 < HOLD_MS) await nap(60);
    while (!go() && busy() && Date.now() - t0 < 4000) await nap(60);
    gateAt = Date.now(); gate = null; hurries = [];
  })();
  return gate;
}
// startupSlices: what each background slice group cost (debug report)
export function noteSlice(cat, ms) {
  if (typeof window === 'undefined' || !window.__dbg) return;
  const W = window.__dbg; const l = (W.startupSlices = W.startupSlices || []); const v = Math.round(ms);
  if (v > (W.maxSliceMs || 0)) W.maxSliceMs = v;
  const e = l.find(x => x.cat === cat); if (e) { e.ms += v; e.slices++; if (v > e.maxMs) e.maxMs = v; } else l.push({ cat, ms: v, slices: 1, maxMs: v });
}
// R76 — startupPhases: which PART of the work the time went to. A generator says `phase('pair-comparison')`; its
// time (summed over slices) and its longest unbroken stretch land in __dbg.startupPhases, so a live report names a
// culprit instead of a total. `timed` does the same for work done while a page renders.
let cur = null, from = 0;
function flush() {
  if (cur && typeof window !== 'undefined' && window.__dbg) {
    const l = (window.__dbg.startupPhases = window.__dbg.startupPhases || []), ms = now() - from; let e = l.find(x => x.name === cur);
    if (!e) l.push(e = { name: cur, ms: 0, n: 0, maxMs: 0 });
    e.ms = Math.round((e.ms + ms) * 10) / 10; e.n++; if (ms > e.maxMs) e.maxMs = Math.round(ms * 10) / 10;
  }
  from = now();
}
let owner = '';
export function phase(name) { if (!owner) return; flush(); cur = `${owner}/${name}`; }
export function timed(name, fn) {
  if (typeof window === 'undefined' || !window.__dbg) return fn();
  const c = cur, o = owner; if (c) flush(); cur = `render/${name}`; owner = ''; from = now();
  try { return fn(); } finally { flush(); cur = c; owner = o; }
}
export async function runSliced(gen, { label = 'work', budget = SLICE_MS, cancelled = () => false } = {}) {
  let paused = 0, at = `${label}/start`; const first = /^(top-stories|page-list|breaking)/.test(label);
  await yieldToBrowser(first); await afterTap(); if (cancelled()) return undefined; // R76: never start inside React's own commit task
  for (;;) {
    const t0 = now(); let r; owner = label; cur = at; from = t0;
    try { do { r = gen.next(); if (cur) flush(); } while (!r.done && now() - t0 < budget); } finally { at = cur; cur = null; owner = ''; }
    noteSlice(label, now() - t0);
    if (r.done) return r.value;
    await yieldToBrowser(first);
    while (busy() && paused < (first ? 300 : 2000)) { paused += 60; await new Promise(res => setTimeout(res, 60)); } // never starved by a long scroll
    await afterTap(); if (cancelled()) return undefined;
  }
}

// Frame-gap sampler (debug only): the longest gap between two animation frames in the first 8 s. Safari has no
// Long Task API, so `longTasks` is Chromium-only — this is the number to read on an iPad / iPhone.
export function sampleFrameGaps(ms = 8000) {
  if (typeof requestAnimationFrame === 'undefined' || typeof document === 'undefined') return;
  let last = 0, start = 0;
  const f = t => {
    if (!start) start = t; const W = window.__dbg || (window.__dbg = {});
    if (last && !document.hidden) { const g = Math.round(t - last); if (g > (W.maxFrameGapMs || 0)) { W.maxFrameGapMs = g; W.maxFrameGapAtMs = Math.round(last); } }
    last = document.hidden ? 0 : t; if (t - start < ms) requestAnimationFrame(f); else W.frameSampleDone = true;
  };
  requestAnimationFrame(f);
}
