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
export function cleanTitle(title, source) {
  const s = String(title || '').trim();
  const m = s.match(/\s[-|–—]\s+([^-|–—]{1,42})$/);
  if (!m) return s;
  const tail = m[1].trim();
  if (PUB_NORM.has(norm(tail)) || tailMatchesSource(tail, source)) {
    const out = s.slice(0, m.index).trim();
    return out || s;
  }
  return s;
}

export { PUBLISHERS };
