// R106 — reading X costs money, so this device counts its own taps (40 a day, exact here; the server's count is best effort),
// and remembers for a day when the server says the AI model in use cannot read X, so the button hides and the report says why.
const KEY = 'v26_xState', CAP = 40, day = () => new Date().toISOString().slice(0, 10);
const get = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }, put = s => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode */ } };
export const xHidden = () => { const s = get(); return !!s.off && Date.now() - s.off < 864e5; };
export function xTap() { const s = get(), n = s.day === day() ? s.n : 0; if (n >= CAP) return false; put({ ...s, day: day(), n: n + 1 }); return true; }
export function xResult(d) { if (d && d.unsupported) put({ ...get(), off: Date.now(), why: d.error || 'The AI model in use cannot read X' }); }
export const X_CAP_MSG = 'Today’s limit for reading X is used up. It resets tomorrow.';
