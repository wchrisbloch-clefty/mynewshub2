// ADD-8 review (2): SSRF guard. Only http/https, ≤2000 chars, no internal/metadata hosts; redirects
// re-checked and capped at 5.
import { isSafeHttpUrl, safeFetch, MAX_URL_LEN } from '../../lib/url-guard.js';

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };

// --- scheme ---
ok(isSafeHttpUrl('https://apnews.com/article/x') === true, 'https public → safe');
ok(isSafeHttpUrl('http://example.com/a') === true, 'http public → safe');
ok(isSafeHttpUrl('file:///etc/passwd') === false, 'file: → blocked');
ok(isSafeHttpUrl('ftp://example.com') === false, 'ftp: → blocked');
ok(isSafeHttpUrl('gopher://x') === false, 'gopher: → blocked');
ok(isSafeHttpUrl('javascript:alert(1)') === false, 'javascript: → blocked');

// --- length ---
ok(isSafeHttpUrl('https://e.com/' + 'a'.repeat(MAX_URL_LEN)) === false, 'over 2000 chars → blocked');
ok(isSafeHttpUrl('https://e.com/' + 'a'.repeat(100)) === true, 'normal length → safe');

// --- metadata + localhost + private + link-local ---
for (const [u, why] of [
  ['http://169.254.169.254/latest/meta-data/', 'AWS/GCP metadata IP'],
  ['http://metadata.google.internal/computeMetadata/v1/', 'GCP metadata host'],
  ['http://localhost:8080/', 'localhost'],
  ['http://LOCALHOST/', 'localhost uppercase'],
  ['http://admin.localhost/', '*.localhost'],
  ['http://127.0.0.1/', 'loopback'],
  ['http://127.5.5.5/', '127/8 loopback range'],
  ['http://0.0.0.0/', '0.0.0.0'],
  ['http://10.0.0.5/', '10/8 private'],
  ['http://172.16.0.1/', '172.16/12 private'],
  ['http://172.31.255.255/', '172.31 private'],
  ['http://192.168.1.1/', '192.168/16 private'],
  ['http://100.64.0.1/', 'CGNAT 100.64/10'],
  ['http://[::1]/', 'IPv6 loopback'],
  ['http://[fe80::1]/', 'IPv6 link-local'],
  ['http://[fd00::1]/', 'IPv6 unique-local'],
  ['http://router.local/', '.local'],
  ['http://db.internal/', '.internal'],
]) ok(isSafeHttpUrl(u) === false, `${why} → blocked`);

// public IPs/hosts that must stay allowed
ok(isSafeHttpUrl('http://172.15.0.1/') === true, '172.15 (outside private) → safe');
ok(isSafeHttpUrl('http://8.8.8.8/') === true, 'public IP → safe');
ok(isSafeHttpUrl('https://www.reuters.com/world/') === true, 'reuters → safe');

// --- IPv4-mapped IPv6 bypass (new URL() normalizes dotted → hex, e.g. [::ffff:a9fe:a9fe]) ---
ok(isSafeHttpUrl('http://[::ffff:127.0.0.1]/') === false, '::ffff:127.0.0.1 (loopback) → blocked');
ok(isSafeHttpUrl('http://[::ffff:169.254.169.254]/') === false, '::ffff:169.254.169.254 (metadata) → blocked');
ok(isSafeHttpUrl('http://[::ffff:a9fe:a9fe]/') === false, '::ffff:a9fe:a9fe (hex metadata) → blocked');
ok(isSafeHttpUrl('http://[::ffff:a00:1]/') === false, '::ffff:a00:1 (= 10.0.0.1 private) → blocked');
ok(isSafeHttpUrl('http://[::ffff:c0a8:1]/') === false, '::ffff:c0a8:1 (= 192.168.0.1 private) → blocked');
ok(isSafeHttpUrl('http://[::ffff:7f00:1]/') === false, '::ffff:7f00:1 (= 127.0.0.1 loopback) → blocked');
// a PUBLIC mapped address must stay allowed
ok(isSafeHttpUrl('http://[::ffff:808:808]/') === true, '::ffff:808:808 (= 8.8.8.8 public) → safe');

// --- AL8: NAT64 (64:ff9b::/96) — new URL() normalizes the dotted IPv4 to a hex pair ---
ok(isSafeHttpUrl('http://[64:ff9b::a9fe:a9fe]/') === false, '64:ff9b::a9fe:a9fe (= 169.254.169.254 metadata) → blocked');
ok(isSafeHttpUrl('http://[64:ff9b::169.254.169.254]/') === false, '64:ff9b::169.254.169.254 (dotted → metadata) → blocked');
ok(isSafeHttpUrl('http://[64:ff9b::7f00:1]/') === false, '64:ff9b::7f00:1 (= 127.0.0.1 loopback) → blocked');
ok(isSafeHttpUrl('http://[64:ff9b:0:0:0:0:a9fe:a9fe]/') === false, '64:ff9b:0:0:0:0:a9fe:a9fe (expanded → metadata) → blocked');
ok(isSafeHttpUrl('http://[64:ff9b::c0a8:1]/') === false, '64:ff9b::c0a8:1 (= 192.168.0.1 private) → blocked');
// a PUBLIC NAT64 embed must stay allowed
ok(isSafeHttpUrl('http://[64:ff9b::808:808]/') === true, '64:ff9b::808:808 (= 8.8.8.8 public) → safe');

// --- safeFetch: validates start + each redirect hop, caps at 5 ---
const mkResp = (status, location) => ({ status, headers: { get: k => (k.toLowerCase()==='location' ? location : (k.toLowerCase()==='content-type'?'text/html':null)) }, text: async () => 'ok' });
await (async () => {
  // a public page that 302s to the metadata IP must be blocked
  const fetchImpl = async (u) => u.includes('evil.com') ? mkResp(302, 'http://169.254.169.254/') : mkResp(200, null);
  let blocked = false;
  try { await safeFetch('https://evil.com/x', { fetchImpl }); } catch (e) { blocked = e.code === 'blocked-url'; }
  ok(blocked, 'redirect to metadata IP → blocked-url');
})();
await (async () => {
  // a normal single redirect to another public page is followed
  const fetchImpl = async (u) => u.includes('/old') ? mkResp(301, 'https://site.com/new') : mkResp(200, null);
  const r = await safeFetch('https://site.com/old', { fetchImpl });
  ok(r.status === 200 && r.url === 'https://site.com/new', 'public→public redirect followed, final url tracked');
})();
await (async () => {
  // an infinite redirect loop is capped
  const fetchImpl = async () => mkResp(302, 'https://loop.com/again');
  let capped = false;
  try { await safeFetch('https://loop.com/again', { fetchImpl }); } catch (e) { capped = e.code === 'too-many-redirects'; }
  ok(capped, 'redirect loop → too-many-redirects (capped at 5)');
})();
await (async () => {
  // a public page that 302s to an IPv4-mapped IPv6 metadata address must be blocked
  const fetchImpl = async (u) => u.includes('evil.com') ? mkResp(302, 'http://[::ffff:a9fe:a9fe]/') : mkResp(200, null);
  let blocked = false;
  try { await safeFetch('https://evil.com/x', { fetchImpl }); } catch (e) { blocked = e.code === 'blocked-url'; }
  ok(blocked, 'redirect to ::ffff:a9fe:a9fe (mapped metadata) → blocked-url');
})();

console.log(`\nURL-GUARD — ${fail} failures, ${pass} passed`);
console.log(fail === 0 ? 'ALL PASS' : 'FAILURES ABOVE');
process.exit(fail ? 1 : 0);
