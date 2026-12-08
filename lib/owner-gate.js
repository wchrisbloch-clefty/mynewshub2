// AP1 — owner gate for the SmartBrief read path.
//
// `mode=newsletters` on /api/discover serves CB's subscriber-only inbox (real headlines and
// blurbs from newsletters he pays for), so it must never answer an unauthenticated caller.
// Every request is checked here: the `x-newshub-owner` header must equal env NEWSHUB_OWNER_TOKEN.
//
// Design notes:
//  - Constant-time compare. Both sides are SHA-256-digested first, so the comparison runs over
//    two fixed 32-byte buffers — it leaks neither the token's value nor its length via timing.
//  - Any miss (env unset, header absent, mismatch) returns false with NO hint which part failed;
//    the caller turns every false into the same `{newsletters: []}` 200.
//  - The token value is never logged or echoed anywhere.
import crypto from 'crypto';

const digest = (s) => crypto.createHash('sha256').update(String(s)).digest();

export function ownerOk(headers = {}, env = (typeof process !== 'undefined' ? process.env : {})) {
  const expected = env && env.NEWSHUB_OWNER_TOKEN;
  if (!expected) return false;                       // env not configured → always closed
  const got = headers && headers['x-newshub-owner']; // Node lowercases request header names
  if (!got) return false;                            // header absent
  try { return crypto.timingSafeEqual(digest(got), digest(expected)); }
  catch { return false; }
}
