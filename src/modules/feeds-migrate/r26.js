// R26 — feed URL changes (booth-verified Dec 21 ~02:40–02:55 UTC from outside Vercel; prod can't be
// fetched from the sandbox → NEEDS-BOOTH). Saved feed lists keep their own URLs, so the new defaults are
// patched onto SAVED feeds BY NAME (lazy chunk, idempotent). "Axios Markets" is removed (404 from every
// network; the main "Axios" feed covers it). Data Center Frontier / Yahoo Finance: the working Google
// News fallback becomes the primary and the dead URL is dropped. Each source's fallback is unchanged.
export const R26_BY_NAME = ['Sports Illustrated', 'Golf Monthly', 'Hacker News', 'Yahoo Finance', 'Data Center Frontier', 'Horse Race Nation', 'BloodHorse', 'Fox Sports'];
export const R26_REMOVED = ['Axios Markets'];
export function migrateFeedsR26(saved, defaults) {
  if (!saved || typeof saved !== 'object' || !defaults || typeof defaults !== 'object') return { feeds: saved, changed: false };
  const def = {};
  for (const cat of Object.keys(defaults)) for (const f of defaults[cat] || []) if (f && f.name) def[f.name] = f;
  const next = JSON.parse(JSON.stringify(saved)); let changed = false;
  for (const cat of Object.keys(next)) {
    const list = next[cat] || [];
    const kept = list.filter(f => !(f && R26_REMOVED.includes(f.name)));
    if (kept.length !== list.length) { next[cat] = kept; changed = true; }
    for (const f of kept) {
      const d = f && R26_BY_NAME.includes(f.name) && def[f.name]; if (!d) continue;
      if (f.url !== d.url) { f.url = d.url; changed = true; }
      if (f.name === 'Data Center Frontier' && f.mergeFallbackUrl) { delete f.mergeFallbackUrl; changed = true; }
    }
  }
  return { feeds: next, changed };
}
// R26: the Fox partner key is public but must not be echoed into logs or the debug report.
export function redactFeedUrl(s) { return String(s == null ? '' : s).replace(/(partnerKey(?:=|%3D))[^&"\s%]+/gi, '$1***'); }
