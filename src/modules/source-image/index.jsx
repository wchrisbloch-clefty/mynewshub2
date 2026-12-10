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
//   variant="lead" / "thumb" → a --navy block the same size (NO source-name text mark), over which
//                    the caller draws the white headline. The O7 scrim/contrast sampling is unchanged.
import { useState, useEffect } from 'react';
// Y3.2: the detection logic lives in ./detect (pure, no JSX) so it can be unit-tested in Node
// (detect.test.mjs). Re-exported here so every existing importer of '../source-image' is unchanged.
import { hasUsableImage, imgReferrerPolicy, imageVerdict } from './detect';
export { GENERIC_CARD_PATTERNS, GENERIC_CARD_UNVERIFIED, isGenericCard, hasUsableImage, imageVerdict, imgReferrerPolicy, isVideoUrl, repeatedImageUrls } from './detect';

// AL9 (AI1.7b + AI5.5): publisher initials for the designed image fallback. "Morning Wire" → "MW",
// "Reuters" → "RE"; keeps to 2 chars, upper. Used ONLY in slots already allowed an image (variant
// lead/thumb) — a text-only row still renders nothing (GLOBAL RULE A: no fallback tile in a text row).
function sourceMark(name) {
  const words = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return '';
  const letters = words.length > 1 ? words[0][0] + words[1][0] : words[0].slice(0, 2);
  return letters.toUpperCase();
}

export function SourceImage({ src, alt = '', variant = 'row', className = '', source = '', cat = '' }) {
  const usable = hasUsableImage(src);
  const [failed, setFailed] = useState(!usable);
  useEffect(() => { setFailed(!usable); }, [src]); // eslint-disable-line react-hooks/exhaustive-deps
  const onLoad = e => { if (!e.currentTarget.naturalWidth) setFailed(true); };
  if (failed) {
    if (variant === 'row') return null; // text-only row — caller omits the column, no blank indent
    // AL9: a DESIGNED fallback — the publisher's mark on a category-tinted token field, never a
    // blank --navy block. The tile sits only in a slot already allowed an image (lead/thumb).
    // The lead/hero slot keeps a DARK field (the caller draws a white headline over it — O7
    // contrast). Thumbs get the light, designed publisher-mark tile.
    const mark = sourceMark(source);
    const kind = variant === 'lead' ? 'src-img-ph--lead' : 'src-img-ph--thumb';
    return (
      <div className={`src-img-ph ${kind} ${className}`} data-cat={cat || undefined} role="img" aria-label={source ? `${source} (no image)` : undefined}>
        {mark && variant !== 'lead' && <span className="src-img-ph-mark">{mark}</span>}
      </div>
    );
  }
  return <img className={`src-img ${className}`} src={src} alt={alt} loading="lazy" decoding="async"
    referrerPolicy={imgReferrerPolicy(src)} onError={() => setFailed(true)} onLoad={onLoad}/>;
}
