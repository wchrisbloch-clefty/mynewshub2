// X1: the ONE image path. Every cover/thumb/lead image in the app goes through <SourceImage> so
// broken, hotlink-blocked and generic fallback-card images are handled identically everywhere:
//   • unusable up front — empty src, or a KNOWN generic fallback-card URL (e.g. a Guardian card that
//     bakes in a faint "THE GUARDIAN US/BUSINESS" wordmark that prints through the headline): treated
//     as "no image" before it ever renders;
//   • unusable on load — 404 (onError) or blank / hotlink-stripped (naturalWidth === 0 on load);
//   • referrerPolicy tuned per host — some publishers 403 a cross-site hotlink unless the request
//     carries no referrer (this is the most likely cause of the blank Guardian thumbnail).
// Fallback by surface:
//   variant="row"  → renders NOTHING (the caller drops the thumbnail column; the row is text-only
//                    with no blank indent);
//   variant="lead" / "thumb" → a plain category-tinted token FIELD the same size (U2: NO initials
//                    "CI"-style letter mark anywhere — the grey two-letter tiles read as broken
//                    logos, so a no-image slot is now just a quiet token field). For lead the caller
//                    draws the white headline over it; the O7 scrim/contrast sampling is unchanged.
import { useState, useEffect } from 'react';
// Y3.2: the detection logic lives in ./detect (pure, no JSX) so it can be unit-tested in Node
// (detect.test.mjs). Re-exported here so every existing importer of '../source-image' is unchanged.
import { hasUsableImage, imgReferrerPolicy, imageVerdict, rejectReasonOf } from './detect';
export { rejectReasonOf, pickCardImage } from './detect';
export { GENERIC_CARD_PATTERNS, GENERIC_CARD_UNVERIFIED, isGenericCard, hasUsableImage, isLogoLikeUrl, imageVerdict, imgReferrerPolicy, isVideoUrl, repeatedImageUrls } from './detect';

// V2.1: diagnostic log of images rejected at render time (loaded but unfit for a content slot).
// R5: deduped by src+reason (a re-render must not double count) — also used for URL-shape rejects.
export function logImageReject(src, reason, w, h) {
  if (typeof window === 'undefined' || !src) return;
  try {
    window.__dbg = window.__dbg || {};
    const list = (window.__dbg.imageRejects = window.__dbg.imageRejects || []);
    const s = String(src).slice(0, 120);
    if (list.some((x) => x.src === s && x.reason === reason)) return;
    if (list.length < 200) list.push({ src: s, reason, w, h });
  } catch { /* */ }
}

const isPhone = () => innerWidth < 768; // App's phone width
// R126: a photo that loaded and was unfit is remembered, so the next opening starts without it. In THIS opening, a photo that
// fails after it had its place on screen keeps that place (a quiet field): taking it away moved the row's text sideways.
const BAD = 'v26_badpics'; let bad = null;
const isBad = src => { if (!bad) { try { bad = new Set(JSON.parse(localStorage.getItem(BAD)) || []); } catch { bad = new Set(); } } return bad.has(src); };
const markBad = src => { isBad(src); bad.add(src); try { localStorage.setItem(BAD, JSON.stringify([...bad].slice(-80))); } catch { /* */ } };
/* R126: phones only; a wide page has room and keeps today's behaviour */ const onScreen = im => { const r = im.getBoundingClientRect(); return innerWidth < 768 && r.width > 0 && r.bottom > 0 && r.top < innerHeight; };

export function SourceImage({ src, alt = '', variant = 'row', className = '', source = '', cat = '', onFail = null }) {
  const usable = hasUsableImage(src) && !isBad(src);
  useEffect(() => { if (src && !hasUsableImage(src)) logImageReject(src, rejectReasonOf(src)); }, [src, usable]);
  const [failed, setFailed] = useState(!usable);
  // AV.2 A6 (D9-1): tell the caller the image failed, so a hero can switch to its WHITE text layout
  // instead of keeping a 360px dark placeholder field.
  useEffect(() => { if (failed && onFail) onFail(); }, [failed]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setFailed(!usable); }, [src]); // eslint-disable-line react-hooks/exhaustive-deps
  // V2.1 image guard: a slot image must be a real content photo. Reject (→ no-image fallback / text
  // row) a blank/404, one under 400px wide, or one whose aspect ratio is outside 1.2–2.4 (logos,
  // square avatars, banners). URL-pattern logos are already dropped up front by hasUsableImage.
  const onLoad = e => {
    const im = e.currentTarget; const w = im.naturalWidth, h = im.naturalHeight;
    let reason = null;
    if (!w) reason = 'blank-or-404';
    else if (w < 400) reason = 'too-small';
    // R101: a large square photo (≥800 px) fills the slot, cropped around its upper middle; phones keep the old rule.
    else if (w / h >= 0.9 && w / h < 1.2 && w >= 800 && !isPhone()) im.style.objectPosition = '50% 30%';
    else if (variant === 'lead' && w / h >= 0.9 && w / h <= 1.1 && w < 800) reason = 'square-small'; // R18 (c): headshot-shaped
    else if (w / h < 1.2 || w / h > 2.4) reason = 'bad-aspect';
    if (reason) { setFailed(onScreen(im) ? 'seen' : true); markBad(src); logImageReject(src, reason, w, h); }
  };
  if (failed) {
    if (variant === 'row') return failed === 'seen' ? <span className={className} data-late="1" aria-hidden="true" style={{ display: 'block' }}/> : null; // text-only row — caller omits the column, no blank indent
    // U2: a no-image lead/thumb is a plain token field — the `:empty` rule in global.css drops the
    // border and leaves a quiet --surface2 block. NO initials mark (the old "CI" letter tiles looked
    // like broken publisher logos). The lead/hero slot keeps its DARK field for white-headline O7
    // contrast; thumbs get the light token field.
    const kind = variant === 'lead' ? 'src-img-ph--lead' : 'src-img-ph--thumb';
    return (
      <div className={`src-img-ph ${kind} ${className}`} data-cat={cat || undefined} role="img" aria-label={source ? `${source} (no image)` : undefined}/>
    );
  }
  return <img className={`src-img ${className}`} src={src} alt={alt} loading="lazy" decoding="async"
    referrerPolicy={imgReferrerPolicy(src)} onError={e => setFailed(onScreen(e.currentTarget) ? 'seen' : true)} onLoad={onLoad}/>;
}
