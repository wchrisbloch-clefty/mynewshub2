// lib/ai-models.js — single source of truth for AI model IDs + prompt version.
//
// WHY THIS FILE EXISTS
// Every model ID used by the summarize cascade used to be an inline string literal
// inside its provider function. When a provider retires or renames a model, that call
// starts returning a non-ok response and the cascade silently falls through to the next
// provider — the summary still appears, so nothing looks broken. This registry makes
// every model ID, and the date it was last confirmed working, visible in one place.
//
// DEBUGGING RULE — READ BEFORE ROTATING A KEY
// A provider returning a non-ok response for a model that worked yesterday is almost
// always a RETIRED OR RENAMED MODEL, not a bad key. Check this registry first:
//   1. Hit /api/health — it makes a real live call per provider. A key problem shows up
//      as 401/403 on every model for that provider; a model problem shows up as
//      404/400 on one model while the provider's other models still answer.
//   2. Only if the failure is 401/403 across the board should you suspect key rotation.
//   3. When you change an ID here, update `confirmed` and leave a one-line note saying why.
//
// `confirmed` = the date this ID was last verified against the provider's current lineup.
// The 2026-08-15 dates come from the repo-wide model audit in commit 0071390 (a static
// audit, not a live call). Update a date to the day /api/health reported `ok` for it.

// `provider` is the user-facing label; both Groq steps deliberately share it (the UI has
// always said "Groq"), so the `model` field is what distinguishes them in reports.
export const MODELS = {
  groq:       { provider: 'Groq',       env: 'GROQ_API_KEY',       api: 'openai',    endpoint: 'https://api.groq.com/openai/v1/chat/completions',           id: 'openai/gpt-oss-120b',     confirmed: '2026-12-22' }, // CHANGED 2026-12-22: llama-3.3-70b-versatile is Enterprise/Contact Sales (404 live) — console.groq.com/docs/models
  groqFast:   { provider: 'Groq',       env: 'GROQ_API_KEY',       api: 'openai',    endpoint: 'https://api.groq.com/openai/v1/chat/completions',           id: 'openai/gpt-oss-20b',      confirmed: '2026-12-22' }, // CHANGED 2026-12-22: llama-3.1-8b-instant is Enterprise/Contact Sales (404 live) — console.groq.com/docs/models
  gemini:     { provider: 'Gemini',     env: 'GOOGLE_AI_KEY',      api: 'gemini',    endpoint: 'https://generativelanguage.googleapis.com/v1beta/models',   id: 'gemini-3.6-flash',        confirmed: '2026-12-22' }, // CHANGED 2026-12-22: gemini-2.5-flash deprecated (404 live) — ai.google.dev/gemini-api/docs/models
  grok:       { provider: 'Grok',       env: 'XAI_API_KEY',        api: 'openai',    endpoint: 'https://api.x.ai/v1/chat/completions',                      id: 'grok-4.3',                confirmed: '2026-12-22' }, // CHANGED 2026-12-22: grok-3-mini retired; CB chose grok-4.3 (docs.grok.com/developers/models/grok-4.3, alias grok-4.3-latest)
  // Perplexity removed 2026-12-22: Sonar chat-completions was retired on 2026-09-27.
  // CHANGED 2026-08-15 (commit 0071390): was `claude-sonnet-4-6`, which is not in the
  // current Anthropic lineup — the last fallback had been dark and nothing reported it.
  claude:     { provider: 'Claude',     env: 'ANTHROPIC_API_KEY',  api: 'anthropic', endpoint: 'https://api.anthropic.com/v1/messages',                     id: 'claude-sonnet-5',         confirmed: '2026-12-22' }, // verified 2026-12-22: current in Anthropic's model list (unchanged)
};

// Models used outside the summarize cascade. Same rule applies: one line, one date.
export const AUX_MODELS = {
  whisper: { provider: 'Groq', env: 'GROQ_API_KEY', api: 'groq-audio', endpoint: 'https://api.groq.com/openai/v1/audio/transcriptions', id: 'whisper-large-v3', confirmed: '2026-08-15' }, // /api/listen audio transcription
};

// Order the summarize cascade tries these in. /api/health probes them in this order too,
// so the health report reads top-to-bottom the way a real request falls through.
export const CASCADE_ORDER = ['groq', 'groqFast', 'gemini', 'grok', 'claude'];

// Per-step timeout budget the summarize cascade allows (ms). Shared with /api/health so a
// provider that is technically reachable but too slow to win the race shows up as slow
// there instead of silently losing every real request.
export const CASCADE_TIMEOUTS = { groq: 10000, groqFast: 7000, gemini: 12000, grok: 12000, claude: 12000 };

// R11b: the Briefing (`briefing-gen`) runs the cascade under a HARD budget (lib/ai-budget.js) so the
// server always answers inside the client's wait: ≤20 s total, ≤6 s per provider, ≤3 providers sent a
// request. The client waits budget + 2 s (BRIEFING_CLIENT_WAIT_MS in src/App.jsx = 22 000).
// Provider ORDER is CB's decision — unchanged here (CASCADE_ORDER above).
export const BRIEFING_BUDGET = { totalMs: 20000, perStepMs: 6000, maxAttempts: 3 };

// ── Prompt version ───────────────────────────────────────────────────────────
// BUMP THIS IN THE SAME COMMIT AS ANY CHANGE TO buildSystem() IN api/summarize.js.
// Summaries are served with `s-maxage=86400, stale-while-revalidate=604800`, so a prompt
// improvement (the banned-phrases rules, for example) can otherwise be masked by
// pre-improvement summaries for up to seven days with no signal that they are stale.
// The version travels three ways so a stale entry is always identifiable:
//   • the client appends `?pv=<version>` to /api/summarize, so it is part of the cache key
//   • every response carries `promptVersion` in its JSON body
//   • every response carries an `X-Prompt-Version` header
// Format: sum-<YYYY-MM-DD><letter>, letter incrementing for same-day bumps.
//
// CHANGELOG
//   sum-2026-08-25a — first versioned prompt set (baseline; no prompt text changed).
//   sum-2026-10-06a — raise extracted-input cap 3000→7500 (model now sees the whole
//                     article, not just the top ~40%); snippet-tier summaries told to
//                     stay ≤2 sentences/bullets and add nothing beyond the preview.
export const PROMPT_VERSION = 'sum-2026-12-01a'; // ADD-2: structured summary + 5-8 key points + Key facts

// Lowest reasoning each provider documents (truncation guard, 2026-12-22). Reasoning tokens count
// against the output allowance, so a reasoning model could spend it all and return a cut-off or
// empty summary. Sources (read 2026-12-22):
//   groq   — console.groq.com/docs/reasoning: GPT-OSS `reasoning_effort` low|medium|high → low;
//            `include_reasoning: false` keeps reasoning out of the response.
//   gemini — aistudio.google.com/docs/thinking + /api-reference/generate-content: gemini-3.6-flash
//            supports minimal|low|medium|high → generationConfig.thinkingConfig.thinkingLevel MINIMAL.
//   grok   — docs.grok.com/developers/model-capabilities/text/reasoning: grok-4.3 accepts
//            `reasoning_effort: "none"` (reasoning off; only grok-4.3 accepts it).
//   claude — Anthropic Messages API: claude-sonnet-5 accepts thinking {type:"disabled"}; effort
//            (output_config.effort) lowest = low.
export const REASONING = {
  groq:     { reasoning_effort: 'low', include_reasoning: false },
  groqFast: { reasoning_effort: 'low', include_reasoning: false },
  gemini:   { thinkingLevel: 'MINIMAL' },
  grok:     { reasoning_effort: 'none' },
  claude:   { thinking: { type: 'disabled' }, output_config: { effort: 'low' } },
};
// Extra output allowance for steps whose lowest level still reasons (groq low, gemini minimal).
export const REASONING_HEADROOM = { groq: 512, groqFast: 512, gemini: 512 };
