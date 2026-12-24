// R55 — Briefing AI chain (live: Groq ×2 + Gemini → 404 "model not found" in ~70 ms each, then Grok /
// Perplexity / Claude `not-attempted` because each 404 consumed one of the 3 provider slots). MOCKED.
import { runBudgeted, retiredSteps, __resetRetired } from '../../lib/ai-budget.js';
import { BRIEFING_BUDGET, CASCADE_ORDER } from '../../lib/ai-models.js';
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
__resetRetired();
let called = [];
const call404then = (okAt) => async (step) => { called.push(step); const i = CASCADE_ORDER.indexOf(step);
  if (i < 3) return { step, ok: false, reason: 'http-error', status: 404, ms: 60 };
  if (i === okAt) return { step, ok: true, text: 'briefing', ms: 900 };
  return { step, ok: false, reason: 'http-error', status: 500, ms: 50 }; };
const r1 = await runBudgeted(CASCADE_ORDER, { call: call404then(3), budget: BRIEFING_BUDGET, envOf: () => '' });
ok(r1.winner && r1.winner.step === CASCADE_ORDER[3], `providers 1-3 → 404, provider 4 answers → ok (winner ${r1.winner && r1.winner.step})`);
ok(r1.attempts.filter(a => a.status === 404).length === 3, `3 recorded 404 failures (${r1.attempts.length} attempts before the winner)`);
ok(BRIEFING_BUDGET.maxAttempts === 3 && called.length === 4, `404s not counted against the 3-provider cap (4 calls made, cap ${BRIEFING_BUDGET.maxAttempts})`);
ok(retiredSteps().length === 3, `retired models remembered (${retiredSteps().join(', ')})`);
called = [];
const r2 = await runBudgeted(CASCADE_ORDER, { call: call404then(3), budget: BRIEFING_BUDGET, envOf: () => '' });
ok(r2.winner && called.length === 1 && r2.attempts.filter(a => a.reason === 'retired-skip').length === 3, `next request skips the 3 retired models (1 call, ${r2.attempts.length} skip rows)`);
// real-model failures still count toward the cap
__resetRetired(); called = [];
const r3 = await runBudgeted(CASCADE_ORDER, { call: async (step) => { called.push(step); return { step, ok: false, reason: 'http-error', status: 500, ms: 50 }; }, budget: BRIEFING_BUDGET, envOf: () => '' });
ok(!r3.winner && called.length === 3, `non-404 failures still capped at 3 provider calls (${called.length})`);
__resetRetired();

// Browser: manual tap inside the auto-try window runs (trigger:"manual"); all-fail → honest one line
const BASE = (process.env.BASE || 'http://localhost:8137') + '/?debug=1';
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
await installRealFixtures(ctx, { distinctImages: true });
await ctx.route('**/api/summarize**', r => r.fulfill({ status: 502, contentType: 'application/json', body: JSON.stringify({ error: 'All providers failed — Groq (llama-3.3-70b-versatile): http-error 404', retired: ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant', 'gemini-2.5-flash'],
  attempts: [{ provider: 'Groq', model: 'llama-3.3-70b-versatile', reason: 'http-error', status: 404, ms: 74, path: 'api.groq.com/openai/v1/chat/completions', errorClass: 'model-not-found' }, { provider: 'Grok', model: 'grok-3-mini', reason: 'http-error', status: 500, ms: 300, path: 'api.x.ai/v1/chat/completions', errorClass: 'server-5xx' }], totalMs: 420 }) }));
await ctx.addInitScript(() => { try { localStorage.setItem('v26_hub', '{\"briefing\":{\"pin\":\"morning\"}}'); localStorage.setItem('v26_briefingAutoAt', String(Date.now())); } catch {} }); // auto tried 0 min ago
const p = await ctx.newPage();
await p.goto(BASE, { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(2500);
await p.evaluate(() => window.__nav('briefing')); await p.waitForTimeout(2500);
const before = await p.evaluate(() => ((window.__dbg || {}).briefingAi || {}).status);
await p.click('.briefing-inline-refresh-btn').catch(() => {}); await p.waitForTimeout(3000);
const st = await p.evaluate(() => { const bai = (window.__dbg || {}).briefingAi || {}; const txt = document.body.innerText; return { snip: (txt.match(/.{0,60}(unavailable|failed).{0,80}/i) || [''])[0], spinEls: [...document.querySelectorAll('.briefing-inline [class*="spin"], .briefing-loading')].map(e => e.className).join(','), lastRun: bai.lastRun || null, honest: /5 things — AI summary unavailable/.test(txt) && document.querySelectorAll(".briefing-quick-head").length > 0, spinner: !!document.querySelector('.briefing-inline [class*="spin"], .briefing-loading') }; });
ok(before === 'skipped', `auto-try guard active before the tap (${before})`);
ok(st.lastRun && st.lastRun.trigger === 'manual', `manual tap inside the guard window runs, trigger "${st.lastRun && st.lastRun.trigger}"`);
ok(st.lastRun && st.lastRun.attempts.every(a => a.path && !/[?&]key=|Bearer|sk-|gsk_/.test(a.path)) && st.lastRun.attempts[0].errorClass === 'model-not-found', `attempts carry host/path + errorClass, no secrets (${st.lastRun && st.lastRun.attempts.map(a => a.path + ':' + a.errorClass).join(' | ')})`);
ok(st.lastRun && st.lastRun.timing && Number.isFinite(st.lastRun.timing.requestMs) && st.lastRun.retired.length === 3, `timing split recorded (${JSON.stringify(st.lastRun && st.lastRun.timing)}), retired ${st.lastRun && st.lastRun.retired.length}`);
ok(st.honest && !st.spinner, `all providers failed → honest one line, no spinner (${st.snip} / spin:${st.spinEls})`);
await b.close();
console.log(`\nBRIEFING-CHAIN-R55 — ${fail} failure(s)`); console.log(fail ? 'FAIL' : 'ALL PASS'); process.exit(fail ? 1 : 0);
