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

// R13: the hero the reader SEES — the first visible element stamped data-card-tier="lead" (Home TOH
// hero, category hero, Sports .sports-hero, phone snap lead). Falls back to the legacy selectors.
// `doc` is any object with querySelectorAll (a DOM document in the overlay, a stub in tests).
export function paintedHero(doc) {
  const vis = (e) => { try { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; } catch { return true; } };
  const leads = [...doc.querySelectorAll('[data-card-tier="lead"]')].filter(vis);
  if (leads.length) {
    const el = leads[0];
    // a wrapper (MobileHome's .mh-lead) stamps the tier; its SnapshotCard carries the data-img-*
    if (!el.hasAttribute('data-img-src') && el.querySelector) { const inner = el.querySelector('[data-img-src]'); if (inner) return inner; }
    return el;
  }
  return doc.querySelector('.toh-card-lead[data-img-src], .snap-lead[data-img-src], .mh-lead .snap-card[data-img-src]') || null;
}
// 'none' (no hero) | 'photo' (an image is painted) | 'generic' (a text hero / no painted image).
export function heroKindOf(el, painted) {
  if (!el) return 'none';
  if (el.classList && (el.classList.contains('toh-card-noimg') || el.classList.contains('sports-hero-noimg'))) return 'generic';
  return painted(el) ? 'photo' : 'generic';
}
