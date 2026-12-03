// ADD-7.4: ONE trustworthy-date helper for every module. Two real bugs this fixes:
//  (1) "3y ago" / "55y ago" on a live news card — a feed with a missing, epoch-0, or misparsed
//      pubDate. relTime() never emits a year-scale age: anything ≥ ~13 months reads as untrusted
//      (empty), and a future date never shows "in 3h".
//  (2) stale/garbage items leaking into TIME-SENSITIVE bands (Breaking, Top now, Right now, State
//      of Play, Also moving). freshMs() returns a usable epoch ms ONLY when the date is plausible
//      for a news item; those bands drop items whose freshMs is NaN.

const HOUR = 3600e3, DAY = 86400e3;

// Plausible-news timestamp, or NaN. Future by >1h, or older than `maxAgeDays`, is untrusted.
// Default window 400d catches epoch-0 (1970) and clearly-misdated feeds without touching real news.
export function freshMs(d, { now = Date.now(), maxAgeDays = 400 } = {}) {
  const t = d ? new Date(d).getTime() : NaN;
  if (!Number.isFinite(t)) return NaN;
  const age = now - t;
  if (age < -HOUR) return NaN;            // in the future (allow 1h clock skew)
  if (age > maxAgeDays * DAY) return NaN; // implausibly old → almost always a bad date
  return t;
}

// Is this item fresh enough for a time-sensitive band? `withinH` hours (default 48).
export function isFresh(d, { now = Date.now(), withinH = 48 } = {}) {
  const t = freshMs(d, { now });
  return Number.isFinite(t) && (now - t) <= withinH * HOUR;
}

// ONE relative-age string. Never a year-scale age (the "3y ago" bug) and never a future age.
// Returns '' when the date is missing, in the future, or implausibly old — callers render nothing.
export function relTime(d, { now = Date.now() } = {}) {
  if (!d) return '';
  const t = new Date(d).getTime();
  if (!Number.isFinite(t)) return '';
  const diff = Math.floor((now - t) / 1000);
  if (diff < -600) return '';                              // >10min in the future → hide, don't show "in 3h"
  if (diff < 45) return 'Just now';                        // within ±10min (clock skew) → "Just now"
  if (diff < 3600) return `${Math.max(1, Math.floor(diff/60))}m ago`;
  if (diff < 86400) return `${Math.floor(diff/3600)}h ago`;
  if (diff < 604800) return `${Math.floor(diff/86400)}d ago`;
  if (diff < 2592000) return `${Math.floor(diff/604800)}w ago`;
  if (diff < 34560000) return `${Math.floor(diff/2592000)}mo ago`; // up to ~13mo reads as "Nmo ago"
  return '';                                                // ≥ ~13mo → untrusted date, show nothing
}
