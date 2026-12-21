// X1/Y3.2: the PURE image-URL detection logic, with no React/JSX, so it can be unit-tested in Node
// (see detect.test.mjs) and imported by the <SourceImage> component (index.jsx re-exports all of it).
//
// Known generic fallback-card URL patterns publishers serve when an item has no real image.
// Y3.2: tightened to an EXACT host + path/filename SHAPE. The earlier patterns matched the bare
// substring "default"/"commercial"/"fallback" ANYWHERE in the URL, so a legitimate Guardian photo
// whose media id happened to contain those letters (e.g. .../media/0a1b2defaultc9/.../master/..jpg,
// or a commercial-section article photo) was wrongly treated as "no image" and dropped. Each pattern
// now requires the generic token to be a DEDICATED path segment (…/commercial/…, …/fallback/…) or
// the image FILENAME itself (…/default.jpg, …/og-default.png), never a fragment of a longer id.
// UNVERIFIED: in-sandbox we cannot fetch the real Guardian URLs, so the precise fallback-card shape
// is inferred from the observed wordmark cards, not confirmed against a live 200 response — see
// GENERIC_CARD_UNVERIFIED and the ?debug=1 image report. Prefer a false-negative (show a real-ish
// image) over a false-positive (drop a real one): these match only unambiguous generic-card URLs.
const IMG_EXT = '(?:jpe?g|png|webp|gif|avif)';
// A generic token matches only as a WHOLE path segment (slash-delimited) or a FILENAME stem — never
// as a substring of a longer id/slug. So "…/media/8f3b2default9c0a/…/3000.jpg" (the token buried in
// a media id) and "…/media/commercialnews12/…/2048.jpg" (a section slug) are USABLE, while
// "…/default-card/master/guardian-logo.png" (a dedicated segment + a branding filename) is generic.
export const GENERIC_CARD_PATTERNS = [
  // Guardian/guim generic-card DELIVERY PATHS — /commercial/ or /fallback/ as a full CDN path segment.
  /(?:^|\/\/)(?:i\.)?guim\.co\.uk\/.*\/(?:commercial|fallback)\//i,
  // Publisher BRANDING card as the filename stem — guardian-logo.png, guardian-branded-card.jpg, …
  new RegExp(`/guardian[-_](?:logo|branded|card)[^/]*\\.${IMG_EXT}(?:[?#]|$)`, 'i'),
  // Clearly-generic card as a whole path SEGMENT (host-agnostic): /default-card/, /og-image-default/…
  /\/(?:default[-_]card|fallback[-_]card|og[-_]image[-_]default|social[-_]generic|placeholder[-_]card|site[-_]logo)\//i,
  // Clearly-generic card as a whole FILENAME (host-agnostic): default.jpg, og-default.png,
  // default-card.png, site-logo.png — the whole filename, not a fragment of a media id.
  new RegExp(`/(?:default|og[-_]?default|social[-_]?default|fallback|default[-_]card|fallback[-_]card|og[-_]image[-_]default|social[-_]generic|placeholder[-_]card|site[-_]logo)\\.${IMG_EXT}(?:[?#]|$)`, 'i'),
];
// UNVERIFIED flag: the exact fallback-card URL shapes above are inferred, not confirmed against a
// live publisher response in-sandbox (no feed egress). Surfaced in the ?debug=1 image report.
export const GENERIC_CARD_UNVERIFIED = true;

// ADD-3.3: broader generic/stock tokens — only as a whole FILENAME stem or a dedicated PATH SEGMENT
// (same conservative shape as above, so a real media id containing these letters is NOT dropped).
// Catches e.g. CNN's ".../fox-news-headquarters.jpg", ".../stock-photo.jpg", ".../site-banner.png".
const GENERIC_TOKEN = '(?:headquarters|logo|placeholder|default|stock|sprite|banner|generic)';
const GENERIC_TOKEN_PATTERNS = [
  new RegExp(`/[a-z0-9-]*${GENERIC_TOKEN}[a-z0-9-]*\\.${IMG_EXT}(?:[?#]|$)`, 'i'), // filename stem contains the token
  new RegExp(`/${GENERIC_TOKEN}s?/`, 'i'),                                          // dedicated path segment
];

// ADD-3.1: video/stream URLs are not images — reject so extraction falls through to the next candidate.
const VIDEO_RE = /\.(?:m3u8|mp4|mpd|webm|m4v|mov|ts|avi|mkv)(?:[?#]|$)/i;
export function isVideoUrl(src) { return !!src && VIDEO_RE.test(src); }

export function isGenericCard(src) {
  if (!src) return false;
  return GENERIC_CARD_PATTERNS.some(re => re.test(src)) || GENERIC_TOKEN_PATTERNS.some(re => re.test(src));
}
// V2.1: a logo / sprite / placeholder / default / avatar / icon URL is never a content photo — treat
// it as no image (CB: Energy "gomining"/"edgeconnex" rows used cropped company LOGOS as thumbnails).
// The token must be bounded by a path separator / dot / dash / underscore so "iconic", "logout" and
// "default-share-card" (handled by generic-card) don't false-match.
const LOGO_LIKE_RE = /(?:^|[/_.\-])(logos?|sprites?|placeholders?|defaults?|fallbacks?|avatars?|icons?)(?:[/_.\-]|$)/i;
export function isLogoLikeUrl(src) { return !!src && LOGO_LIKE_RE.test(String(src)); }
// R18 (c): a PERSON photo (author/columnist headshot, byline, avatar, staff page) is never a story image —
// Energy Top Stories used a data-center columnist's headshot as the card image.
const PERSON_PATH_RE = /\/(?:authors?|headshots?|bylines?|avatars?|staff)\//i;
export function isPersonPhotoUrl(src) { return !!src && PERSON_PATH_RE.test(String(src).split(/[?#]/)[0]); }
export function hasUsableImage(src) { return !!src && !isVideoUrl(src) && !isGenericCard(src) && !isLogoLikeUrl(src) && !isPersonPhotoUrl(src); }

// ADD-3.3: an image URL repeated across >= `min` items is a shared stock/placeholder → treat as
// missing. PURE: returns a Set of the offending URLs given the item list.
export function repeatedImageUrls(items, min = 3) {
  const count = new Map();
  for (const it of items || []) { const u = it && it.img; if (u) count.set(u, (count.get(u) || 0) + 1); }
  const out = new Set();
  for (const [u, n] of count) if (n >= min) out.add(u);
  return out;
}

// Hosts that need NO referrer to serve a cross-site hotlinked image.
const NO_REFERRER_HOSTS = /(guim\.co\.uk|theguardian\.com|thespun\.com|nypost\.com|wp\.com|wordpress\.com)/i;
export function imgReferrerPolicy(src) { return NO_REFERRER_HOSTS.test(src || '') ? 'no-referrer' : 'no-referrer-when-downgrade'; }

// Y3.1: the static (pre-load) verdict for the ?debug=1 image report. 404/blank are only known at
// load time (onError / naturalWidth===0), so the report pairs this with the live <img> state.
export function imageVerdict(src) {
  if (!src) return { verdict: 'empty', pattern: null, unverified: false };
  if (isVideoUrl(src)) return { verdict: 'video-url', pattern: VIDEO_RE.source, unverified: false }; // ADD-3.4
  // NOTE: the shipped verdict string is 'generic-card' (X1/Y3.2); ADD-3.4 wrote "generic". We keep the
  // shipped string so the existing overlay/data-img-state contract + detect.test stay intact.
  for (const re of GENERIC_CARD_PATTERNS) if (re.test(src)) return { verdict: 'generic-card', pattern: re.source, unverified: GENERIC_CARD_UNVERIFIED };
  for (const re of GENERIC_TOKEN_PATTERNS) if (re.test(src)) return { verdict: 'generic-card', pattern: re.source, unverified: false }; // ADD-3.4
  return { verdict: 'usable', pattern: null, unverified: false };
}

// R5: a URL-shape reject (generic-card / video-url / logo-like) never mounts an <img>, so the load-time
// guard never saw it and the ?debug=1 report showed a 'generic-card' slot beside imageRejects.count 0.
// rejectReasonOf(src) names why a NON-empty src is unusable (null when usable/empty) so the caller can
// count it; pickCardImage(a) adopts a usable https image from the story's cluster members instead.
export function rejectReasonOf(src) {
  if (!src || hasUsableImage(src)) return null;
  if (isPersonPhotoUrl(src)) return 'person-photo'; // R18 (c)
  const v = imageVerdict(src).verdict;
  return v === 'usable' ? 'logo-like' : v;
}
export function pickCardImage(a) {
  const own = a && a.img;
  if (!own || hasUsableImage(own)) return { img: own || '', rejected: null };
  const mems = (a._clusterMembers && a._clusterMembers.length ? a._clusterMembers : (a._members || a._dups || []));
  const alt = mems.find((m) => m && m.img && m.img !== own && hasUsableImage(m.img) && /^https:\/\//i.test(m.img));
  return { img: alt ? alt.img : own, rejected: { src: own, reason: rejectReasonOf(own) }, replaced: !!alt };
}
