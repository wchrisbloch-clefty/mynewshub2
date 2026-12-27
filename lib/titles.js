// ADD-7.8: title hygiene for Google-News-served feeds. Their RSS titles carry a trailing
// " - <Publisher>" / " | <Publisher>" (e.g. "… dies at 96 - AP News"). Strip it ONLY when the suffix
// is a known publisher, so a real hyphenated subtitle is never truncated. Server-side (imported by
// api/feed.js), so it costs the initial client chunk nothing.

// Known publishers (lowercased). Extend as real feeds surface. Matched as the trailing suffix only.
const PUBLISHERS = [
  'ap news', 'ap', 'associated press', 'reuters', 'the guardian', 'guardian', 'cnbc', 'cbs news',
  'cbs sports', 'cbs', 'abc news', 'abc', 'nbc news', 'nbc', 'bbc news', 'bbc', 'npr',
  'the new york times', 'new york times', 'nyt', 'the wall street journal', 'wall street journal', 'wsj',
  'the washington post', 'washington post', 'politico', 'axios', 'the verge', 'techcrunch', 'cnn',
  'fox news', 'the hill', 'bloomberg', 'yahoo news', 'yahoo sports', 'yahoo finance', 'yahoo',
  'usa today', 'newsweek', 'time', 'forbes', 'business insider', 'marketwatch', 'the athletic',
  'espn', 'sports illustrated', 'the daily wire', 'breitbart', 'ny post', 'new york post',
];
const SUFFIX_RE = new RegExp(`\\s[-|\\u2013\\u2014]\\s(?:${PUBLISHERS.map(p => p.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\$&')).join('|')})\\s*$`, 'i');

export function stripPublisherSuffix(title) {
  const s = String(title || '').trim();
  const out = s.replace(SUFFIX_RE, '').trim();
  return out || s;
}

// AP5 — source-aware title hygiene. The fixed PUBLISHERS list misses local/trade outlets
// (Chron, KHOU, Washington Times, Data Center Frontier …), so their " - Publisher" suffix leaked
// into cards, State of Play, Developing, dedupe keys and search. cleanTitle(title, source) strips a
// TRAILING " - X" / " | X" / " – X" / " — X" when X matches the item's own source (exact, substring,
// or a known alias) OR a known publisher — and NEVER a dash that is part of the headline, because the
// tail must match the source/publisher to be removed ("Biden - Trump debate: what to watch" stays).
const norm = (s) => String(s || '').toLowerCase().replace(/^the\s+/, '').replace(/[^a-z0-9]+/g, ' ').trim();
// Alias groups: the RSS suffix token and the item's configured source name often differ.
const ALIAS_GROUPS = [
  ['houston chronicle', 'chron', 'chron com'],
  ['khou', 'khou houston', 'khou 11'],
  ['click2houston', 'kprc', 'kprc 2'],
  ['abc13', 'ktrk'],
  ['fox 26 houston', 'fox 26', 'fox26', 'kriv'],
  ['the washington times', 'washington times'],
  ['data center frontier'],
];
function tailMatchesSource(tail, source) {
  const t = norm(tail); if (!t) return false;
  const s = norm(source);
  if (s && (t === s || ((s.includes(t) || t.includes(s)) && t.length >= 4))) return true;
  for (const g of ALIAS_GROUPS) { const ng = g.map(norm); if (ng.includes(t) && (ng.includes(s) || !source)) return true; }
  return false;
}
const PUB_NORM = new Set(PUBLISHERS.map(norm));

// AP4 — is a dek just a restatement of the headline? True when (after normalizing case/punctuation/
// whitespace) the dek equals, starts with, or is a prefix of the title, or shares ≥0.8 of the smaller
// token set. Shared by the desktop hero dek and the phone snap-card snippet so neither repeats.
const normT = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
export function dekIsRedundant(title, desc) {
  const nt = normT(title), nd = normT(desc);
  if (!nt || !nd) return false;
  if (nd === nt || nd.startsWith(nt) || nt.startsWith(nd)) return true;
  const A = new Set(nt.split(' ').filter(Boolean)), B = new Set(nd.split(' ').filter(Boolean));
  if (!A.size || !B.size) return false;
  let inter = 0; for (const t of A) if (B.has(t)) inter++;
  return inter / Math.min(A.size, B.size) >= 0.8;
}
// AQ5: the publisher collapsed from a host, with no spaces — "lightwaveonline.com" → "lightwaveonline",
// which matches a " - Lightwave Online" suffix (norm, spaces removed).
function hostBase(link) { try { const h = new URL(link).hostname.replace(/^www\./, '').toLowerCase(); const parts = h.split('.'); return (parts.length > 1 ? parts.slice(0, -1).join('') : h).replace(/[^a-z0-9]/g, ''); } catch { return ''; } }
const SUFFIX_RX = /\s[-|–—]\s+([^-|–—]{1,60})$/; // trailing " - X" / " | X" (X has no inner dash)
// R92: a wire slug is desk shorthand, not part of the headline ("SNAPSHOT Foo", "UPDATE 3-Foo", "WRAPUP 1-Foo").
const WIRE = /^(?:SNAPSHOT(?:\s*[-:\u2013\u2014]\s*|\s+)|(?:UPDATE|WRAPUP) \d+\s*[-\u2013\u2014]\s*)(?=\S.*[a-z])/;
export function cleanTitle(title, source, link) {
  const s = String(title || '').trim().replace(WIRE, '');
  const m = s.match(SUFFIX_RX);
  if (!m) return s;
  const tail = m[1].trim();
  const nt = norm(tail);
  const ntNoSpace = nt.replace(/\s/g, '');
  const firstSeg = norm(tail.split(/[:·|]/)[0]).replace(/\s/g, ''); // "NewsBreak" from "NewsBreak: Local News…"
  const hb = link ? hostBase(link) : '';
  // AQ5: host-derived match — the suffix (or its first ":"-segment) equals the publisher host.
  const hostMatch = !!hb && (ntNoSpace === hb || firstSeg === hb);
  if (PUB_NORM.has(nt) || tailMatchesSource(tail, source) || hostMatch) {
    const out = s.slice(0, m.index).trim();
    return out || s;
  }
  return s;
}

// AQ5: suffixes that repeat on ≥min items in the current set are almost always a publisher/section
// tag (not a headline), so strip them everywhere even when the per-item rules missed them.
export function repeatedSuffixes(titles, min = 3) {
  const count = new Map();
  for (const t of (titles || [])) { const m = String(t || '').match(SUFFIX_RX); if (m) { const k = m[1].trim(); count.set(k, (count.get(k) || 0) + 1); } }
  const out = new Set();
  for (const [k, n] of count) if (n >= min) out.add(k);
  return out;
}
export function stripSuffixes(title, suffixSet) {
  const s = String(title || '').trim();
  const m = s.match(SUFFIX_RX);
  if (m && suffixSet && suffixSet.has(m[1].trim())) { const out = s.slice(0, m.index).trim(); return out || s; }
  return s;
}

export { PUBLISHERS };

// R124: a description that is only the word "Comments" or only links (Hacker News) says nothing: treated as empty.
export const realDesc = d => { const s = String(d || '').trim(); return /^(?:(?:article url|comments url|comments?|points|link|source)\b[:\s#]*|https?:\/\/\S+\s*|#\s*|\d+\s*|[|·•-]\s*)+$/i.test(s) ? '' : s; };
// R124: a story that came through Google News is by the outlet its feed entry names, or its title does; else plain "Google News".
// A `site:` search is one outlet by itself and keeps the feed's own name.
export const viaGoogle = f => /^https?:\/\/news\.google\.com\//i.test((f && f.url) || '') && !/site(?::|%3A)/i.test(f.url);
// R133: Techmeme writes its own line about another outlet's article and names that outlet at the end: "(Author/Outlet)" or
// "(Outlet)". → that name, or '' when the bracket is something else: "(Update)", "(2026)", a ticker "(DUK)".
export const viaTechmeme = u => /^https?:\/\/(?:www\.)?techmeme\.com\//i.test(u || '');
const BRACKET = /\s*\(([^()]{2,90})\)\s*$/;
export function bracketOutlet(title) {
  const m = String(title || '').match(BRACKET); if (!m) return '';
  const by = m[1].match(/^[^/]*[a-z][^/]*\/\s*(\S.*)$/i), n = (by ? by[1] : m[1]).replace(/\s*(?:\.{3}|…)$/, '').trim();
  if (by || PUB_NORM.has(norm(n))) return n;
  return /^\d+$|^[a-z]/.test(n) || /^(?:updated?|video|live|photos?|opinion|analysis|exclusive|correct(?:ed|ion)|podcast|audio|part \w+)\b/i.test(n) || (/^[A-Z.]{1,5}$/.test(n) && !/^(?:FT|AFP|DW|UPI|CNET|ZDNET|PBS)$/.test(n)) ? '' : n;
}
export const noBracket = t => String(t || '').replace(BRACKET, '') || t;
export function outletOf(item, f, name) {
  if (viaTechmeme(f && f.url)) return (item && (item.outlet || bracketOutlet(item.title))) || name;
  if (!viaGoogle(f)) return name;
  const t = String((item && item.title) || '').match(SUFFIX_RX), said = String((item && item.outlet) || '').replace(/[<>]/g, '').trim() || (t && /^[A-Z0-9]/.test(t[1].trim()) && t[1].trim().length <= 40 ? t[1].trim() : '');
  return said && !/^google news/i.test(said) ? said : 'Google News';
}
