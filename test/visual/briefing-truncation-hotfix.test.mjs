// Hotfix (2026-12-22) — Perplexity removed; Grok = grok-4.3; lowest documented reasoning per provider;
// a cut-off / empty / short answer is a FAILED attempt (errorClass "truncated") that falls through.
// MOCKED: the REAL api/summarize.js handler with a stubbed fetch. Dummy key values set in-process only.
import { MODELS, CASCADE_ORDER, CASCADE_TIMEOUTS, REASONING } from '../../lib/ai-models.js';
import { __resetRetired } from '../../lib/ai-budget.js';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };

ok(!CASCADE_ORDER.includes('perplexity') && !MODELS.perplexity && !('perplexity' in CASCADE_TIMEOUTS), `Perplexity gone from the chain (${CASCADE_ORDER.join(' → ')})`);
ok(CASCADE_ORDER.join() === 'groq,groqFast,gemini,grok,claude', 'provider order otherwise unchanged');
ok(MODELS.grok.id === 'grok-4.3', `Grok step = ${MODELS.grok.id}`);

for (const s of CASCADE_ORDER) process.env[MODELS[s].env] = 'dummy-test-value';
const LONG = 'Oil prices climbed as OPEC+ weighed deeper output cuts while the Senate passed the defense bill.\n- OPEC+ meets Sunday\n- Defense bill heads to the House\n- Fed holds rates';
const bodies = {};
const host = u => /groq\.com/.test(u) ? 'groq' : /googleapis/.test(u) ? 'gemini' : /x\.ai|grok\.com/.test(u) ? 'grok' : /anthropic/.test(u) ? 'claude' : /perplexity/.test(u) ? 'perplexity' : 'other';
const orig = globalThis.fetch;
const { default: handler } = await import('../../api/summarize.js');
const run = async (script) => {
  __resetRetired(); const calls = [];
  globalThis.fetch = async (url, init = {}) => { const h = host(String(url)); const body = JSON.parse(init.body || '{}'); calls.push(h); (bodies[h] = bodies[h] || []).push(body);
    const r = script[h + ':' + calls.filter(x => x === h).length] || script[h];
    if (!r) return { ok: false, status: 500, text: async () => '' };
    if (r.__status) return { ok: false, status: r.__status, text: async () => '{"error":{"message":"model not found"}}' };
    return { ok: true, status: 200, json: async () => r }; };
  const res = { code: 0, h: {}, setHeader(k, v) { this.h[k] = v; }, status(c) { this.code = c; return this; }, json(o) { this.body = o; return this; }, end() { return this; } };
  await handler({ method: 'POST', body: { title: 'News Briefing', content: 'prompt', mode: 'briefing-gen' } }, res);
  globalThis.fetch = orig; return { res, calls };
};
// The 3-provider cost cap (R11b) still applies: a cut-off answer REACHED a model and was billed, so it
// counts; only a retired-model 404 is free (R55). Scenario A stays inside the cap; B uses free 404s to
// reach Grok and Claude.
const notFound = { __status: 404 };
// A) Groq cut off (finish_reason length), Groq-Fast empty → Gemini (3rd model) answers
const A = await run({
  'groq:1': { choices: [{ message: { content: 'Oil prices climbed as OPEC+ weig' }, finish_reason: 'length' }] },
  'groq:2': { choices: [{ message: { content: '' }, finish_reason: 'stop' }] },
  gemini: { candidates: [{ content: { parts: [{ text: LONG }] }, finishReason: 'STOP' }] },
});
const a = A.res.body || {};
ok(A.res.code === 200 && a.provider === 'Gemini', `A: Groq cut off + Groq-Fast empty → falls through to ${a.provider} (${A.calls.join(' → ')})`);
ok((a.attempts || []).filter(x => x.errorClass === 'truncated').length === 2, `A: 2 attempts recorded errorClass "truncated" (${(a.attempts || []).map(x => x.provider + ':' + x.errorClass + (x.detail ? '[' + x.detail + ']' : '')).join(', ')})`);
// B) Groq ×2 + Gemini retired (404, free) → Grok short → Gemini-style MAX_TOKENS covered in C → Claude answers
const B = await run({ groq: notFound, gemini: notFound,
  grok: { choices: [{ message: { content: 'Oil up.' }, finish_reason: 'stop' }] },
  claude: { content: [{ type: 'text', text: LONG }], stop_reason: 'end_turn' } });
const b = B.res.body || {};
ok(B.res.code === 200 && b.provider === 'Claude', `B: Grok too short → falls through to ${b.provider} (${B.calls.join(' → ')})`);
ok((b.attempts || []).some(x => x.provider === 'Grok' && x.errorClass === 'truncated'), 'B: Grok recorded errorClass "truncated"');
ok(!A.calls.includes('perplexity') && !B.calls.includes('perplexity'), 'no request ever goes to Perplexity');
// C) Gemini MAX_TOKENS and Claude max_tokens are cut-offs too
const C = await run({ groq: notFound, gemini: { candidates: [{ content: { parts: [{ text: LONG }] }, finishReason: 'MAX_TOKENS' }] },
  grok: { choices: [{ message: { content: LONG }, finish_reason: 'length' }] }, claude: { content: [{ type: 'text', text: LONG }], stop_reason: 'max_tokens' } });
const cc = C.res.body || {};
ok(!cc.summary && (cc.attempts || []).filter(x => x.errorClass === 'truncated').map(x => x.provider).join() === 'Gemini,Grok,Claude', `C: Gemini MAX_TOKENS, Grok length, Claude max_tokens → all "truncated", no summary served (${(cc.attempts || []).map(x => x.provider + ':' + x.errorClass).join(', ')})`);
// request bodies: each provider's documented lowest reasoning setting
const g = (bodies.groq || [])[0] || {}, gm = (bodies.gemini || [])[0] || {}, gk = (bodies.grok || [])[0] || {}, c = (bodies.claude || [])[0] || {};
ok(g.reasoning_effort === 'low' && g.include_reasoning === false && g.model === 'openai/gpt-oss-120b', `Groq: reasoning_effort "${g.reasoning_effort}", include_reasoning ${g.include_reasoning}`);
ok(((bodies.groq || [])[1] || {}).reasoning_effort === 'low' && ((bodies.groq || [])[1] || {}).model === 'openai/gpt-oss-20b', 'Groq-Fast: reasoning_effort "low"');
ok(gm.generationConfig && gm.generationConfig.thinkingConfig && gm.generationConfig.thinkingConfig.thinkingLevel === 'MINIMAL', `Gemini: generationConfig.thinkingConfig.thinkingLevel "${gm.generationConfig && gm.generationConfig.thinkingConfig && gm.generationConfig.thinkingConfig.thinkingLevel}"`);
ok(gk.reasoning_effort === 'none' && gk.model === 'grok-4.3' && !('stop' in gk) && !('presence_penalty' in gk) && !('frequency_penalty' in gk), `Grok: model ${gk.model}, reasoning_effort "${gk.reasoning_effort}", no stop/penalties (400 on Chat Completions)`);
ok(c.thinking && c.thinking.type === 'disabled' && c.output_config && c.output_config.effort === 'low', 'Claude: thinking disabled, output_config.effort "low"');
ok(g.max_tokens === 700 + 512 && gm.generationConfig.maxOutputTokens === 700 + 512 && gk.max_tokens === 700 && c.max_tokens === 700, `output allowance: +512 where reasoning stays on (Groq ${g.max_tokens}, Gemini ${gm.generationConfig.maxOutputTokens}); Grok ${gk.max_tokens}, Claude ${c.max_tokens}`);
// D) a full, untruncated first answer still wins immediately
const good = await run({ groq: { choices: [{ message: { content: LONG }, finish_reason: 'stop' }] } });
ok(good.res.body && good.res.body.provider === 'Groq' && good.calls.length === 1, 'a complete Groq answer wins on the first call');
ok(![a, b, cc].some(x => JSON.stringify(x).includes('dummy-test-value')), 'no key value anywhere in the response bodies');
ok(Object.keys(REASONING).sort().join() === 'claude,gemini,grok,groq,groqFast', 'every provider in the chain has a documented reasoning setting');
console.log(`\nBRIEFING-TRUNCATION-HOTFIX — ${fail} failure(s)`); console.log(fail ? 'FAIL' : 'ALL PASS'); process.exit(fail ? 1 : 0);
