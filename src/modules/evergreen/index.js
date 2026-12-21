// R41 — evergreen / retrospective titles (pure). "From the archives: Frankie Valli and 'Jersey Boys'" was
// Breaking and Home rank 6 while the NEWS ("Frankie Valli's Cause of Death Revealed") was dropped. A
// retrospective never leads a cluster that has a news member, never makes a cluster Breaking on its own,
// and stories about one person share ONE lane verdict. A live "Watch:" video of a breaking event is news.
const RETRO_RE = /^\s*(from the archives|from our archives|archive|throwback|listen:|in photos:|photos:|look back:)|\blook(?:ing)? back at\b|\bthrowback\b|\bthrough the years\b|\bin memoriam\b/i;
const WATCH_RE = /^\s*(watch|video)\s*:/i;
const LIVE_RE = /\b(live|breaking|as it happens|right now|developing|now:)\b/i;
export function isEvergreen(title) {
  const t = String(title || '');
  if (RETRO_RE.test(t)) return true;
  if (WATCH_RE.test(t) && !LIVE_RE.test(t)) return true;
  return false;
}
// the full person/subject name a title is about: the first run of ≥2 capitalised words that isn't a
// stock phrase ("From the archives", "Watch", "A look back") — lower-cased, possessive dropped.
const SKIP = new Set(['from', 'the', 'archives', 'watch', 'listen', 'a', 'look', 'back', 'at', 'video', 'photos', 'in', 'breaking', 'live', 'new', 'exclusive', 'cause', 'of', 'death', 'revealed']);
export function subjectName(title) {
  const words = String(title || '').replace(/[’']s\b/g, '').split(/[\s"“”:,—–-]+/).filter(Boolean);
  for (let i = 0; i + 1 < words.length; i++) {
    const a = words[i], b = words[i + 1];
    if (/^[A-Z][a-z]+$/.test(a) && /^[A-Z][a-z]+$/.test(b) && !SKIP.has(a.toLowerCase()) && !SKIP.has(b.toLowerCase())) return `${a} ${b}`.toLowerCase();
  }
  return null;
}
