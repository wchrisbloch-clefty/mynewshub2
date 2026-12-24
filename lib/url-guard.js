// ADD-8 review (2): SSRF guard for the extract endpoint. The endpoint fetches an arbitrary
// caller-supplied URL, so it must refuse to be pointed at the cloud metadata service or the internal
// network. Rules: http/https only; URL ≤ 2000 chars; host is not localhost / a private, loopback,
// link-local or metadata address; and every redirect hop is re-checked (a public URL that 302s to
// 169.254.169.254 is blocked). Redirects are capped at 5.

import { neverFetch } from './link-kind.js';

export const MAX_URL_LEN = 2000;
export const MAX_REDIRECTS = 5;

const IPV4_RE = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;

function ipv4Blocked(host) {
  const m = IPV4_RE.exec(host);
  if (!m) return false;
  const o = m.slice(1).map(Number);
  if (o.some(n => n > 255)) return true; // malformed → block
  const [a, b] = o;
  if (a === 0) return true;                         // 0.0.0.0/8
  if (a === 10) return true;                        // 10/8 private
  if (a === 127) return true;                       // loopback
  if (a === 169 && b === 254) return true;          // link-local + 169.254.169.254 metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16/12 private
  if (a === 192 && b === 168) return true;          // 192.168/16 private
  if (a === 100 && b >= 64 && b <= 127) return true;// 100.64/10 CGNAT
  if (a >= 224) return true;                        // multicast / reserved
  return false;
}

const hexPairToIpv4 = (x, y) => { const a = parseInt(x, 16), b = parseInt(y, 16); return `${(a >> 8) & 255}.${a & 255}.${(b >> 8) & 255}.${b & 255}`; };

// The embedded IPv4 of an IPv4-mapped / IPv4-compatible IPv6 address, or null. new URL() normalizes
// http://[::ffff:169.254.169.254]/ to the HEX form "::ffff:a9fe:a9fe", so a dotted-tail-only check is
// bypassed — we handle the hex pair (::ffff:XXXX:YYYY, ::XXXX:YYYY, 0:0:0:0:0:ffff:XXXX:YYYY) and the
// dotted spellings. `host` is lowercased with brackets already stripped.
function mappedIpv4(host) {
  let m;
  if ((m = host.match(/^(?:::|0:0:0:0:0:)(?:ffff:)?((?:\d{1,3}\.){3}\d{1,3})$/))) return m[1];           // dotted tail
  if ((m = host.match(/^(?:::|0:0:0:0:0:)(?:ffff:)?([0-9a-f]{1,4}):([0-9a-f]{1,4})$/))) return hexPairToIpv4(m[1], m[2]); // hex pair tail
  return null;
}

// AL8: NAT64 (64:ff9b::/96) embeds the IPv4 in the last 32 bits, so http://[64:ff9b::a9fe:a9fe]/
// reaches 169.254.169.254 (cloud metadata). new URL() normalizes the dotted form to the hex pair
// (verified), so match 64:ff9b:: + a hex pair (or a raw dotted tail) and decode the embedded IPv4.
function nat64Ipv4(host) {
  let m;
  if ((m = host.match(/^64:ff9b::((?:\d{1,3}\.){3}\d{1,3})$/))) return m[1];                       // dotted tail (raw)
  if ((m = host.match(/^64:ff9b::([0-9a-f]{1,4}):([0-9a-f]{1,4})$/))) return hexPairToIpv4(m[1], m[2]); // hex pair tail
  return null;
}

function hostBlocked(host) {
  host = String(host || '').toLowerCase().replace(/\.$/, '');
  if (!host) return true;
  // bracketed or bare IPv6
  if (host.startsWith('[')) host = host.slice(1, -1);
  if (host === 'localhost' || host.endsWith('.localhost')) return true;
  if (/\.(local|internal|lan|home|corp|intranet)$/.test(host)) return true;
  if (host === 'metadata.google.internal' || host === 'metadata') return true;
  // IPv6 loopback / link-local / unique-local
  if (host === '::1' || host === '::' ) return true;
  if (/^fe80:/i.test(host) || /^fc[0-9a-f][0-9a-f]:/i.test(host) || /^fd[0-9a-f][0-9a-f]:/i.test(host)) return true;
  // IPv4-mapped / IPv4-compatible IPv6 — resolve the embedded IPv4 and apply the IPv4 rules, so
  // ::ffff:169.254.169.254 (normalized to ::ffff:a9fe:a9fe) and ::ffff:127.0.0.1 can't slip through.
  const mapped = mappedIpv4(host);
  if (mapped && ipv4Blocked(mapped)) return true;
  // AL8: NAT64 — decode the embedded IPv4 and apply the IPv4 rules (metadata/loopback/private).
  const nat = nat64Ipv4(host);
  if (nat && ipv4Blocked(nat)) return true;
  if (ipv4Blocked(host)) return true;
  return false;
}

/** True only for an http(s) URL of safe length pointing at a non-internal host. */
export function isSafeHttpUrl(raw) {
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > MAX_URL_LEN) return false;
  let u;
  try { u = new URL(raw); } catch { return false; }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return false;
  if (hostBlocked(u.hostname)) return false;
  return true;
}

/**
 * fetch() with SSRF-safe manual redirect handling. Validates the start URL and every redirect hop,
 * caps hops at MAX_REDIRECTS, and returns a normal Response. Throws on an unsafe URL/hop (code
 * 'blocked-url'), a redirect loop/limit ('too-many-redirects'), or a missing Location ('bad-redirect').
 * `fetchImpl` is injectable for tests.
 */
export async function safeFetch(url, { fetchImpl = fetch, maxRedirects = MAX_REDIRECTS, ...opts } = {}) {
  let current = url;
  for (let i = 0; i <= maxRedirects; i++) {
    if (!isSafeHttpUrl(current) || neverFetch(current)) { // R106: LinkedIn and Instagram are never opened, not even through a redirect
      const e = new Error('blocked-url'); e.code = 'blocked-url'; throw e; }
    const resp = await fetchImpl(current, { ...opts, redirect: 'manual' });
    const s = resp.status;
    if (s >= 300 && s < 400 && resp.headers && resp.headers.get('location') != null) {
      if (i === maxRedirects) { const e = new Error('too-many-redirects'); e.code = 'too-many-redirects'; throw e; }
      let next;
      try { next = new URL(resp.headers.get('location'), current).toString(); } catch { const e = new Error('bad-redirect'); e.code = 'bad-redirect'; throw e; }
      current = next;
      continue;
    }
    // Non-redirect (or redirect with no Location) → this is the final response.
    try { Object.defineProperty(resp, 'url', { value: current, configurable: true }); } catch { /* url is read-only on some impls */ }
    return resp;
  }
  const e = new Error('too-many-redirects'); e.code = 'too-many-redirects'; throw e;
}
