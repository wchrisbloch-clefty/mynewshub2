// AJ5: Supabase env resolution + the unsafe-VITE rule. No value, length or prefix must ever leak;
// these tests assert only booleans / variable NAMES / usability.
import { resolveSupabaseEnv, supabaseServerConfig, supabaseDebugStatus } from '../../lib/supabase-env.js';

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const SECRET = 'sk_service_role_SHOULD_NEVER_APPEAR';

// --- URL resolution ---
ok(resolveSupabaseEnv({ SUPABASE_URL: 'https://x.supabase.co' }).urlVar === 'SUPABASE_URL', 'SUPABASE_URL matched');
ok(resolveSupabaseEnv({ VITE_SUPABASE_URL: 'https://x.supabase.co' }).urlVar === 'VITE_SUPABASE_URL', 'VITE_SUPABASE_URL matched (url is not secret)');
ok(resolveSupabaseEnv({ SUPABASE_URL: 'https://x/' }).url === 'https://x', 'trailing slash stripped');
ok(resolveSupabaseEnv({}).urlPresent === false, 'no url → urlPresent false');

// --- server key resolution: both accepted names ---
ok(resolveSupabaseEnv({ SUPABASE_SERVICE_KEY: SECRET }).serverKeyVar === 'SUPABASE_SERVICE_KEY', 'SUPABASE_SERVICE_KEY matched');
ok(resolveSupabaseEnv({ SUPABASE_SERVICE_ROLE_KEY: SECRET }).serverKeyVar === 'SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_SERVICE_ROLE_KEY matched');
ok(resolveSupabaseEnv({ SUPABASE_SERVICE_KEY: SECRET }).key === SECRET, 'usable key returned to caller');

// --- anon / publishable keys are NEVER a server key ---
ok(resolveSupabaseEnv({ SUPABASE_ANON_KEY: 'anon', VITE_SUPABASE_ANON_KEY: 'anon' }).serverKeyPresent === false, 'anon keys → no server key');
ok(supabaseServerConfig({ SUPABASE_URL: 'https://x', SUPABASE_ANON_KEY: 'anon' }) === null, 'url + anon only → no persistent config');

// --- unsafe VITE rule: a service key only under a VITE_ name is public → not used, flagged ---
{
  const r = resolveSupabaseEnv({ SUPABASE_URL: 'https://x', VITE_SUPABASE_SERVICE_KEY: SECRET });
  ok(r.serverKeyUnsafe === true, 'VITE_-only service key → serverKeyUnsafe');
  ok(r.serverKeyPresent === false && r.key === null, 'unsafe VITE key is NOT used');
  ok(supabaseServerConfig({ SUPABASE_URL: 'https://x', VITE_SUPABASE_SERVICE_KEY: SECRET }) === null, 'unsafe VITE key → in-memory (null config)');
}
{
  // a SAFE server key present alongside a VITE one is fine (not unsafe — a real server key exists)
  const r = resolveSupabaseEnv({ SUPABASE_URL: 'https://x', SUPABASE_SERVICE_KEY: SECRET, VITE_SUPABASE_SERVICE_ROLE_KEY: SECRET });
  ok(r.serverKeyUnsafe === false && r.serverKeyPresent === true, 'safe key present → not flagged unsafe');
}

// --- debug status: budgetMode + reasons, and NO secret leakage ---
{
  const persistent = supabaseDebugStatus({ SUPABASE_URL: 'https://x', SUPABASE_SERVICE_ROLE_KEY: SECRET });
  ok(persistent.budgetMode === 'persistent', 'url + safe key → persistent');
  ok(persistent.persistent === true && persistent.fix === null, 'persistent flag true, no fix needed');
  ok(persistent.serverKeyVar === 'SUPABASE_SERVICE_ROLE_KEY', 'debug names the matched var');
  const unsafe = supabaseDebugStatus({ SUPABASE_URL: 'https://x', VITE_SUPABASE_SERVICE_KEY: SECRET });
  ok(/in-memory/.test(unsafe.budgetMode) && unsafe.serverKeyUnsafe === true, 'VITE-only → in-memory + unsafe flag');
  const nokey = supabaseDebugStatus({ SUPABASE_URL: 'https://x' });
  ok(/in-memory/.test(nokey.budgetMode) && /no server key/.test(nokey.budgetMode), 'no key → in-memory (reason)');
  const nourl = supabaseDebugStatus({ SUPABASE_SERVICE_KEY: SECRET });
  ok(/no SUPABASE_URL/.test(nourl.budgetMode), 'key but no url → reason names url');
  // AL4: CB's exact case — the fix must say, in plain words, to add SUPABASE_URL.
  ok(nourl.persistent === false, 'key-but-no-url is not persistent');
  ok(/add SUPABASE_URL/.test(nourl.fix) && /not a secret/i.test(nourl.fix), 'fix tells CB to add SUPABASE_URL (not a secret)');
  ok(/add SUPABASE_SERVICE_KEY/.test(nokey.fix), 'no-key fix names the service key var');
  // the SECRET value must not appear anywhere in the report objects
  const blob = JSON.stringify([persistent, unsafe, nokey, nourl]);
  ok(!blob.includes(SECRET), 'NO secret value appears in any debug status object');
}

console.log(`\nSUPABASE-ENV — ${fail} failures, ${pass} passed`);
console.log(fail === 0 ? 'ALL PASS' : 'FAILURES ABOVE');
process.exit(fail ? 1 : 0);
