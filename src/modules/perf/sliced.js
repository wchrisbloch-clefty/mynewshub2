// R68 — run long pure work in SHORT slices. A worker function is a generator that `yield`s at safe points;
// `drain` runs it in one go (tests, first paint), `runSliced` runs it a few milliseconds at a time and lets
// the browser handle taps and paints in between. Slices pause while the reader is interacting.
export const SLICE_MS = 10;
export function drain(gen) { let r = gen.next(); while (!r.done) r = gen.next(); return r.value; }
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
// yield to the browser: scheduler.yield/postTask where present, else a MessageChannel turn (setTimeout is
// clamped to ≥4 ms once nested), else setTimeout.
let ch = null; const waiting = [];
export function yieldToBrowser() {
  const s = typeof scheduler !== 'undefined' ? scheduler : null; // eslint-disable-line no-undef
  if (s && s.postTask) return s.postTask(() => {}, { priority: 'background' });
  if (typeof MessageChannel === 'undefined' || typeof window === 'undefined') return new Promise(r => setTimeout(r, 0));
  if (!ch) { ch = new MessageChannel(); ch.port1.onmessage = () => { const f = waiting.shift(); if (f) f(); }; }
  return new Promise(r => { waiting.push(r); ch.port2.postMessage(0); });
}
let lastTap = 0;
if (typeof window !== 'undefined' && window.addEventListener) for (const e of ['pointerdown', 'touchstart', 'keydown', 'wheel', 'touchmove']) window.addEventListener(e, () => { lastTap = Date.now(); }, { capture: true, passive: true });
export const busy = () => lastTap + 250 > Date.now();
// Background commits: every category that lands within one window is committed TOGETHER, not while the reader is
// tapping, and never closer than GATE_MS apart — nine separate commits re-rendered the page nine times.
export const GATE_MS = 400; let gate = null, gateAt = 0;
export function commitGate() {
  if (!gate) gate = (async () => {
    const t0 = Date.now(); await new Promise(r => setTimeout(r, Math.max(120, gateAt + GATE_MS - Date.now())));
    while (busy() && Date.now() - t0 < 4000) await new Promise(r => setTimeout(r, 60));
    gateAt = Date.now(); gate = null;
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
export async function runSliced(gen, { label = 'work', budget = SLICE_MS, cancelled = () => false } = {}) {
  let paused = 0;
  for (;;) {
    const t0 = now(); let r;
    do { r = gen.next(); } while (!r.done && now() - t0 < budget);
    noteSlice(label, now() - t0);
    if (r.done) return r.value;
    await yieldToBrowser();
    while (busy() && paused < 2000) { paused += 60; await new Promise(res => setTimeout(res, 60)); } // never starved by a long scroll
    if (cancelled()) return undefined;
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
