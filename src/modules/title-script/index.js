// R12 — non-English / mixed-script titles from English-language sources. Live: a Yahoo Finance row
// read "3 US Stocks Tied To AI Data Center Power And Permitting চাপ" (Bengali glyphs). Pure.
// Rule: an English-language source's title is dropped when (a) >15% of its letters are non-Latin, or
// (b) it is MIXED script — Latin text plus a run of ≥2 letters from another script. (b) is needed
// because the live example is only ~4% non-Latin by letter count (চাপ = 2 letters + a vowel sign), so
// the 15% rule alone would not catch it. Accented Latin (é, ñ, ü) is Latin and never counts.
const LETTER = /\p{L}/gu;
const LATIN = /\p{Script=Latin}/u;
const NONLATIN_RUN = /[\p{L}\p{M}]*[^\P{L}\p{Script=Latin}][\p{M}]*[^\P{L}\p{Script=Latin}][\p{L}\p{M}]*/u;
export function nonLatinShare(title) {
  const letters = String(title || '').match(LETTER) || [];
  if (!letters.length) return 0;
  return letters.filter((c) => !LATIN.test(c)).length / letters.length;
}
// lang: the source's language (default 'en'). Returns null (keep) or a reason string.
export function titleScriptReject(title, lang = 'en') {
  if (lang && !/^en\b/i.test(lang)) return null;
  const t = String(title || '');
  const share = nonLatinShare(t);
  if (share > 0.15) return `non-latin-${Math.round(share * 100)}%`;
  if (share > 0 && /\p{Script=Latin}/u.test(t) && NONLATIN_RUN.test(t)) return 'mixed-script';
  return null;
}
// Filter a list, recording rejects into `log` (array, deduped by title, capped).
export function dropBadScript(items, log = null) {
  return (items || []).filter((a) => {
    const r = titleScriptReject(a && a.title, a && a.lang);
    if (r && log && log.length < 50 && !log.some((x) => x.title === a.title)) log.push({ title: String(a.title).slice(0, 90), source: a.source, reason: r });
    return !r;
  });
}
