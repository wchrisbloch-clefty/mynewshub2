// R2 — Top Stories topic spread + same-event merge (booth live report Dec 20: all six Top Stories were
// Capitol Hill, and three of them were angles of ONE event — the Lutnick Senate Banking hearing).

// (b) Topic key: a story's beat. Only beats that produce many distinct same-day headlines need a key;
// everything else is null (no cap beyond the existing per-entity one).
const CONGRESS_RE = /\b(?:sen|rep)\.\s|\b(senate|senators?|congress(?:ional|man|woman)?|capitol hill|lawmakers|speaker johnson|house (?:votes?|passes|passed|approves|republicans|democrats|speaker|panel|committee))\b/i;
export function topicKeyOf(title) {
  const t = String(title || '');
  if (CONGRESS_RE.test(t)) return 'us-congress';
  return null;
}
