// AJ1: Search v2 — operator parser + typo tolerance. PURE. Operators: "exact phrase", -exclude,
// site:domain, source:Name, when:7d, in:energy. Case is PRESERVED (callers match case-insensitively
// themselves; we stop force-lowercasing the stored query).
import { straight } from './fold.js'; // R160
const WHEN_MAP = { h: 3600e3, d: 864e5, w: 7 * 864e5, m: 30 * 864e5, y: 365 * 864e5 };

/** Parse a raw query into { terms:[], phrases:[], excludes:[], sites:[], sources:[], when, in, raw }. */
export function parseQuery(raw) {
  const q = straight(raw);
  const out = { terms: [], phrases: [], excludes: [], sites: [], sources: [], when: null, in: null, raw: q.trim() };
  // pull quoted phrases first
  let rest = q.replace(/"([^"]+)"/g, (_, p) => { out.phrases.push(p.trim()); return ' '; });
  for (const tok of rest.split(/\s+/).filter(Boolean)) {
    let m;
    if ((m = tok.match(/^-(.+)/))) out.excludes.push(m[1].toLowerCase());
    else if ((m = tok.match(/^site:(.+)/i))) out.sites.push(m[1].toLowerCase().replace(/^www\./, ''));
    else if ((m = tok.match(/^source:(.+)/i))) out.sources.push(m[1].toLowerCase());
    else if ((m = tok.match(/^when:(\d+)([hdwmy])$/i))) out.when = { ms: (+m[1]) * WHEN_MAP[m[2].toLowerCase()], n: +m[1], unit: m[2].toLowerCase() };
    else if ((m = tok.match(/^in:(.+)/i))) out.in = m[1].toLowerCase();
    else out.terms.push(tok);
  }
  return out;
}

/** Map a parsed `when` to a Google-News / Bing `when:` token (e.g. "7d"), or null. */
export function whenToken(parsed) {
  if (!parsed || !parsed.when) return null;
  return `${parsed.when.n}${parsed.when.unit}`;
}

// Bounded Levenshtein: returns the edit distance, or a number > max once it provably exceeds max.
export function editDistance(a, b, max = 1) {
  a = String(a); b = String(b);
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const prev = new Array(b.length + 1);
  for (let j = 0; j <= b.length; j++) prev[j] = j;
  for (let i = 1; i <= a.length; i++) {
    let best = i; const diag0 = prev[0]; prev[0] = i;
    let diag = diag0;
    for (let j = 1; j <= b.length; j++) {
      const tmp = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = tmp;
      if (prev[j] < best) best = prev[j];
    }
    if (best > max) return max + 1; // whole row already exceeds max → bail
  }
  return prev[b.length];
}

// A query token matches a word with typo tolerance: exact, prefix (query is a prefix of the word), or
// edit distance <=1 but ONLY for tokens of length >=5 (short tokens are too collision-prone).
export function tokenMatches(qtok, word) {
  qtok = qtok.toLowerCase(); word = word.toLowerCase();
  if (word === qtok || word.startsWith(qtok)) return true;
  if (qtok.length >= 5 && editDistance(qtok, word, 1) <= 1) return true;
  return false;
}
