// R40 — the Briefing's last AI run, KEPT. The booth saw `briefingAi:{status:"skipped", skipped:{reason:
// "auto-tried:1m-ago"}, attempts:[]}` — the auto try happened but its result was not kept, so which
// provider failed was invisible. lastRun lives in memory + sessionStorage (try/catch) and is shown even
// when the current call is skipped. NEVER keys, tokens or URLs: provider name, model label, status, ms,
// error class only. Provider order and model IDs are unchanged (this only records).
const KEY = 'mnh_briefing_lastRun';
let mem = null;
export function errorClass(a = {}) {
  const st = Number(a.status) || 0; const r = String(a.reason || '').toLowerCase();
  if (st === 429 || /rate|429/.test(r)) return 'rate-limit';
  if (st === 401 || st === 403 || /auth|forbidden/.test(r)) return 'auth';
  if (st === 404 || /not.?found|404|model/.test(r) && st === 404) return 'not-found';
  if (st === 400 || /bad.?request/.test(r)) return 'bad-request';
  if (st >= 500) return 'server';
  if (/timeout|abort/.test(r)) return 'timeout';
  if (/no.?key|missing.?key|not.?configured/.test(r)) return 'no-key';
  if (!st && !r) return null;
  return st >= 200 && st < 300 && !r ? null : (r ? r.replace(/[^a-z0-9-]/g, '').slice(0, 24) : 'error');
}
const SAFE = s => String(s == null ? '' : s).replace(/https?:\/\/\S+/g, '[url]').replace(/\b(sk|pk|rk|key|token|bearer)[-_ ]?[A-Za-z0-9]{8,}\b/gi, '[redacted]').slice(0, 60);
export function makeLastRun({ at = Date.now(), trigger = 'manual', ok = false, totalMs = null, attempts = [], timing = null, retired = [], winner = null } = {}) {
  return { at: new Date(at).toISOString(), trigger: trigger === 'auto' ? 'auto' : 'manual', ok: !!ok, totalMs: Number.isFinite(totalMs) ? totalMs : null,
    attempts: (attempts || []).map(a => ({ provider: SAFE(a.provider), modelLabel: SAFE(a.model || a.modelLabel), status: Number.isFinite(Number(a.status)) ? Number(a.status) : null, ms: Number.isFinite(a.ms) ? a.ms : null, errorClass: a.errorClass ? SAFE(a.errorClass) : errorClass(a), path: a.path ? SAFE(String(a.path).split('?')[0]) : null /* R55: host/path only */ })),
    // R55: where the wall time went (client prep → request round trip → server cascade) + retired models
    timing: timing && typeof timing === 'object' ? { prepMs: timing.prepMs ?? null, prep: timing.prep ? { chunkMs: timing.prep.chunkMs ?? null, sortMs: timing.prep.sortMs ?? null, promptMs: timing.prep.promptMs ?? null, stories: timing.prep.stories ?? null } : null, requestMs: timing.requestMs ?? null, serverMs: timing.serverMs ?? null } : null,
    retired: (retired || []).map(SAFE),
    // R61: the winning provider + model LABEL (never a key) and its finish reason
    winner: winner && winner.provider ? { provider: SAFE(winner.provider), modelLabel: SAFE(winner.model || ''), finishReason: winner.finishReason ? SAFE(winner.finishReason) : null } : null };
}
export function saveLastRun(run) { mem = run; try { sessionStorage.setItem(KEY, JSON.stringify(run)); } catch { /* storage blocked */ } return run; }
export function getLastRun() { if (mem) return mem; try { const v = sessionStorage.getItem(KEY); if (v) mem = JSON.parse(v); } catch { /* */ } return mem; }
export function __resetLastRun() { mem = null; try { sessionStorage.removeItem(KEY); } catch { /* */ } }
