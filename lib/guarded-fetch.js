// AO1 — a server-side fetch that is SSRF-safe on every redirect hop AND bounded in body size, for
// the /api/feed proxy (single GET + 12-feed batch). Manual redirect loop re-runs isSafeHttpUrl on
// each hop (a public feed that 302s to a private/metadata/NAT64 address is refused), and the body
// is streamed with a hard byte cap so N parallel fetches cannot exhaust memory. Injectable fetch
// for tests. Returns { ok:true, text, status } or { ok:false, status, err }.
import { isSafeHttpUrl } from './url-guard.js';

export const MAX_FEED_BYTES = 2_000_000;   // 2 MB
export const MAX_FEED_REDIRECTS = 5;

// Read a response body with a hard cap. Works on a real Response (ReadableStream body) and on a
// test mock that only implements text(). A server can lie about Content-Length, so we ALSO count
// bytes as they stream and stop at the cap.
async function readCapped(resp, maxBytes) {
  const cl = Number(resp.headers && resp.headers.get && resp.headers.get('content-length'));
  if (Number.isFinite(cl) && cl > maxBytes) return { tooLarge: true };
  const reader = resp.body && typeof resp.body.getReader === 'function' ? resp.body.getReader() : null;
  if (!reader) {
    const t = typeof resp.text === 'function' ? await resp.text() : '';
    if (t.length > maxBytes) return { tooLarge: true };
    return { text: t };
  }
  const dec = new TextDecoder();
  let received = 0, out = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    received += value ? value.length : 0;
    if (received > maxBytes) { try { await reader.cancel(); } catch { /* */ } return { tooLarge: true }; }
    out += dec.decode(value, { stream: true });
  }
  out += dec.decode();
  return { text: out };
}

export async function fetchTextGuarded(target, { fetchImpl = fetch, headers = {}, timeoutMs = 9000, maxRedirects = MAX_FEED_REDIRECTS, maxBytes = MAX_FEED_BYTES, signal } = {}) {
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
    const r = await readCapped(resp, maxBytes);
    if (r.tooLarge) return { ok: false, status: s, err: 'too-large' };
    return { ok: true, status: s, text: r.text };
  }
  return { ok: false, status: 0, err: 'too-many-redirects' };
}
