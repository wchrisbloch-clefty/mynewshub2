// R61 — debug report gaps: listenReport on every page, briefing lastRun winner + finishReason, refreshPill. MOCKED.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';
import { makeLastRun } from '../../src/modules/briefing/last-run.js';
const BASE = (process.env.BASE || 'http://localhost:8137') + '/?debug=1';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const lr = makeLastRun({ ok: true, trigger: 'manual', winner: { provider: 'Groq', model: 'openai/gpt-oss-120b', finishReason: 'stop' }, attempts: [{ provider: 'Groq', model: 'openai/gpt-oss-120b', status: 200, errorClass: 'ok' }] });
ok(lr.winner && lr.winner.provider === 'Groq' && lr.winner.modelLabel === 'openai/gpt-oss-120b' && lr.winner.finishReason === 'stop' && lr.attempts.length === 1, `lastRun on success records the winner + finishReason + its attempt (${JSON.stringify(lr.winner)})`);
const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
await installRealFixtures(ctx, { distinctImages: true, houston: true });
await ctx.route('**/api/summarize**', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ summary: 'Oil prices climbed as OPEC+ weighed deeper output cuts while the Senate passed the defense bill.\n- OPEC+ meets Sunday\n- Defense bill heads to the House\n- Fed holds rates', provider: 'Groq', model: 'openai/gpt-oss-120b', finishReason: 'stop', totalMs: 900 }) }));
await ctx.addInitScript(() => { try { localStorage.setItem('v26_hub', '{\"briefing\":{\"pin\":\"morning\"}}'); localStorage.setItem('v26_briefingAutoAt', String(Date.now())); } catch {} });
const p = await ctx.newPage();
await p.goto(BASE, { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(4000);
for (const page of ['general', 'business', 'sports', 'briefing']) {
  await p.evaluate(pg => window.__nav(pg), page); await p.waitForTimeout(2500);
  const rep = await p.evaluate(() => window.__buildDeviceReport());
  const L = rep.listenReport || {};
  ok(L && L.engine && L.coverage && Array.isArray(L.coverage.pagesWithListen) && Array.isArray(L.coverage.notApplicable) && 'pageDigestChars' in L && 'neuralCharsToday' in L, `[${page}] listenReport present (engine ${L.engine}, state ${L.state}, ${L.coverage && L.coverage.pagesWithListen.length} pages)`);
  ok(rep.refreshPill && typeof rep.refreshPill.shown === 'boolean', `[${page}] refreshPill reported separately (${JSON.stringify(rep.refreshPill)})`);
}
await p.click('.briefing-inline-refresh-btn').catch(() => {}); await p.waitForTimeout(2500);
const bai = await p.evaluate(() => (window.__dbg || {}).briefingAi || {});
const run = bai.lastRun || {};
ok(run.ok && run.winner && run.winner.provider === 'Groq' && run.winner.finishReason === 'stop' && run.attempts.some(a => a.errorClass === 'ok'), `briefing success: lastRun.winner ${JSON.stringify(run.winner)}, attempts ${run.attempts && run.attempts.length}`);
await b.close();
console.log(`\nREPORT-GAPS-R61 — ${fail} failure(s)`); console.log(fail ? 'FAIL' : 'ALL PASS'); process.exit(fail ? 1 : 0);
