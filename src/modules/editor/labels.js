// R123 — what the AI editor said about a headline, as THIS opening of the app knows it. Small, because it loads with the
// app. The labels were saved on this device by an earlier call (./run.js); they are read once when the app opens and again
// on a refresh, so a new label never moves a row that is already on screen. No label → the word rules decide, as before.
export const EDITOR_ON = false; // the off switch: false = no call is made and no label is used. Off since R123: on 150 unseen headlines it let too much filler through (docs/batch-BI-report.md)
export { KEY, KEEP_MS, readSaved } from './saved.js'; // R143
import { readSaved } from './saved.js';
export const WIDE = 4, ANALYSIS_MIN = 3, NUDGE = 8;
export const keyOf = t => String(t || '').slice(0, 60).toLowerCase().replace(/\s+/g, '');
let map = null; const log = new Map(); // key → [label, rank, outlets when it was judged, search words, time]
export function adopt(labels) { if (!EDITOR_ON) return; map = new Map(Object.entries(labels || readSaved().labels)); if (!map.size) log.clear(); }
// R143: `EDITOR_ON ?` comes first everywhere, so a build with the switch off carries none of what follows
export const labelOf = a => { if (!EDITOR_ON) return null; if (!map) { try { adopt(); } catch { map = new Map(); } } return map.size && a && a.title ? map.get(keyOf(a.title)) || null : null; };
export const anyLabels = () => { if (!EDITOR_ON) return false; labelOf({ title: 'x' }); return map.size > 0; };
const note = (a, v, did) => { if (typeof window === 'undefined' || !window.__dbg) return; log.set(keyOf(a.title), { title: String(a.title).slice(0, 90), label: v[0], rank: v[1], did }); window.__dbg.editorChanged = log; };
const wide = (a, v, n) => Math.max(n || 0, v[2] || 1, a._clusterSize || 1, (a._impParts || {}).outlets || 1);
// `words` = what the word rules say (null = fine). → null, or why this headline may not lead, sit in a top list or be in a briefing.
export function judged(a, words, n) {
  if (!EDITOR_ON) return words;
  const v = labelOf(a); if (!v) return words;
  const w = wide(a, v, n), l = v[0];
  if (l === 'news' || (l === 'analysis' && w >= ANALYSIS_MIN)) { if (words) note(a, v, `allowed, the word rules say ${words}`); return null; }
  if (w >= WIDE) { note(a, v, `kept its place: ${w} outlets carry it`); return words; } // wide coverage beats the label
  if (!words) note(a, v, 'kept out of the top lists'); return words || `editor:${l}`;
}
export const saidNews = a => { if (!EDITOR_ON) return false; const v = labelOf(a); return !!v && v[0] === 'news'; };
export const wordsFor = title => { if (!EDITOR_ON) return ''; const v = labelOf({ title }); return v && v[3] ? v[3] : ''; }; // for a search on X
// `lead` and `minor` move a score by up to eight points, and never past a story with three more outlets.
// get(row) → { score, outlets }; set(row, score) is called only for a row that moves.
export function nudge(rows, get, set, item = r => r) {
  if (!EDITOR_ON) return rows;
  const xs = rows.map(r => { const v = labelOf(item(r)); return { r, v, d: v ? (v[1] === 'lead' ? NUDGE : v[1] === 'minor' ? -NUDGE : 0) : 0, ...get(r) }; });
  for (const x of xs) x.to = x.score + x.d;
  for (const x of xs) if (x.d > 0) for (const y of xs) if (y.outlets >= x.outlets + 3 && y.score >= x.score) x.to = Math.min(x.to, Math.max(x.score, y.score - 0.01));
  for (const x of xs) if (x.d < 0) for (const y of xs) if (y !== x && x.outlets >= y.outlets + 3 && y.score <= x.score) x.to = Math.max(x.to, Math.min(x.score, y.to + 0.01));
  for (const x of xs) if (x.to !== x.score) { note(item(x.r), x.v, `score ${Math.round(x.score)} → ${Math.round(x.to)}`); set(x.r, x.to); }
  return rows;
}
