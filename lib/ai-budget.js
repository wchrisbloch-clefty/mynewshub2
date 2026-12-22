// lib/ai-budget.js — R11b: a TIME-BUDGETED walk of the summarize cascade (pure, node-testable).
//
// WHY: the Briefing posts `briefing-gen`, the browser gave up at 25 s, and the server walked all six
// providers with per-step timeouts of 10/7/12/12/14/12 s (≈67 s worst case) — so when the first steps
// were 404ing or timing out, the browser had already aborted and never saw which provider failed.
// A budget makes the server answer INSIDE the client's window, with every attempt reported.
//
// Rules (budget = { totalMs, perStepMs, maxAttempts }):
//   • each step's timeout = min(its own cascade timeout, perStepMs, time left in totalMs);
//   • at most `maxAttempts` providers are actually SENT a request — a no-key step costs nothing and
//     does not count;
//   • after a 401/403 (key rejected) the other steps on the SAME env key are skipped (same key, same
//     answer) — reported `skipped-same-key`, not counted;
//   • steps that never ran are still listed (`not-attempted`, with why) so the report shows the whole
//     cascade, never a silent truncation.
// `call(step, timeoutMs)` resolves to the attempt record api/summarize.js already builds
// ({ ok, reason, status, ms, ... }); `now()` is a seam for tests.
// R55: a 404 / not-found is the provider saying "this MODEL is retired" — it never reached a model, so it
// does NOT consume one of the maxAttempts slots and the chain falls through. Retired steps are remembered
// (module state: a warm instance; cleared on cold start) and skipped as 'retired-skip' (not sent, 0 ms).
const _retired = new Set();
export const isRetiredAttempt = (r) => !!r && (r.status === 404 || r.reason === 'not-found' || r.reason === 'model-retired');
export function retiredSteps() { return [..._retired]; }
export function __resetRetired() { _retired.clear(); }
export async function runBudgeted(order, { call, timeouts = {}, envOf = () => '', budget, now = Date.now }) {
  const started = now();
  const attempts = [];
  const deadKeys = new Set();
  let sent = 0;
  for (const step of order) {
    const env = envOf(step);
    if (_retired.has(step)) { attempts.push({ step, ok: false, reason: 'retired-skip', detail: 'model returned 404 earlier (remembered)', ms: 0 }); continue; }
    const left = budget.totalMs - (now() - started);
    if (env && deadKeys.has(env)) { attempts.push({ step, ok: false, reason: 'skipped-same-key', detail: `${env} rejected earlier`, ms: 0 }); continue; }
    if (sent >= budget.maxAttempts) { attempts.push({ step, ok: false, reason: 'not-attempted', detail: `max ${budget.maxAttempts} providers per request`, ms: 0 }); continue; }
    if (left < 1000) { attempts.push({ step, ok: false, reason: 'not-attempted', detail: `budget ${budget.totalMs}ms spent`, ms: 0 }); continue; }
    const timeoutMs = Math.min(timeouts[step] || budget.perStepMs, budget.perStepMs, left);
    const r = await call(step, timeoutMs);
    if (r.reason !== 'no-key' && !isRetiredAttempt(r)) sent++; // R55: a retired model never reached a model
    if (isRetiredAttempt(r)) _retired.add(step);
    if (r.ok) return { winner: r, attempts, totalMs: now() - started };
    if (r.reason === 'http-error' && (r.status === 401 || r.status === 403) && env) deadKeys.add(env);
    attempts.push(r);
  }
  return { winner: null, attempts, totalMs: now() - started };
}
