// lib/tap-budget.js — R106: how many AI taps a day (same pattern as lib/tts-budget.js). HONEST LIMIT: the count lives in
// one warm server instance, so it is best effort; the device keeps its own count too, and the provider account is the hard stop.
export const CAPS = { video: 20, x: 40, editor: 60 }; // R123: the AI editor, Groq and Gemini only
const day = now => now.toISOString().slice(0, 10);
let s = { day: '' };
export function tapState(now = new Date()) { if (s.day !== day(now)) s = { day: day(now), video: 0, x: 0, editor: 0 }; return { ...s }; }
export function tapTake(kind, now = new Date()) { tapState(now); if (s[kind] >= CAPS[kind]) return { ok: false, used: s[kind], cap: CAPS[kind] }; s[kind]++; return { ok: true, used: s[kind], cap: CAPS[kind] }; }
export function __resetTaps() { s = { day: '' }; }
