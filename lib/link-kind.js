// lib/link-kind.js — R106: what kind of link did CB paste? Pure; the browser and the server use the same answer.
export const YT_ID = /^[\w-]{11}$/;
const host = u => u.hostname.toLowerCase().replace(/^(www|m|mobile|music)\./, '');
const on = (h, ...ds) => ds.some(d => h === d || h.endsWith('.' + d));
// LinkedIn and Instagram are never fetched, by any function here: CB pastes the text instead.
export function neverFetch(raw) { try { return on(host(new URL(raw)), 'linkedin.com', 'lnkd.in', 'instagram.com', 'instagr.am'); } catch { return false; } }
// → { kind: 'youtube'|'x'|'x-other'|'linkedin'|'instagram'|'article'|'text'|'none', url, id, handle, text }
export function linkKind(input) {
  const s = String(input || '').trim(); if (!s) return { kind: 'none' };
  const m = s.match(/https?:\/\/[^\s<>"']+/i) || (/^[\w.-]+\.[a-z]{2,}\/\S*$/i.test(s) ? ['https://' + s] : null);
  // A share sheet often sends "Title https://…". A long text that happens to hold a link is text.
  if (!m || s.length - m[0].length > 200) return { kind: 'text', text: s };
  let u; try { u = new URL(m[0].replace(/[).,;!?]+$/, '')); } catch { return { kind: 'text', text: s }; }
  const h = host(u), url = u.href;
  if (on(h, 'youtube.com', 'youtube-nocookie.com', 'youtu.be')) {
    const id = h === 'youtu.be' ? u.pathname.slice(1).split('/')[0] : u.searchParams.get('v') || (u.pathname.match(/^\/(?:shorts|live|embed|v)\/([^/]+)/) || [])[1];
    return YT_ID.test(id || '') ? { kind: 'youtube', id, url: `https://www.youtube.com/watch?v=${id}` } : { kind: 'article', url };
  }
  if (on(h, 'x.com', 'twitter.com')) {
    const p = u.pathname.match(/^\/(?:i\/(?:web\/)?|(\w{1,15})\/)status(?:es)?\/(\d{5,20})/);
    return p ? { kind: 'x', id: p[2], handle: p[1] || '', url: `https://x.com/${p[1] || 'i'}/status/${p[2]}` } : { kind: 'x-other', url };
  }
  if (on(h, 'linkedin.com', 'lnkd.in')) return { kind: 'linkedin', url };
  if (on(h, 'instagram.com', 'instagr.am')) return { kind: 'instagram', url };
  return { kind: 'article', url };
}
