// R40 — the Briefing's last AI run is KEPT and shown even when the current call is skipped. Pure half +
// Playwright half: mocked /api/summarize returns one 429 attempt and one ok attempt; after a MANUAL
// "Refresh briefing" (bypasses the auto-tried skip) the report carries lastRun with both attempts.
import { makeLastRun, saveLastRun, getLastRun, errorClass, __resetLastRun } from '../../src/modules/briefing/last-run.js';
import { readFileSync } from 'node:fs';
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const ATT = [{ provider: 'groq', model: 'openai/gpt-oss-120b', status: 429, ms: 140, reason: 'http-429' }, { provider: 'anthropic', model: 'claude-model', status: 200, ms: 910 }];
globalThis.sessionStorage = { _m: {}, getItem(k) { return this._m[k] ?? null; }, setItem(k, v) { this._m[k] = String(v); }, removeItem(k) { delete this._m[k]; } };
__resetLastRun();
const run = saveLastRun(makeLastRun({ at: Date.now(), trigger: 'manual', ok: true, totalMs: 1100, attempts: ATT }));
ok(run.attempts.length === 2 && run.attempts[0].errorClass === 'rate-limit' && run.attempts[0].ms === 140 && run.attempts[1].status === 200, `lastRun: 2 attempts with status, ms, errorClass (${JSON.stringify(run.attempts)})`);
ok(getLastRun() === run && JSON.parse(globalThis.sessionStorage.getItem('mnh_briefing_lastRun')).attempts.length === 2, 'kept in memory + sessionStorage');
const leaky = makeLastRun({ attempts: [{ provider: 'x https://api.example.com/v1?key=sk-abcdef1234567890', model: 'token_ABCDEFGH12345678', status: 401, ms: 5 }] });
ok(!/https?:\/\/|sk-[A-Za-z0-9]{8,}|token_[A-Za-z0-9]{8,}/.test(JSON.stringify(leaky)), 'no keys, tokens or URLs ever survive into lastRun');
ok(errorClass({ status: 404 }) === 'not-found' && errorClass({ reason: 'timeout' }) === 'timeout' && errorClass({ reason: 'no-key' }) === 'no-key', 'error classes');
const app = readFileSync(new URL('../../src/modules/briefing/MorningBriefingInline.jsx', import.meta.url), 'utf8'); // moved out of App.jsx in R68
ok(/status: 'skipped', skipped: \{ reason: plan\.reason \}, attempts: \[\], lastRun: null \}; import\('\.\/last-run\.js'\)\.then\(m => \{ try \{ window\.__dbg\.briefingAi\.lastRun = m\.getLastRun\(\)/.test(app), 'a SKIPPED auto call still shows lastRun');
// Playwright: manual refresh with mocked providers
const BASE = (process.env.BASE || 'http://localhost:8137') + '/?debug=1';
const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1366, height: 900 } }); await installRealFixtures(ctx);
await ctx.route('**/api/summarize**', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ summary: 'Oil prices climbed as OPEC+ weighed deeper output cuts.\n- The Fed held rates steady.', provider: 'anthropic', model: 'claude-model', totalMs: 1050, attempts: ATT }) }));
await ctx.addInitScript(() => { try { localStorage.setItem('v26_hub', '{\"briefing\":{\"pin\":\"morning\"}}'); localStorage.setItem('v26_briefingAutoAt', String(Date.now())); } catch {} }); // auto already tried 0 min ago → the open is SKIPPED
const p = await ctx.newPage(); await p.goto(BASE, { waitUntil: 'domcontentloaded' });
await p.waitForFunction(() => typeof window.__nav === 'function', { timeout: 12000 }).catch(() => {});
await p.evaluate(() => window.__nav('briefing')); await p.waitForTimeout(2500);
const before = await p.evaluate(() => (window.__dbg || {}).briefingAi || null);
await p.click('.briefing-inline-refresh-btn').catch(() => {}); await p.waitForTimeout(2500);
const rep = await p.evaluate(() => (typeof window.__buildDeviceReport === 'function') ? window.__buildDeviceReport() : null);
const bai = rep && rep.briefingAi;
console.log('  before:', JSON.stringify(before && { status: before.status, skipped: before.skipped }), '| after:', JSON.stringify(bai && { status: bai.status, lastRun: bai.lastRun && { trigger: bai.lastRun.trigger, n: bai.lastRun.attempts.length } }));
ok(before && before.status === 'skipped', 'the auto open was skipped (auto-tried)');
ok(bai && bai.lastRun && bai.lastRun.trigger === 'manual' && bai.lastRun.attempts.length === 2 && bai.lastRun.attempts.every(a => a.status != null && a.ms != null), 'manual refresh bypassed the skip; report shows 2 attempts with status + ms');
ok(!/sk-[A-Za-z0-9]{8,}|Bearer\s|api[_-]?key|INBOUND_SECRET|SERVICE_ROLE|OWNER_TOKEN/i.test(JSON.stringify(rep || {})), 'grep of the whole report finds no key-like strings');
await b.close();
console.log(fail ? `\n${fail} FAILED` : '\nALL PASS'); process.exit(fail ? 1 : 0);
