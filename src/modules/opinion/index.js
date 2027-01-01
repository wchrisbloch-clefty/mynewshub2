// ─── OPINION / ANALYSIS LABEL (F8) ────────────────────────────────────────────
// RULES ONLY — never AI, and the label is NEVER read by tiering or ranking
// (grep-verifiable: nothing in provenance/clustering reads `opinionLabel` or
// `_opinion`). A story is labelled from, in order:
//   1) its URL path segment (/opinion/ /opinions/ /commentary/ /editorial/ /column/
//      /op-ed/ → "Opinion"; /analysis/ → "Analysis"),
//   2) a configured opinion `section` on the item (opinion/commentary/editorial →
//      "Opinion"; analysis → "Analysis"),
//   3) the editable OPINION_SOURCES list below (always-opinion outlets → "Opinion").
// Edit THIS ONE constant to add/remove always-opinion sources.

import { memoStory } from '../clustering/memo.js';
export const OPINION_SOURCES = new Set([
  'The Atlantic', 'Vox', 'Slate', 'National Review', 'The Nation', 'Jacobin',
  'Project Syndicate', 'The American Conservative', 'The Bulwark',
]);

const OPINION_PATH_RE  = /\/(opinion|opinions|commentary|commentisfree|editorial|editorials|column|columns|op-ed|oped)(\/|$)/i;
const ANALYSIS_PATH_RE = /\/(analysis)(\/|$)/i;
// AI1.5: lifestyle / soft-feature sections, plus "Opinion:" / "Analysis:" title prefixes.
const LIFESTYLE_PATH_RE = /\/(lifestyle|life-style|style|fashion|living|food|dining|travel|wellness|home-garden|horoscope|celebrity)(\/|$)/i;
const TITLE_OPINION_RE  = /^\s*(?:\w+\+: )?(opinion|op-ed|commentary|editorial)\s*[:–—-]/i;
const TITLE_ANALYSIS_RE = /^\s*analysis\s*[:–—-]/i;

// contentClass: 'opinion' | 'analysis' | 'lifestyle' | null. The classifier the label AND the
// ranking downrank both read (AI1.5 intentionally lets ranking read this, unlike the old invariant —
// opinion/lifestyle must not lead Top now; analysis is kept but mildly downranked).
export const contentClass = memoStory(contentClassRaw); // R76
function contentClassRaw(a) {
  if (!a) return null;
  const url = a.link || a.url || '';
  let path = '';
  try { path = new URL(url, 'https://x.invalid').pathname; } catch { path = String(url); }
  const title = a.title || '';
  if (LIFESTYLE_PATH_RE.test(path)) return 'lifestyle';
  if (ANALYSIS_PATH_RE.test(path) || TITLE_ANALYSIS_RE.test(title)) return 'analysis';
  if (OPINION_PATH_RE.test(path) || TITLE_OPINION_RE.test(title)) return 'opinion';
  const section = String(a.section || '').toLowerCase();
  if (section === 'lifestyle' || section === 'style') return 'lifestyle';
  if (section === 'opinion' || section === 'commentary' || section === 'editorial') return 'opinion';
  if (section === 'analysis') return 'analysis';
  if (a.source && OPINION_SOURCES.has(a.source)) return 'opinion';
  return null;
}

export function opinionLabel(a) {
  const c = contentClass(a);
  return c === 'opinion' ? 'Opinion' : c === 'analysis' ? 'Analysis' : c === 'lifestyle' ? 'Lifestyle' : null;
}

// V2.3: a pipe-byline — a title that ends with " | Firstname Lastname" (2–4 capitalised words),
// the shape a columnist/op-ed feed uses (e.g. Guardian "commentisfree" items, "… | Marina Hyde").
// Used ONLY to keep such a piece from counting as breadth (see excludeFromBreadth); it is NOT the
// visible Opinion label, because a pipe is also a plain source separator on some ordinary headlines.
const PIPE_BYLINE_RE = /[|｜]\s*[A-Z][\p{L}.'’-]+(?:\s+[A-Z][\p{L}.'’-]+){1,3}\s*$/u;
export function hasPipeByline(a) {
  const title = (a && a.title) || '';
  return PIPE_BYLINE_RE.test(title);
}

// V2.3 (AU): opinion must never inflate a cluster's breadth/coverage. An item is excluded from the
// breadth count when it is classed opinion (path incl. /commentisfree/, section, or an OPINION_SOURCES
// outlet) OR carries a pipe-byline. Purely subtractive: it only ever removes a positively-identified
// opinion member, so a member without a URL/title (which cannot be classified) always still counts.
export const excludeFromBreadth = memoStory(excludeRaw);
function excludeRaw(a) {
  if (!a) return false;
  return contentClass(a) === 'opinion' || hasPipeByline(a);
}

// Excluded from Top now (kept in Latest). Opinion + lifestyle lead nothing; analysis is only mildly
// downranked (see scoreStory), so it is NOT in this hard-exclude set.
export function isOpinionOrLifestyle(a) {
  const c = contentClass(a);
  return c === 'opinion' || c === 'lifestyle';
}
