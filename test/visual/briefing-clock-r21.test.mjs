// R21 (c) — MOCKED: open a STALE briefing (3 h old, today) and assert the report carries an attempt row
// or a skipped record — never `briefingAi: null`. Also: a FRESH briefing writes skipped {reason}; the
// header pill names what it times; the card says "Briefing generated …".
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';
const BASE = (process.env.BASE || 'http://localhost:8137') + '/?debug=1';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const b = await chromium.launch();
async function open(ageMin) {
  const ctx = await b.newContext({ viewport: { width: 1366, height: 892 } });
  await installRealFixtures(ctx, { batchStub: true });
  await ctx.addInitScript((age) => { try { localStorage.setItem('v26_hub', '{\"briefing\":{\"pin\":\"morning\"}}'); localStorage.setItem('v26_briefingCache', JSON.stringify({ date: new Date().toDateString(), body: 'Cached body.', bullets: ['One.'], ts: Date.now() - age * 60e3 })); } catch {} }, ageMin);
  const p = await ctx.newPage();
  await p.goto(BASE, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => typeof window.__nav === 'function', { timeout: 12000 }).catch(() => {});
  await p.evaluate(() => window.__nav('briefing')).catch(() => {}); await p.waitForTimeout(3500);
  const r = await p.evaluate(() => ({ ai: (window.__dbg || {}).briefingAi || null, text: document.body.innerText }));
  await ctx.close(); return r;
}
const s = await open(180);
console.log('  stale →', JSON.stringify(s.ai && { status: s.ai.status, trigger: s.ai.trigger, attempts: Array.isArray(s.ai.attempts), skipped: s.ai.skipped }));
ok(s.ai !== null, 'stale open: briefingAi is not null');
ok(s.ai && (Array.isArray(s.ai.attempts) && (s.ai.status === 'running' || s.ai.status === 'done') && s.ai.trigger === 'auto'), 'stale open: an AUTO attempt row exists (attempts[] present)');
ok(/Headlines updated/.test(s.text), 'header pill says what it times ("Headlines updated …")');
const f = await open(30);
console.log('  fresh →', JSON.stringify(f.ai && { status: f.ai.status, skipped: f.ai.skipped }));
ok(f.ai && f.ai.status === 'skipped' && f.ai.skipped && /^fresh:/.test(f.ai.skipped.reason), 'fresh open: skipped {reason} recorded');
ok(/Briefing generated 30m ago/.test(f.text), 'card: "Briefing generated 30m ago"');
await b.close();
console.log(fail ? `\n${fail} FAILED` : '\nALL PASS'); process.exit(fail ? 1 : 0);
