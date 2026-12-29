// R143 — the labels saved on this device, moved out of labels.js as it was: loads with the editor and the debug report.
export const KEY = 'v26_editor', KEEP_MS = 48 * 36e5;
export const readSaved = (now = Date.now()) => { let s = null; try { s = JSON.parse(localStorage.getItem(KEY)); } catch { /* private mode */ } const o = {}; for (const [k, v] of Object.entries((s && s.labels) || {})) if (Array.isArray(v) && now - v[4] < KEEP_MS) o[k] = v; return { ...s, labels: o }; };
