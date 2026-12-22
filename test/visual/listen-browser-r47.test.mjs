// R47 (browser) — mocked speechSynthesis at 390 / 820 / 1280: "Listen" in the page header queues the
// page's top rows (min(5, rows shown)), the root mini-player survives a tab change, 44px targets, the
// current sentence is highlighted, and the client bundle carries no key-like string.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';
import { readdirSync, readFileSync } from 'node:fs';
const BASE = (process.env.BASE || 'http://localhost:8137') + '/?debug=1';
let fail = 0;
const ok = (c, m) => { if (c) console.log('PASS', m); else { fail++; console.log('FAIL', m); } };
const browser = await chromium.launch();
const MOCK = () => {
  const spoken = []; window.__spoken = spoken;
  const synth = { speaking: false, pending: false, paused: false,
    getVoices: () => [{ name: 'Samantha (Enhanced)', lang: 'en-US', localService: true, default: true, voiceURI: 's' }],
    speak(u) { spoken.push(u.text); this.speaking = true; setTimeout(() => { try { u.onend && u.onend({}); } catch {} }, 40); },
    cancel() { this.speaking = false; }, pause() {}, resume() {}, addEventListener() {}, removeEventListener() {} };
  Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
};
for (const [w, h] of [[390, 844], [820, 1180], [1280, 900]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 1024, isMobile: w < 768 });
  await installRealFixtures(ctx, { distinctImages: true });
  await ctx.route(/\/api\/listen/, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: false, fallback: 'device', why: 'needs-key', needsKey: 'XAI_API_KEY' }) }));
  const p = await ctx.newPage();
  await p.addInitScript(MOCK);
  const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
  await p.goto(BASE, { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(4500);
  const btn = p.locator('.listen-btn[data-listen="page:general"]:visible').first();
  ok(await btn.count() === 1, `[${w}] "Listen" is in the Home page header`);
  const rowsShown = await p.evaluate(() => new Set([...document.querySelectorAll('.feed-col [data-card-tier], .home-main [data-card-tier], .toh-text-row, [data-card-tier="row"]')].map(e => (e.textContent || '').slice(0, 40))).size);
  await btn.click();
  await p.waitForSelector('.lp', { timeout: 6000 }).catch(() => {});
  await p.waitForTimeout(600);
  const r1 = await p.evaluate(() => ({ lp: !!document.querySelector('.lp'), rep: window.__dbg && window.__dbg.listenReport, spoken: (window.__spoken || []).length, cur: !!document.querySelector('.lp-cur'),
    small: [...document.querySelectorAll('.lp button, .listen-btn')].filter(b => b.offsetParent && (b.getBoundingClientRect().height < 44 || b.getBoundingClientRect().width < 44)).length, voice: (document.querySelector('.lp-voice') || {}).textContent }));
  const want = Math.min(5, rowsShown);
  ok(r1.lp, `[${w}] mini-player opens at the root`);
  ok(r1.rep && r1.rep.lastDigest && r1.rep.lastDigest.items === want, `[${w}] digest queued ${r1.rep && r1.rep.lastDigest && r1.rep.lastDigest.items} items = min(5, rows shown ${rowsShown})`);
  ok(r1.spoken > 0 && r1.rep.engine === 'device' && r1.voice === 'Device voice', `[${w}] device voice speaks (${r1.spoken} chunks) and the player says "Device voice"`);
  ok(r1.rep.neural.lastWhy === 'needs-key' && r1.rep.neural.fallbacks >= 1, `[${w}] neural without a key → silent device fallback, why recorded`);
  ok(r1.cur, `[${w}] current sentence highlighted`);
  ok(r1.small === 0, `[${w}] controlsUnder44 = 0 (${r1.small})`);
  await p.evaluate(() => window.__nav && window.__nav('business'));
  await p.waitForTimeout(1200);
  ok(await p.evaluate(() => !!document.querySelector('.lp')), `[${w}] mini-player survives a tab change`);
  ok(await p.locator('.listen-btn[data-listen="page:business"]:visible').count() === 1, `[${w}] Business header has Listen too`);
  const lpImgs = await p.evaluate(() => document.querySelectorAll('.lp img, .listen-btn img').length);
  ok(lpImgs === 0, `[${w}] no pictures in the player`);
  ok(errs.length === 0, `[${w}] no page errors (${errs.slice(0, 1)})`);
  await ctx.close();
}
// no key-like string in the client bundle
const dir = new URL('../../dist/assets/', import.meta.url);
let hits = [];
for (const f of readdirSync(dir)) { if (!/\.js$/.test(f)) continue; const t = readFileSync(new URL(f, dir), 'utf8'); const m = t.match(/\b(xai-[A-Za-z0-9]{20,}|sk-[A-Za-z0-9]{20,}|gsk_[A-Za-z0-9]{20,})/g); if (m) hits.push(f + ':' + m.length); }
ok(hits.length === 0, `no key-like string in the client bundle (${hits.join(',') || 'none'})`);
console.log(`\nLISTEN-BROWSER-R47 — ${fail} failure(s)`);
console.log(fail ? 'FAIL' : 'ALL PASS');
await browser.close();
process.exit(fail ? 1 : 0);
