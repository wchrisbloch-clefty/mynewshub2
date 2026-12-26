// R129 — for each followed topic: the words it matches on, how many loaded stories it finds, its nearest miss, and the
// last day it found one (kept on this device). Lazy: loaded by the For Me module and by Edit my hub.
import { wordsFor, matcher } from './words.js';
const KEY = 'v26_topicHits', QUIET = 14 * 864e5;
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const text = a => `${a.title || ''} ${a.desc || ''}`;
export function topicReport(topics, items) {
  return topics.map(label => { const m = matcher(label), hits = items.filter(a => m(text(a))); let near = null, best = 0;
    if (!hits.length) { const ws = wordsFor(label).join(' ').toLowerCase().split(/[^a-z0-9]+/).filter(w => w.length > 1); for (const a of items) { const t = text(a).toLowerCase(), n = ws.reduce((s, w) => s + (t.includes(w) ? w.length : 0), 0); if (n > best) { best = n; near = a.title; } } }
    return { topic: label, words: wordsFor(label), found: hits.length, example: hits[0] ? hits[0].title : undefined, nearestMiss: near || undefined }; });
}
export function noteHits(topics, items, now = Date.now()) {
  if (items.length < 100) return null; const was = read(), next = {}, rep = topicReport(topics, items);
  for (const r of rep) next[r.topic] = r.found || !was[r.topic] ? now : was[r.topic];
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* full or private */ }
  if (typeof window !== 'undefined' && window.__dbg) window.__dbg.topics = rep; return rep;
}
export const quietTopic = (label, now = Date.now()) => { const t = read()[label]; return !!t && now - t >= QUIET; };
