// R75 — after a play on Energy, listenReport carries engine / voice / neuralCharsToday, for the device voice and
// for the neural voice (MOCKED: a silent WAV stands in for the MP3; the lock screen itself is NEEDS-DEVICE).
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';
const BASE = (process.env.BASE || 'http://localhost:8137') + '/?debug=1';
let fail = 0; const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };
const n = 8000 * 20, wav = Buffer.alloc(44 + n, 128); wav.write('RIFF', 0); wav.writeUInt32LE(36 + n, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(8000, 24); wav.writeUInt32LE(8000, 28); wav.writeUInt16LE(1, 32); wav.writeUInt16LE(8, 34); wav.write('data', 36); wav.writeUInt32LE(n, 40);
const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
for (const neural of [false, true]) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }); const p = await ctx.newPage(); let calls = 0;
  await installRealFixtures(p, { distinctImages: true });
  await p.route(/\/api\/listen/, r => { calls++; return neural ? r.fulfill({ status: 200, headers: { 'content-type': 'audio/wav', 'x-tts-chars-today': '1234' }, body: wav }) : r.fulfill({ json: { ok: false, fallback: 'device', why: 'needs-key' } }); });
  await p.addInitScript(() => { const s = { speaking: false, pending: false, paused: false, getVoices: () => [{ name: 'Samantha', lang: 'en-US', localService: true, default: true, voiceURI: 's' }], speak(u) { this.speaking = true; setTimeout(() => u.onend && u.onend({}), 400); }, cancel() { this.speaking = false; }, pause() {}, resume() {}, addEventListener() {}, removeEventListener() {} }; Object.defineProperty(window, 'speechSynthesis', { value: s, configurable: true }); });
  await p.goto(BASE, { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => typeof window.__nav === 'function'); await p.evaluate(() => window.__nav('bloom'));
  await p.waitForSelector('.listen-btn[data-listen="page:bloom"]', { timeout: 15000 }); await p.waitForTimeout(2500); await p.evaluate(() => document.querySelector('.listen-btn[data-listen="page:bloom"]').click()); await p.waitForSelector('.lp'); await p.waitForTimeout(1500);
  const L = await p.evaluate(() => window.__buildDeviceReport().listenReport); console.log('   ', JSON.stringify({ engine: L.engine, voice: L.voice, neuralCharsToday: L.neuralCharsToday, state: L.state, items: L.items, lastError: L.lastError }));
  ok(L.engine === (neural ? 'neural' : 'device') && !!L.voice && L.items > 0, `Energy, ${neural ? 'neural' : 'device'} voice: engine and voice reported`);
  ok(neural ? L.neuralCharsToday === 1234 : L.neuralCharsToday === null, `neuralCharsToday ${L.neuralCharsToday}`);
  if (neural) ok(calls === 1, `one audio file for the whole digest (${calls} request) — what keeps it playing with the screen locked`);
  await ctx.close();
}
await b.close(); console.log(`\nLISTEN-REPORT-R75 — ${fail ? fail + ' FAIL' : 'ALL PASS'}`); process.exit(fail ? 1 : 0);
