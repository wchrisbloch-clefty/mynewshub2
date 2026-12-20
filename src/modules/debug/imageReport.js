// R5: pure — the image note + reject accounting derive from the slot verdicts, never contradict them.
const REJECT_VERDICTS = new Set(['generic-card', 'video-url', 'blank-or-404', 'logo-like']);
export function imagesNoteOf(slots, unverifiedSeen) {
  const by = {}; for (const x of slots || []) by[x.verdict] = (by[x.verdict] || 0) + 1;
  const rej = (slots || []).filter((x) => REJECT_VERDICTS.has(x.verdict) || x.replaced);
  const parts = Object.keys(by).sort().map((k) => `${by[k]} ${k}`);
  let note = rej.length
    ? `${rej.length} slot(s) rejected (${rej.map((x) => `${x.slot}: ${x.replaced || x.verdict}${x.replaced ? ' → member image' : ' → text row'}`).join('; ')})`
    : 'no rejected image among these slots';
  if (parts.length) note += ` · verdicts: ${parts.join(', ')}`;
  if (by.empty) note += ' · empty = feed item had no image URL (not an <img src="">)';
  if (unverifiedSeen) note += ' · UNVERIFIED: generic-card shape inferred from URL; not confirmed against a live publisher response in-sandbox';
  return note;
}
export function imageRejectsOf(logged, slots) {
  const list = (logged || []).map((x) => ({ src: x.src, reason: x.reason || 'unknown', w: x.w, h: x.h }));
  for (const x of slots || []) {
    const reason = x.replaced || (REJECT_VERDICTS.has(x.verdict) ? x.verdict : null);
    if (!reason) continue;
    const src = String(x.orig || x.src || '').replace(/…$/, '').slice(0, 120);
    if (!list.some((y) => y.src && src && (y.src.startsWith(src) || src.startsWith(y.src)))) list.push({ src, reason, slot: x.slot });
  }
  const byReason = {}; for (const x of list) byReason[x.reason] = (byReason[x.reason] || 0) + 1;
  return { count: list.length, byReason, samples: list.slice(0, 5) };
}
