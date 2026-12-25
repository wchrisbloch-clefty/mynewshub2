// R118 — a feed item without a date often carries one in its address: /2023/04/19/politics/… or /2026-12-24/…
// Read once, here on the server. Start of that day, so a story never looks newer than it can be known to be. → ISO or ''.
const RE = /\/(20\d\d)[/-](0?[1-9]|1[0-2])[/-](0?[1-9]|[12]\d|3[01])(?=[/-]|$)/;
export function dateFromUrl(link, now = Date.now()) {
  let path; try { path = new URL(String(link || '')).pathname; } catch { return ''; }
  const m = RE.exec(path); if (!m) return ''; const t = Date.UTC(+m[1], +m[2] - 1, +m[3]);
  return new Date(t).getUTCDate() === +m[3] && t <= now ? new Date(t).toISOString() : '';
}
const has = d => Number.isFinite(new Date(d || NaN).getTime());
export const dated = (items, now) => items.map(it => { if (has(it.pubDate)) return it; const d = dateFromUrl(it.link, now); return d ? { ...it, pubDate: d, dateFrom: 'address' } : it; });
