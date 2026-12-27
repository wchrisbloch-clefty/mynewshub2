// R133 — Techmeme writes its own line about an outlet's article. When that outlet's own entry for the SAME article is on the
// page too, only the outlet's own entry stays. Same article = same outlet, and the same address or an address made of that
// headline's words (a Google News link hides the address, the words in Techmeme's do not). Pure.
import { outletFamily } from '../ranking/family.js';
const pathOf = u => { try { const x = new URL(u); return x.hostname.replace(/^www\./, '') + x.pathname.replace(/\/$/, ''); } catch { return ''; } };
const STOP = /^(?:the|and|for|are|was|has|its|that|this|with|from|says?|how|why|what|who|new|html?)$/;
const wordsOf = s => new Set((String(s || '').toLowerCase().replace(/['’]s\b|[-_]s(?=[-_])/g, '').replace(/['’]/g, '').match(/[a-z]{3,}|\d{2,}/g) || []).filter(w => !STOP.test(w)));
const stem = w => w.replace(/s$/, '');
export function sameArticle(tm, own) { // tm: Techmeme's entry, with the article's address
  const p = pathOf(tm.link); if (p && p === pathOf(own.link)) return true;
  const slug = [...wordsOf(p.split('/').pop().replace(/-[0-9a-f]{8}$/, ''))].map(stem), t = new Set([...wordsOf(own.title)].map(stem));
  return slug.length >= 4 && t.size >= 4 && slug.filter(w => t.has(w)).length >= Math.max(4, slug.length * 0.75);
}
export function foldTechmeme(items) {
  const tms = items.filter(a => a._feedName === 'Techmeme' && a.source !== 'Techmeme'); if (!tms.length) return items;
  const by = new Map(), gone = new Set();
  for (const a of items) if (a._feedName !== 'Techmeme') { const f = outletFamily(a.source, a.title); if (f) by.set(f, [...(by.get(f) || []), a]); }
  for (const t of tms) if ((by.get(outletFamily(t.source, t.title)) || []).some(o => sameArticle(t, o))) gone.add(t);
  return gone.size ? items.filter(a => !gone.has(a)) : items;
}
