// AJ5: ONE place that resolves the Supabase URL + SERVER key from the environment, with the safety
// rules the whole app depends on. Returns booleans/names only — NEVER a key value, length or prefix.
//
// Rules:
//  - URL: SUPABASE_URL or VITE_SUPABASE_URL (either is fine; the URL is not a secret).
//  - SERVER key (for writes to RLS-closed tables): SUPABASE_SERVICE_KEY or SUPABASE_SERVICE_ROLE_KEY.
//    NEVER the anon / publishable key — those cannot read or write an RLS-closed table, and a counter
//    the browser can forge is worse than no counter.
//  - A `VITE_`-prefixed variable is shipped to every browser. If a service key is found ONLY under a
//    VITE_ name, it is PUBLIC and must not be used as a server key → serverKeyUnsafe:true, no key.

const SERVER_KEY_VARS = ['SUPABASE_SERVICE_KEY', 'SUPABASE_SERVICE_ROLE_KEY'];
const URL_VARS = ['SUPABASE_URL', 'VITE_SUPABASE_URL'];
// VITE_-prefixed service-key names that people sometimes set by mistake — detected ONLY to warn.
const UNSAFE_SERVER_KEY_VARS = ['VITE_SUPABASE_SERVICE_KEY', 'VITE_SUPABASE_SERVICE_ROLE_KEY'];

const present = (env, name) => typeof env[name] === 'string' && env[name].trim() !== '';

/**
 * Resolve Supabase server config from an env object (defaults to process.env).
 * Returns { url, key, urlPresent, urlVar, serverKeyPresent, serverKeyVar, serverKeyUnsafe }.
 * `url`/`key` are the usable values for a caller; everything else is report-safe metadata (no secrets).
 */
export function resolveSupabaseEnv(env = (typeof process !== 'undefined' ? process.env : {}) || {}) {
  const urlVar = URL_VARS.find(n => present(env, n)) || null;
  const url = urlVar ? env[urlVar].replace(/\/$/, '') : null;

  const serverKeyVar = SERVER_KEY_VARS.find(n => present(env, n)) || null;
  const key = serverKeyVar ? env[serverKeyVar] : null;

  // A service key found ONLY under a VITE_ name is public → unsafe to use as a server key.
  const unsafeVar = UNSAFE_SERVER_KEY_VARS.find(n => present(env, n)) || null;
  const serverKeyUnsafe = !serverKeyVar && !!unsafeVar;

  return {
    url: key ? url : url, // url is not a secret; return it regardless
    key, // null unless a SAFE (non-VITE) server key was found
    urlPresent: !!urlVar,
    urlVar,
    serverKeyPresent: !!serverKeyVar,
    serverKeyVar,
    serverKeyUnsafe,
    unsafeVar: serverKeyUnsafe ? unsafeVar : null,
  };
}

/** Server config for a persistent REST caller, or null when no SAFE server key is configured. */
export function supabaseServerConfig(env) {
  const r = resolveSupabaseEnv(env);
  return (r.url && r.key) ? { url: r.url, key: r.key } : null;
}

/** Report-safe Supabase status for the ?debug=1 block. Booleans + matched variable NAMES only. */
export function supabaseDebugStatus(env) {
  const r = resolveSupabaseEnv(env);
  let budgetMode, reason, fix = null, persistent = false;
  if (r.url && r.key) { budgetMode = 'persistent'; persistent = true; }
  else if (r.serverKeyUnsafe) { budgetMode = 'in-memory'; reason = 'service key only under a public VITE_ name'; fix = 'move the service key off the VITE_ name (a VITE_ value is public) and set SUPABASE_SERVICE_KEY'; }
  else if (!r.serverKeyPresent) { budgetMode = 'in-memory'; reason = 'no server key'; fix = 'add SUPABASE_SERVICE_KEY (or SUPABASE_SERVICE_ROLE_KEY) in Vercel'; }
  // AL4: CB's exact case — the key is fine, only the URL variable is missing. Say so in plain words.
  else if (!r.urlPresent) { budgetMode = 'in-memory'; reason = 'no SUPABASE_URL'; fix = 'add SUPABASE_URL in Vercel (it is NOT a secret) — the service key is already set; this one variable flips the budget to persistent'; }
  else { budgetMode = 'in-memory'; reason = 'unconfigured'; fix = 'add SUPABASE_URL and SUPABASE_SERVICE_KEY in Vercel'; }
  return {
    urlPresent: r.urlPresent,
    urlVar: r.urlVar,
    serverKeyPresent: r.serverKeyPresent,
    serverKeyVar: r.serverKeyVar,
    serverKeyUnsafe: r.serverKeyUnsafe,
    persistent,
    budgetMode: reason ? `${budgetMode} (${reason})` : budgetMode,
    fix,
  };
}
