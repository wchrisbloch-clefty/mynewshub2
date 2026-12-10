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
import { hasUsableImage, imgReferrerPolicy, imageVerdict } from './detect';
export { GENERIC_CARD_PATTERNS, GENERIC_CARD_UNVERIFIED, isGenericCard, hasUsableImage, imageVerdict, imgReferrerPolicy, isVideoUrl, repeatedImageUrls } from './detect';

export function SourceImage({ src, alt = '', variant = 'row', className = '', source = '', cat = '' }) {
  const usable = hasUsableImage(src);
  const [failed, setFailed] = useState(!usable);
  useEffect(() => { setFailed(!usable); }, [src]); // eslint-disable-line react-hooks/exhaustive-deps
  const onLoad = e => { if (!e.currentTarget.naturalWidth) setFailed(true); };
  if (failed) {
    if (variant === 'row') return null; // text-only row — caller omits the column, no blank indent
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
    referrerPolicy={imgReferrerPolicy(src)} onError={() => setFailed(true)} onLoad={onLoad}/>;
}
