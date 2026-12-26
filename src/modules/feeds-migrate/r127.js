// R127 — feeds saved on a device years ago keep their old addresses. By NAME, on the SAVED list only, once their second
// address (Google News for the same site, the one already in use) is known to work: it becomes the first. Lazy, idempotent.
// Two dead Reuters entries go when the app already reads Reuters through Google News. A feed the reader added is left alone.
import { gnewsFallback } from '../feed-fetch/index.js';
export const TO_SECOND = ['Click2Houston', 'Kiplinger', 'Investopedia', 'Entertainment Weekly', 'Vulture'];
export const TO_DEFAULT = ['ESPN', 'ESPN NFL', 'ESPN NBA', 'ESPN MLB', 'ESPN CFB', 'ESPN CBB', 'ESPN Golf', 'Bleacher Report'];
export const REPLACED = { 'Reuters Top News': 'Reuters (Google News)', 'Reuters Business': 'Reuters Business (Google News)' };
export function migrateFeedsR127(saved, defaults) {
  if (!saved || typeof saved !== 'object' || !defaults || typeof defaults !== 'object') return { feeds: saved, changed: false };
  const def = {}; for (const list of Object.values(defaults)) for (const f of list || []) if (f && f.name) def[f.name] = f;
  const next = JSON.parse(JSON.stringify(saved)), onNow = new Set(Object.values(next).flat().filter(f => f && f.on).map(f => f.name)); let changed = false;
  for (const cat of Object.keys(next)) {
    if (!Array.isArray(next[cat])) continue;
    const kept = next[cat].filter(f => !(f && !f.custom && REPLACED[f.name] && onNow.has(REPLACED[f.name])));
    if (kept.length !== next[cat].length) { for (const f of next[cat]) if (f && REPLACED[f.name] && !kept.includes(f)) { const by = Object.values(next).flat().find(g => g && g.name === REPLACED[f.name]); if (by) by.replaces = f.name; } next[cat] = kept; changed = true; }
    for (const f of kept) {
      if (!f || f.custom) continue;
      const url = TO_SECOND.includes(f.name) ? f.fallbackUrl || gnewsFallback(f.url) : TO_DEFAULT.includes(f.name) && def[f.name] ? def[f.name].url : '';
      if (url && url !== f.url) { f.url = url; changed = true; }
    }
  }
  return { feeds: next, changed };
}
