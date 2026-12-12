// X5.5g — SEC/EDGAR filing-notice detector (PURE, dependency-free). Kept in its own tiny file so the
// eagerly-imported also-moving selector can reuse it without pulling in the trending engine/signals.
// Flags "Form 4", "8-K", "10-Q/10-K", "13F", "S-1", "SC 13D/G", "Schedule 13…", a "By Investing.com"
// byline, and the "For: <date>" filing header — none of which are real trends or "also moving" rows.
export function isFilingNoise(term) {
  const t = String(term || '');
  if (!t) return false;
  return /\bform\s*\d+[a-z]?\b/i.test(t)
    || /\b(8-?k|10-?[qk]|6-?k|20-?f|13[fdg]|s-?1|def\s*14a|sc\s*13[dg]|schedule\s*13[dg])\b/i.test(t)
    || /\bby\s+investing\.com\b/i.test(t)
    || /\bfor:\s*\d/i.test(t);
}
