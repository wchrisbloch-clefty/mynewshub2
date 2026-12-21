// lib/tts-budget.js — R47 neural-voice daily character cap (pure, node-testable).
// Same mechanism as lib/ai-budget.js: module-level state inside the serverless function. HONEST
// LIMIT: that state does NOT survive a cold start (each fresh instance starts at 0), so the cap is
// BEST-EFFORT per warm instance — not a hard spend limit. The hard limit is the provider account.
// Identical text costs 0 (sha256 cache, checked before the budget).
const _day = () => new Date().toISOString().slice(0, 10);
let _state = { day: _day(), chars: 0 };
export function ttsBudgetState(now = new Date()) { const d = now.toISOString().slice(0, 10); if (_state.day !== d) _state = { day: d, chars: 0 }; return { ..._state }; }
export function ttsBudgetTake(n, cap, now = new Date()) {
  const s = ttsBudgetState(now);
  if (s.chars + n > cap) return { ok: false, charsToday: s.chars, cap };
  _state.chars += n; return { ok: true, charsToday: _state.chars, cap };
}
export function __resetTtsBudget() { _state = { day: _day(), chars: 0 }; }
