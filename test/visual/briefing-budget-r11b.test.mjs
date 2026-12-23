// R11b — the Briefing AI summary runs the cascade under a HARD budget (≤20 s total, ≤6 s/provider,
// ≤3 providers sent) and the client waits budget + 2 s. MOCKED: a fake clock for the budget walk and a
// stubbed fetch for the real api/summarize.js handler. Env vars below are DUMMY values set only inside
// this process (names only matter); no real key is read, printed or sent anywhere. Live proof
// (`briefingAi.attempts[]` + `totalMs` on the deployed build) is NEEDS-BOOTH.
import { runBudgeted, __resetRetired } from '../../lib/ai-budget.js'; // R55: retired models are remembered per instance — reset per scenario
import { BRIEFING_BUDGET, CASCADE_ORDER, CASCADE_TIMEOUTS, MODELS } from '../../lib/ai-models.js';
import { readFileSync } from 'node:fs';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const envOf = s => MODELS[s].env;

ok(BRIEFING_BUDGET.totalMs <= 20000 && BRIEFING_BUDGET.perStepMs <= 6000 && BRIEFING_BUDGET.maxAttempts <= 3, 'budget constants: ≤20 s total, ≤6 s per provider, ≤3 providers');
/* moved out of App.jsx in R76 */ const appSrc = readFileSync(new URL('../../src/modules/analyze/summary-client.js', import.meta.url), 'utf8');
const wait = Number((appSrc.match(/const BRIEFING_CLIENT_WAIT_MS = (\d+)/) || [])[1]);
ok(wait >= BRIEFING_BUDGET.totalMs + 2000, `client waits ${wait} ms ≥ budget + 2 s`);
ok(/mode==='briefing-gen'\?BRIEFING_CLIENT_WAIT_MS/.test(appSrc), 'the briefing-gen request uses that wait');

// fake clock: each call advances time by what the provider "took"
const sim = (script) => { let t = 0; const seen = []; return { now: () => t, seen,
  call: async (step, timeoutMs) => { seen.push({ step, timeoutMs }); const s = script[step] || { reason: 'timeout' };
    if (s.reason === 'no-key') return { step, ok: false, reason: 'no-key', ms: 0 };
    const took = s.reason === 'timeout' ? timeoutMs : (s.ms || 300); t += took;
    return { step, ok: !!s.ok, reason: s.ok ? undefined : s.reason, status: s.status, text: s.ok ? 'x' : '', ms: took }; } }; };

// (1) the diagnosed live shape: everything slow → old cascade ≈67 s; budgeted ≤20 s and ≤3 sent.
{ __resetRetired(); const S = sim({}); const r = await runBudgeted(CASCADE_ORDER, { call: S.call, timeouts: CASCADE_TIMEOUTS, envOf, budget: BRIEFING_BUDGET, now: S.now });
  const oldWorst = CASCADE_ORDER.reduce((a, s) => a + CASCADE_TIMEOUTS[s], 0);
  ok(oldWorst > 2 * BRIEFING_BUDGET.totalMs, `unbudgeted worst case ${oldWorst} ms ≫ the ${BRIEFING_BUDGET.totalMs} ms budget (was 67 s with the retired Perplexity step)`);
  ok(r.totalMs <= 20000, `all-timeout: totalMs ${r.totalMs} ≤ 20000`);
  ok(S.seen.length <= 3 && S.seen.every(x => x.timeoutMs <= 6000), `≤3 providers sent, each ≤6 s (${S.seen.map(x => x.step + ':' + x.timeoutMs).join(', ')})`);
  ok(r.attempts.length === CASCADE_ORDER.length && r.attempts.slice(3).every(a => a.reason === 'not-attempted'), 'the rest are listed as not-attempted (no silent truncation)'); }
// (2) retired Groq ids (404) fall through fast; a later provider answers inside the budget.
{ __resetRetired(); const S = sim({ groq: { reason: 'http-error', status: 404 }, groqFast: { reason: 'http-error', status: 404 }, gemini: { ok: true, ms: 2500 } });
  const r = await runBudgeted(CASCADE_ORDER, { call: S.call, timeouts: CASCADE_TIMEOUTS, envOf, budget: BRIEFING_BUDGET, now: S.now });
  ok(r.winner && r.winner.step === 'gemini' && r.attempts.map(a => a.status).join() === '404,404', `404,404 then Gemini answers in ${r.totalMs} ms`); }
// (3) no-key steps cost nothing and do not count toward the 3.
{ __resetRetired(); const S = sim({ groq: { reason: 'no-key' }, groqFast: { reason: 'no-key' }, gemini: { reason: 'http-error', status: 404 }, grok: { reason: 'timeout' }, claude: { ok: true, ms: 1800 } }); // Perplexity removed 2026-12-22 (Sonar chat-completions retired 2026-09-27)
  const r = await runBudgeted(CASCADE_ORDER, { call: S.call, timeouts: CASCADE_TIMEOUTS, envOf, budget: BRIEFING_BUDGET, now: S.now });
  ok(r.winner && r.winner.step === 'claude', `no-key Groq skipped free; a retired 404 is free; Claude answers after Grok times out (${r.totalMs} ms)`); }
// (4) a rejected key (401) skips the other step on the same key.
{ __resetRetired(); const S = sim({ groq: { reason: 'http-error', status: 401 }, gemini: { ok: true } });
  const r = await runBudgeted(CASCADE_ORDER, { call: S.call, timeouts: CASCADE_TIMEOUTS, envOf, budget: BRIEFING_BUDGET, now: S.now });
  ok(r.attempts[1].reason === 'skipped-same-key' && !S.seen.some(x => x.step === 'groqFast'), 'GROQ_API_KEY rejected → groqFast skipped, not sent'); }
// (5) non-briefing modes keep the old unbounded walk (Infinity budget → own timeouts).
{ __resetRetired(); const S = sim({}); await runBudgeted(CASCADE_ORDER, { call: (s, ms) => S.call(s, Number.isFinite(ms) ? ms : CASCADE_TIMEOUTS[s]), timeouts: CASCADE_TIMEOUTS, envOf, budget: { totalMs: Infinity, perStepMs: Infinity, maxAttempts: Infinity }, now: S.now });
  ok(S.seen.length === CASCADE_ORDER.length && CASCADE_ORDER.length === 5, `other modes: the whole ${CASCADE_ORDER.length}-step cascade is walked`); }

// (6) the REAL handler, stubbed fetch: Groq 404 ×2, Gemini 200 → attempts[] (no keys) + totalMs.
for (const s of CASCADE_ORDER) process.env[MODELS[s].env] = 'dummy-test-value';
const orig = globalThis.fetch; const sentTo = [];
globalThis.fetch = async (url, init = {}) => { sentTo.push(String(url).split('?')[0]);
  if (/groq\.com/.test(url)) return { ok: false, status: 404, text: async () => '{"error":{"message":"The model `x` has been decommissioned"}}' };
  if (/googleapis/.test(url)) return { ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text: 'Oil prices climbed as OPEC+ weighed deeper output cuts while the Senate passed the defense bill.\n- OPEC+ meets Sunday\n- Defense bill heads to the House\n- Fed holds rates' }], finishReason: 'STOP' } }] }) };
  return { ok: false, status: 500, text: async () => '' }; };
const { default: handler } = await import('../../api/summarize.js');
const res = { code: 0, h: {}, setHeader(k, v) { this.h[k] = v; }, status(c) { this.code = c; return this; }, json(o) { this.body = o; return this; }, end() { return this; } };
await handler({ method: 'POST', body: { title: 'News Briefing', content: 'prompt', mode: 'briefing-gen' } }, res);
globalThis.fetch = orig;
const b = res.body || {};
ok(res.code === 200 && b.provider === 'Gemini', `handler: 200 from ${b.provider}`);
ok(Array.isArray(b.attempts) && b.attempts.length === 2 && b.attempts.every(a => a.provider && a.model && a.reason === 'http-error' && a.status === 404), `attempts[] = ${JSON.stringify((b.attempts || []).map(a => [a.provider, a.model, a.reason, a.status]))}`);
ok(typeof b.totalMs === 'number', `totalMs present (${b.totalMs} ms)`);
ok(!JSON.stringify(b).includes('dummy-test-value'), 'no key value anywhere in the response body');
console.log(fail ? `\nFAIL (${fail})` : '\nR11b BRIEFING BUDGET: ALL PASS'); process.exit(fail ? 1 : 0);
