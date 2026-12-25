// /api/summarize.js — v6
// Multi-provider AI cascade: Groq → Groq-Fast → Gemini → Grok → Claude
// Claude uses prompt caching. Supports modes: summary|takeaways|explain|briefing|briefing-gen
//
// Model IDs are NOT inline here — every one lives in ../lib/ai-models.js with the date it
// was last confirmed working. A provider returning a non-ok response for a model that
// worked yesterday almost always means a retired/renamed model, not a bad key: check that
// registry (and /api/health) before rotating anything.
//
// Every cascade attempt is recorded, pass or fail, and a total failure returns the full
// attempt list — "no keys configured" and "everything timed out" must not look identical.
//
// Env vars (Vercel → Settings → Environment Variables):
//   GROQ_API_KEY        — free, console.groq.com
//   GOOGLE_AI_KEY       — free, aistudio.google.com
//   XAI_API_KEY         — console.x.ai (free tier)
//   (Perplexity removed 2026-12-22: Sonar chat-completions was retired on 2026-09-27.)
//   ANTHROPIC_API_KEY   — paid fallback, console.anthropic.com

import { MODELS, CASCADE_ORDER, CASCADE_TIMEOUTS, PROMPT_VERSION, BRIEFING_BUDGET, REASONING, REASONING_HEADROOM } from '../lib/ai-models.js';
import { runBudgeted, retiredSteps } from '../lib/ai-budget.js';
import { readLink } from '../lib/link-read.js'; // R106
import { cleanItems, editorPrompt, parseEditor, EDITOR_STEPS, EDITOR_BUDGET, EDITOR_TOKENS } from '../lib/editor.js'; // R123
import { tapTake } from '../lib/tap-budget.js';
import { clientIp, originAllowed } from '../lib/search-guard.js';

// R106: reading a 30-minute video takes minutes. 300 s is the most this plan allows; every other mode keeps its own shorter limits.
export const config = { maxDuration: 300 };

// Input caps, per mode class. The EXTRACT modes are summarized from article body text
// that api/extract.js returns (up to MAX_CHARS=8000); capping those at 3000 threw away
// the back ~60% of any long piece before the model ever saw it. 7500 keeps headroom
// under extract's 8000 while letting the model read the whole article. Non-extraction
// modes (chat/briefing) and briefing-gen keep their own, smaller caps.
const MAX_INPUT         = 3000; // chat, chat-open, briefing — content is already curated/short
const MAX_INPUT_EXTRACT = 7500; // summary|takeaways|explain|bias|related|brief — full article body
const MAX_INPUT_LARGE   = 5000; // briefing-gen mode
const EXTRACT_MODES = new Set(['summary', 'takeaways', 'explain', 'bias', 'related', 'brief']);
// ADD-2: summary/takeaways budgets raised for the richer structured output.
const TOKENS = { summary: 600, takeaways: 850, explain: 500, briefing: 400, 'briefing-gen': 700, chat: 300, 'chat-open': 300, bias: 400, related: 400, brief: 300 };

// Appended to the system prompt ONLY when the client flags this as tier-(b) preview text
// (extraction failed, we're summarizing a short RSS blurb). Without it the model is still
// asked for a 3–4 sentence summary of 1–2 sentences of input, so it pads and restates.
const SNIPPET_CONSTRAINT = '\n\nIMPORTANT: The source text below is a SHORT PREVIEW SNIPPET (an RSS blurb), not the full article. Be brief — at most 2 sentences (or at most 2 bullets). State ONLY what the snippet explicitly says; do not infer, extrapolate, or add any fact not present in it. If it supports only one line, write one. Never pad to reach a length.';

// ADD-2.1: the "Short" toggle. Appended to the summary system prompt when the client asks for the
// brief variant (default is the full structured brief above).
const SHORT_CONSTRAINT = '\n\nOUTPUT ONLY the "In short:" line (one sentence) and the "What happened:" section with EXACTLY 3 bullets. Omit "Why it matters", "What\'s next" and "Who said what".';

// ── Body parser ──────────────────────────────────────────────────────────────
async function readBody(req) {
  if (req.body && typeof req.body === 'object' && !req.body.on) return req.body;
  if (typeof req.body === 'string') {
    try { return JSON.parse(req.body); } catch { return {}; }
  }
  return new Promise(resolve => {
    let d = '';
    req.on('data', c => { d += c; });
    req.on('end', () => { try { resolve(JSON.parse(d || '{}')); } catch { resolve({}); } });
    req.on('error', () => resolve({}));
  });
}

// ── System instructions ──────────────────────────────────────────────────────
// PROMPT VERSIONING: any edit to buildSystem() below changes what a summary looks like,
// and summaries are cached for 24h (7-day stale-while-revalidate). Bump PROMPT_VERSION in
// lib/ai-models.js IN THE SAME COMMIT as the prompt change, or pre-improvement summaries
// keep being served for up to a week with nothing to distinguish them.
function buildSystem(type, mode) {
  const verb = type === 'podcast' ? 'podcast episode' : 'news article';
  if (mode === 'briefing-gen') {
    return 'You are a professional news briefing synthesizer. Follow the user instructions exactly. Output only what is requested — no headers, no meta-commentary.';
  }
  if (mode === 'briefing') {
    return 'You are a sharp morning news briefing writer. Given headlines from multiple news categories, write ONE punchy sentence per category summarizing the single most important story. Be direct, specific, include names and numbers. No filler.\n\nFormat each line as:\nCategory: One sentence summary';
  }
  if (mode === 'takeaways') {
    // ADD-2.2: 5-8 atomic, self-contained points + a Key facts block (people/orgs/figures/dates/places).
    return `Extract 5 to 8 atomic, self-contained key points from this ${verb}. Rules:
- Each point carries ONE concrete fact NOT already in the headline: a name, a number, a dollar amount, a date, a place, or a direct quote under 15 words.
- Each point must stand alone (a reader who saw only that bullet understands it).
- If the source genuinely supports fewer than 5 strong points, give what it supports — never pad, never write a bullet that says information is missing.
- Never output metadata as a point (episode number, release date, sponsor, host) — that is not news.
- BANNED phrases (never use): "not specified", "not mentioned", "the provided content", "the article does not".
Format each point as:
**1. [Point]** — [one sentence with the concrete fact]
**2. [Point]** — [one sentence with the concrete fact]
After the numbered points, add one final line starting exactly with "Key facts: " then a comma-separated list of the people, organizations, figures, dates, and places named in the text (from the text only; omit the line if none).`;
  }
  if (mode === 'explain') {
    return `You are an expert news analyst. Explain this ${verb} for someone who wants full context.\n\nStructure your response as:\n**Background** — Context that makes this story important\n**Key Players** — Who is involved and their role\n**What's Happening** — The core development in plain language\n**Wider Impact** — Economic, political, or global implications\n**What to Watch** — One specific development to follow\n\nBe specific. Include names, numbers, and dates. No filler.`;
  }
  if (mode === 'chat') {
    return `You are MyNewsHub's news concierge. Prefer the FEED CONTEXT provided. If the FEED CONTEXT answers the question, ground your answer in it and name sources (e.g. "per Reuters"). If the FEED CONTEXT does NOT contain the answer, say "This isn't in today's feed —" and then answer from general knowledge concisely. Never invent story sources, quotes, or dates. Be concise: 2-4 sentences.`;
  }
  if (mode === 'chat-open') {
    return `You are MyNewsHub's assistant. Answer the user's question about the SPECIFIC ARTICLE provided in their message. Ground every statement in that article's text. If the article doesn't contain the answer, say so in one sentence, then answer from general knowledge clearly prefaced with "Beyond this article:". Be concise: 2-4 sentences.`;
  }
  if (mode === 'bias') {
    return `Analyze the framing and perspective in this ${verb}. Note what angle it takes, what it emphasizes or omits, and what perspective it favors. Be specific and balanced in your assessment. 3-5 sentences.`;
  }
  if (mode === 'related') {
    return `Provide broader context for this ${verb}. What background, history, or related trends should a reader understand? What does this connect to? 3-5 sentences.`;
  }
  if (mode === 'brief') {
    return `Write a punchy one-paragraph brief on this ${verb}. Lead with the most important fact, include key names and numbers, end with what to watch. No headers.`;
  }
  // ADD-2.1: a thorough, structured brief (not 3-4 sentences). Plain labelled sections, no markdown
  // symbols, so the reader renders it readably with white-space:pre-line.
  return `Write a thorough, structured brief of this ${verb}, grounded ENTIRELY in the source text. Use these labelled sections, each starting on its own line, with NO markdown symbols (no **, no #):

In short: one sentence capturing the single most important development, with the key name or number.
What happened:
- 4 to 7 bullets (use 6 to 8 if the article is long), each a concrete fact NOT already in the headline: a name, a number, a dollar amount, a date, a place, or a short direct quote. Start each with "- ".
Why it matters: 1 to 2 sentences on the stakes and context beyond the headline.
What's next: 1 to 2 sentences ONLY if the source states a specific next step or open question; otherwise omit this whole section.
Who said what: named people/organizations and their short quotes, ONLY if the article contains them; otherwise omit this whole section.

Rules: every fact must come from the source text — never add outside facts, never pad to reach a length. Never paraphrase the headline. BANNED: "as the situation unfolds", "only time will tell", "this is a developing story", "the provided content", "this article discusses".`;
}

// ── User content ─────────────────────────────────────────────────────────────
function buildUser(title, content, mode) {
  if (mode === 'briefing' || mode === 'briefing-gen' || mode === 'chat' || mode === 'chat-open') return content; // chat content is already a clean FEED CONTEXT + QUESTION block
  return `Title: ${title}\n\nContent: ${content}`;
}

function buildPrompt(type, title, content, mode) {
  if (mode === 'briefing-gen') return content; // already contains full instructions
  return buildSystem(type, mode) + '\n\n' + buildUser(title, content, mode);
}

// ── Provider calls ───────────────────────────────────────────────────────────
// Each call resolves to an ATTEMPT RECORD — never a bare null. A failure carries why:
//   no-key        — the provider's env var is unset (nothing was sent)
//   http-error    — the provider answered non-2xx; `status` says which (401/403 → key,
//                   404/400 → almost certainly a retired/renamed model, 429 → rate limit)
//   timeout       — the request exceeded this step's budget; `detail` says the budget
//   network-error — fetch itself threw (DNS, TLS, socket) before any response
//   truncated     — 2xx, but cut off by the token limit (finish_reason length / MAX_TOKENS / max_tokens),
//                   empty, or shorter than the mode's minimum — falls through (errorClass "truncated")
// Collapsing these into one null is what made a dead key and a dead network look the same.
const TIMEOUTS = CASCADE_TIMEOUTS;

// Provider error bodies are echoed back to the caller for debugging, so scrub the key
// out of them first — Gemini in particular takes the key as a query parameter.
function redact(text, secret) {
  let s = String(text || '').replace(/key=[^&\s"']+/gi, 'key=[redacted]');
  if (secret) s = s.split(secret).join('[redacted]');
  return s;
}

function buildRequest(entry, apiKey, { prompt, system, user, maxTokens: maxBase }, step) {
  // Truncation guard (2026-12-22): lowest documented reasoning per provider + headroom where it still reasons.
  const R = (step && REASONING[step]) || {};
  const maxTokens = maxBase + ((step && REASONING_HEADROOM[step]) || 0);
  if (entry.api === 'gemini') {
    return {
      url: `${entry.endpoint}/${entry.id}:generateContent?key=${apiKey}`,
      init: {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { maxOutputTokens: maxTokens, temperature: 0.3, ...(R.thinkingLevel ? { thinkingConfig: { thinkingLevel: R.thinkingLevel } } : {}) },
        }),
      },
    };
  }
  if (entry.api === 'anthropic') {
    return {
      url: entry.endpoint,
      init: {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
          'anthropic-beta': 'prompt-caching-2024-07-31',
        },
        body: JSON.stringify({
          model: entry.id,
          max_tokens: maxTokens,
          system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }],
          messages: [{ role: 'user', content: user }],
          ...(R.thinking ? { thinking: R.thinking } : {}),
          ...(R.output_config ? { output_config: R.output_config } : {}),
        }),
      },
    };
  }
  // openai-compatible: Groq, Groq-Fast, Grok
  return {
    url: entry.endpoint,
    init: {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: entry.id,
        messages: [{ role: 'user', content: prompt }],
        max_tokens: maxTokens,
        temperature: 0.3,
        ...(R.reasoning_effort ? { reasoning_effort: R.reasoning_effort } : {}),
        ...(R.include_reasoning === false ? { include_reasoning: false } : {}),
      }),
    },
  };
}

function extractText(entry, data) {
  if (entry.api === 'gemini')    return (data?.candidates?.[0]?.content?.parts || []).filter(p => p && !p.thought && typeof p.text === 'string').map(p => p.text).join('').trim();
  if (entry.api === 'anthropic') return (data?.content || []).filter(b => b && b.type === 'text').map(b => b.text).join('').trim();
  return data?.choices?.[0]?.message?.content?.trim() || '';
}
// Truncation guard: each provider's own "hit the token limit" signal (documented values).
export function stopReasonOf(entry, data) {
  if (entry.api === 'gemini')    return data?.candidates?.[0]?.finishReason || null;   // MAX_TOKENS = cut off
  if (entry.api === 'anthropic') return data?.stop_reason || null;                      // max_tokens = cut off
  return data?.choices?.[0]?.finish_reason || null;                                     // length = cut off
}
const CUT_OFF = new Set(['length', 'MAX_TOKENS', 'max_tokens']);
// Shortest answer a mode accepts as a real summary (a briefing is a paragraph plus bullets).
const MIN_CHARS = { 'briefing-gen': 120 };
export function truncationOf(entry, data, text, mode) {
  const stop = stopReasonOf(entry, data);
  if (stop && CUT_OFF.has(stop)) return `cut off (${stop})`;
  if (!text) return 'empty';
  const min = MIN_CHARS[mode] || 20;
  if (text.length < min) return `short (${text.length} < ${min} chars)`;
  return null;
}

async function callProvider(step, payload, timeoutOverride) {
  const entry   = MODELS[step];
  const timeout = timeoutOverride || TIMEOUTS[step] || 12000;
  const apiKey  = process.env[entry.env];
  const base    = { step, provider: entry.provider, model: entry.id };

  if (!apiKey) return { ...base, ok: false, reason: 'no-key', detail: `${entry.env} unset`, ms: 0 };

  const started = Date.now();
  try {
    const { url, init } = buildRequest(entry, apiKey, payload, step);
    const r = await fetch(url, { ...init, signal: AbortSignal.timeout(timeout) });
    const ms = Date.now() - started;
    if (!r.ok) {
      const body = await r.text().catch(() => '');
      return { ...base, ok: false, reason: 'http-error', status: r.status, detail: redact(body, apiKey).slice(0, 200), ms };
    }
    const data = await r.json().catch(() => null);
    const text = data ? extractText(entry, data) : '';
    // A cut-off / empty / too-short answer is a FAILED attempt that falls through (errorClass "truncated").
    const cut = data ? truncationOf(entry, data, text, payload && payload.mode) : 'empty';
    if (cut) return { ...base, ok: false, reason: 'truncated', status: r.status, detail: cut, ms };
    return { ...base, ok: true, text, ms, finishReason: stopReasonOf(entry, data) || null }; // R61: winner's finish reason
  } catch (err) {
    const ms = Date.now() - started;
    const timedOut = err?.name === 'TimeoutError' || err?.name === 'AbortError';
    return {
      ...base,
      ok: false,
      reason: timedOut ? 'timeout' : 'network-error',
      detail: timedOut ? `exceeded ${timeout}ms` : redact(err?.message || String(err), apiKey).slice(0, 120),
      ms,
    };
  }
}

// What the caller sees in `attempts` — the record minus the summary text.
function toAttempt(r) {
  const entry = MODELS[r.step] || {};
  const a = { provider: r.provider || entry.provider, model: r.model || entry.id, reason: r.reason, ms: r.ms };
  if (r.status) a.status = r.status;
  // R55: the called host/path (never a key or query string) + a short class for the report
  try { if (entry.endpoint) { const u = new URL(entry.endpoint); a.path = u.host + u.pathname; } } catch {}
  a.errorClass = r.reason === 'truncated' ? 'truncated' : r.reason === 'retired-skip' ? 'retired-skip' : r.status === 404 ? 'model-not-found' : r.status === 401 || r.status === 403 ? 'auth' : r.status === 429 ? 'rate-limit' : r.status >= 500 ? 'server-5xx' : r.reason || 'error';
  if (r.detail) a.detail = r.detail;
  return a;
}

// ── Handler ──────────────────────────────────────────────────────────────────
export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });

  let body;
  try { body = await readBody(req); } catch { return res.status(400).json({ error: 'Bad body' }); }

  if (body.mode === 'link') { // R106: paste a link. Same model order as every summary; answers 200 with a plain reason when it cannot read
    res.setHeader('Cache-Control', 'no-store');
    if (!originAllowed(req.headers || {})) return res.status(403).json({ ok: false, reason: 'origin', error: 'Not allowed from here.' });
    const cascade = p => runBudgeted(CASCADE_ORDER, { call: (step, ms) => callProvider(step, { ...p, prompt: p.system + '\n\n' + p.user, mode: 'link' }, ms), timeouts: TIMEOUTS, envOf: step => MODELS[step] && MODELS[step].env, budget: { totalMs: 45000, perStepMs: 15000, maxAttempts: 5 } });
    // A video can take minutes and a phone drops a silent request, so a space goes out every 8 s. JSON ignores spaces in front.
    let beat = 0; const timer = typeof res.write === 'function' ? setInterval(() => { if (!beat++) { res.statusCode = 200; res.setHeader('Content-Type', 'application/json; charset=utf-8'); } res.write(' '); }, 8000) : null;
    const out = await readLink(body, { ip: clientIp(req.headers || {}), cascade }).catch(e => ({ ok: false, reason: 'server', error: 'Something went wrong while reading that.', detail: String((e && e.name) || '') }));
    clearInterval(timer); return beat ? res.end(JSON.stringify(out)) : res.status(200).json(out);
  }

  if (body.mode === 'editor') { // R123: labels for up to 40 headlines. Groq and Gemini only, 60 calls a day; always 200, and only checked labels go out
    res.setHeader('Cache-Control', 'no-store');
    if (!originAllowed(req.headers || {})) return res.status(403).json({ ok: false, reason: 'origin' });
    const items = cleanItems(body.items); if (!items.length) return res.status(200).json({ ok: false, reason: 'no-headlines', labels: [] });
    const tap = tapTake('editor'); if (!tap.ok) return res.status(200).json({ ok: false, reason: 'cap', labels: [], used: tap.used });
    const prompt = editorPrompt(items), r = await runBudgeted(EDITOR_STEPS, { call: (step, ms) => callProvider(step, { prompt, maxTokens: EDITOR_TOKENS, mode: 'editor' }, ms), timeouts: TIMEOUTS, envOf: step => MODELS[step] && MODELS[step].env, budget: EDITOR_BUDGET });
    const attempts = r.attempts.map(toAttempt); if (!r.winner) { console.warn('[summarize/editor] no answer', JSON.stringify(attempts).slice(0, 400)); return res.status(200).json({ ok: false, reason: 'no-answer', labels: [], attempts, used: tap.used }); }
    const { labels, bad } = parseEditor(r.winner.text, items);
    return res.status(200).json({ ok: labels.length > 0, ...(labels.length ? null : { reason: 'bad-output' }), labels, bad, provider: r.winner.provider, model: r.winner.model, ms: r.totalMs, attempts, used: tap.used });
  }

  const { type = 'article', title = '', content = '', mode = 'summary' } = body;
  if (!title || !String(title).trim()) {
    return res.status(400).json({ error: 'title required' });
  }

  const validModes = ['summary', 'takeaways', 'explain', 'briefing', 'briefing-gen', 'chat', 'chat-open', 'bias', 'related', 'brief'];
  const m = validModes.includes(mode) ? mode : 'summary';
  const maxTokens = TOKENS[m] || 250;
  const maxInput = m === 'briefing-gen' ? MAX_INPUT_LARGE : EXTRACT_MODES.has(m) ? MAX_INPUT_EXTRACT : MAX_INPUT;
  const t = String(title).slice(0, 500);
  const c = String(content).slice(0, maxInput);

  // Tier-(b) preview: client sets `preview:true` when it's summarizing an RSS snippet
  // because extraction failed. Tighten the prompt so the model doesn't pad a blurb.
  const isPreview = !!body.preview && EXTRACT_MODES.has(m);
  // ADD-2.1: Short vs Detailed (default Detailed). Short only applies to the structured summary.
  const isShort = body.detail === 'short' && m === 'summary';
  const system = buildSystem(type, m) + (isPreview ? SNIPPET_CONSTRAINT : '') + (isShort ? SHORT_CONSTRAINT : '');
  const payload = {
    system,
    user:   buildUser(t, c, m),
    // buildPrompt already composes system+user for the providers that take one blob
    // (Gemini); keep the preview constraint in that path too.
    prompt: m === 'briefing-gen' ? c : system + '\n\n' + buildUser(t, c, m),
    maxTokens,
    mode: m, // truncation guard: per-mode minimum length
  };

  // Cascade: Groq-70b → Groq-8b → Gemini → Grok → Claude.
  // Every failed step is kept so a total failure can say what actually happened, and a
  // success can still show what it had to fall through to get there.
  res.setHeader('X-Prompt-Version', PROMPT_VERSION);
  // R11b: `briefing-gen` walks the cascade under BRIEFING_BUDGET (≤20 s total, ≤6 s/provider, ≤3
  // providers sent) so the server answers inside the client's 22 s wait; other modes are unchanged.
  const budget = m === 'briefing-gen' ? BRIEFING_BUDGET : { totalMs: Infinity, perStepMs: Infinity, maxAttempts: Infinity };
  const run = await runBudgeted(CASCADE_ORDER, {
    call: (step, ms) => callProvider(step, payload, Number.isFinite(ms) ? ms : undefined),
    timeouts: TIMEOUTS, envOf: step => MODELS[step] && MODELS[step].env, budget,
  });
  const attempts = run.attempts.map(toAttempt);
  const totalMs = run.totalMs;
  if (run.winner) {
    const r = run.winner;
    res.setHeader('Cache-Control', 's-maxage=86400, stale-while-revalidate=604800');
    return res.status(200).json({
      summary: r.text,
      provider: r.provider,
      model: r.model,
      finishReason: r.finishReason || null, // R61
      promptVersion: PROMPT_VERSION,   // identifies which prompt produced a cached entry
      ms: r.ms,
      totalMs,
      ...(attempts.length ? { attempts } : {}),
      retired: retiredSteps().map(st => (MODELS[st] && MODELS[st].id) || st), // R55
    });
  }

  // Everything failed. Never cache a failure, and never report it as a bare "all failed".
  res.setHeader('Cache-Control', 'no-store');

  if (attempts.every(a => a.reason === 'no-key')) {
    return res.status(500).json({
      error: 'No AI provider configured. Add GROQ_API_KEY (free) in Vercel → Settings → Environment Variables, then redeploy.',
      attempts, totalMs,
      promptVersion: PROMPT_VERSION,
    });
  }

  const tried = attempts.map(a => `${a.provider} (${a.model}): ${a.reason}${a.status ? ' ' + a.status : ''}`).join('; ');
  return res.status(502).json({
    error: `All providers failed — ${tried}. Try again in a moment.`,
    attempts, totalMs, retired: retiredSteps().map(st => (MODELS[st] && MODELS[st].id) || st), // R55
    promptVersion: PROMPT_VERSION,
    hint: attempts.some(a => a.reason === 'http-error' && [400, 404].includes(a.status))
      ? 'A 400/404 from a provider usually means a retired or renamed model — check lib/ai-models.js before rotating keys.'
      : undefined,
  });
}
