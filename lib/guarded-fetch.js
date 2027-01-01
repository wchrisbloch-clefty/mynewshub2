// AO1 — a server-side fetch that is SSRF-safe on every redirect hop AND bounded in body size, for
// the /api/feed proxy (single GET + 12-feed batch). Manual redirect loop re-runs isSafeHttpUrl on
// each hop (a public feed that 302s to a private/metadata/NAT64 address is refused), and the body
// is streamed with a hard byte cap so N parallel fetches cannot exhaust memory. Injectable fetch
// for tests. Returns { ok:true, text, status } or { ok:false, status, err }.
import { isSafeHttpUrl } from './url-guard.js';

export const MAX_FEED_BYTES = 2_000_000;   // 2 MB
export const MAX_FEED_REDIRECTS = 5;
export const BODY_GUARD = true; // R179

// Read a response body with a hard cap. Works on a real Response (ReadableStream body) and on a
// test mock that only implements text(). A server can lie about Content-Length, so we ALSO count
// bytes as they stream and stop at the cap.
// AR2: `truncate` — for feeds, a body over the cap is READ UP TO the cap and returned with
// truncated:true (the feed parser only matches complete <item>/<entry> blocks, so a half item at
// the cut is dropped and the newest items still parse) instead of failing the whole feed. Default
// false keeps the old {tooLarge:true} for every other caller (e.g. extract's 100 KB head fetch).
// AR2: `truncate` — read up to the cap and return truncated:true instead of failing a large body.
// T5: `stopAt` (e.g. "</head>") — for og:image enrichment, stream only until the marker is seen OR
// the cap is hit (whichever first), then stop. A 3 MB article page whose og:image is in the <head>
// no longer fails as "too-large": we read ~the head, parse it, and never pull the whole page.
async function readCapped(resp, maxBytes, truncate = false, stopAt = null) {
  const soft = truncate || !!stopAt; // never hard-fail a large body in these modes
  const cl = Number(resp.headers && resp.headers.get && resp.headers.get('content-length'));
  if (Number.isFinite(cl) && cl > maxBytes && !soft) return { tooLarge: true };
  const cut = (text) => { // apply stopAt to an already-read string
    if (stopAt) { const i = text.indexOf(stopAt); if (i !== -1) return { text: text.slice(0, i + stopAt.length), truncated: true }; }
    return null;
  };
  const reader = resp.body && typeof resp.body.getReader === 'function' ? resp.body.getReader() : null;
  if (!reader) {
    const t = typeof resp.text === 'function' ? await resp.text() : '';
    const c = cut(t); if (c) return c;
    if (t.length > maxBytes) return soft ? { text: t.slice(0, maxBytes), truncated: true } : { tooLarge: true };
    return { text: t };
  }
  const dec = new TextDecoder();
  let received = 0, out = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    received += value ? value.length : 0;
    if (received > maxBytes) {
      if (soft) { const room = value ? value.length - (received - maxBytes) : 0; if (room > 0) out += dec.decode(value.subarray(0, room)); try { await reader.cancel(); } catch { /* */ } const c = cut(out); return c || { text: out, truncated: true }; }
      try { await reader.cancel(); } catch { /* */ } return { tooLarge: true };
    }
    out += dec.decode(value, { stream: true });
    const c = cut(out); if (c) { try { await reader.cancel(); } catch { /* */ } return c; } // T5: stop at </head>
  }
  out += dec.decode();
  return { text: out };
}

export async function fetchTextGuarded(target, { fetchImpl = fetch, headers = {}, timeoutMs = 9000, maxRedirects = MAX_FEED_REDIRECTS, maxBytes = MAX_FEED_BYTES, signal, truncate = false, stopAt = null } = {}) {
  let current = target;
  for (let i = 0; i <= maxRedirects; i++) {
    if (!isSafeHttpUrl(current)) return { ok: false, status: 0, err: 'blocked' };
    let resp;
    const ac = signal ? null : (typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(timeoutMs) : undefined);
    try { resp = await fetchImpl(current, { headers, redirect: 'manual', signal: signal || ac }); }
    catch (e) { return { ok: false, status: 0, err: e && e.name === 'TimeoutError' ? 'timeout' : 'network' }; }
    const s = resp.status;
    const loc = resp.headers && resp.headers.get ? resp.headers.get('location') : null;
    if (s >= 300 && s < 400 && loc != null) {
      if (i === maxRedirects) return { ok: false, status: s, err: 'too-many-redirects' };
      let next; try { next = new URL(loc, current).toString(); } catch { return { ok: false, status: s, err: 'bad-redirect' }; }
      current = next; continue;
    }
    if (!resp.ok) return { ok: false, status: s, err: `HTTP ${s}` };
    // R179: a site can answer and then break off ("terminated") while the body is read. That costs this one address, never the batch it came in.
    let r; try { r = await readCapped(resp, maxBytes, truncate, stopAt); } catch (e) { if (!BODY_GUARD) throw e; return { ok: false, status: s, err: e && e.name === 'TimeoutError' ? 'timeout' : 'cut-off' }; }
    if (r.tooLarge) return { ok: false, status: s, err: 'too-large' };
    return { ok: true, status: s, text: r.text, truncated: r.truncated || undefined };
  }
  return { ok: false, status: 0, err: 'too-many-redirects' };
}
