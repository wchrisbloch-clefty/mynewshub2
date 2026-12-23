// R77 — YouTube feeds: paced, retried once, and never blank (Playwright + a stubbed YouTube; invented channels).
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { loadVoices, codeOf, PACE, __reset } from '../../lib/voices/handler-youtube.js';
import { installRealFixtures } from './realfix.mjs';
const BASE = (process.env.BASE || 'http://localhost:8137') + '/?debug=1';
let fail = 0; const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };
const NAMES = 'Ada Bram Cleo Dov Esme Finn Gwen Hugo Iris Joel Kaia Lars Mina'.split(' ').map(n => `${n} Example`);
const key = n => n.split(' ')[0].toLowerCase() + '-test', KEYS = NAMES.map(key);
const uc = k => 'UC' + (k.replace(/\W/g, '') + 'x'.repeat(22)).slice(0, 22);
const fast = { ...PACE, staggerMs: 15, backoffMs: 30 };
// the stub: `busy[k]` = how many times that channel's feed answers 503; `gone` = channel page 404
function youtube({ busy = {}, gone = [], ms = 20 } = {}) {
  const s = { now: 0, peak: 0, feed: {}, page: {}, starts: [] };
  s.f = async (url) => {
    s.now++; s.peak = Math.max(s.peak, s.now); s.starts.push(Date.now()); await new Promise(r => setTimeout(r, ms)); s.now--;
    const page = /youtube\.com\/@([\w-]+)/.exec(url), k = page ? page[1] : KEYS.find(x => url.endsWith(uc(x)));
    const kind = page ? 'page' : 'feed'; s[kind][k] = (s[kind][k] || 0) + 1;
    if (page) return gone.includes(k) ? { ok: false, status: 404, text: async () => '' } : { ok: true, status: 200, text: async () => `"externalId":"${uc(k)}"` };
    if (s.feed[k] <= (busy[k] || 0)) return { ok: false, status: 503, text: async () => '' };
    const at = new Date(Date.now() - (2 + KEYS.indexOf(k)) * 3600e3).toISOString();
    return { ok: true, status: 200, text: async () => `<feed>${[1, 2].map(i => `<entry><yt:videoId>${k}${i}</yt:videoId><title>${k} talks about number ${i}</title><link href="https://www.youtube.com/watch?v=${k}${i}"/><published>${at}</published></entry>`).join('')}</feed>` };
  };
  return s;
}
const eight = KEYS.slice(2, 10), dead = eight.slice(6), busy = Object.fromEntries(eight.map(k => [k, dead.includes(k) ? 99 : 1]));
{ // ── the server read
  __reset(); let y = youtube({ busy }); let r = await loadVoices(KEYS, y.f, fast);
  const good = KEYS.filter(k => r.voices[k].ok);
  ok(good.length === 11 && dead.every(k => r.voices[k].code === 'rate-limited'), `13 voices, 8 answer 503 first: 6 recover on the retry, 2 stay rate-limited (${good.length} read)`);
  ok(y.peak <= 3 && r.meta.concurrency === 3, `never more than 3 at once (${y.peak} requests in flight at most)`);
  ok(r.meta.retries === 8 && eight.every(k => y.feed[k] === 2) && KEYS.filter(k => !eight.includes(k)).every(k => y.feed[k] === 1), 'one retry each, and only for the 8 that failed');
  __reset(); y = youtube({ gone: [KEYS[0]] }); r = await loadVoices(KEYS.slice(0, 3), y.f, fast);
  ok(y.page[KEYS[0]] === 1 && r.voices[KEYS[0]].code === 'not-found' && r.meta.retries === 0, 'a channel that does not exist (404) is not retried');
  __reset(); y = youtube({ ms: 5 }); const pace = { ...fast, staggerMs: 60 }; const t0 = Date.now(); await loadVoices(KEYS.slice(0, 5), y.f, pace); ok(Date.now() - t0 >= 4 * 60 - 5, 'starts are spread out, not a burst');
  __reset(); y = youtube({ ms: 200 }); r = await loadVoices(KEYS, y.f, { ...fast, deadlineMs: 500 }); ok(KEYS.every(k => r.voices[k]) && KEYS.some(k => r.voices[k].code === 'timeout'), 'out of time → every voice still gets an answer');
  // the server's own last good copy
  __reset(); y = youtube(); await loadVoices(['ada-test'], y.f, fast);
  ok(PACE.concurrency === 3 && PACE.staggerMs === 250 && PACE.deadlineMs < 10000, `live pace: ${JSON.stringify(PACE)}`);
  ok(codeOf('feed 429') === 'rate-limited' && codeOf('channel page 503') === 'rate-limited' && codeOf('channel page 404') === 'not-found' && codeOf('feed 404') === 'no-feed' && codeOf('timeout') === 'timeout', 'reason codes');
}
// ── the page
const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const p = await ctx.newPage(); p.setDefaultTimeout(20000); const errs = []; p.on('pageerror', e => errs.push(String(e))); await installRealFixtures(p, { distinctImages: true });
let y = youtube(), down = false; const asked = [];
await p.route(/kind=voice-youtube/, async r => { const u = new URL(r.request().url()); const h = u.searchParams.get('h').split(','); asked.push({ h, retry: u.searchParams.get('retry') }); if (down) return r.fulfill({ status: 503, body: 'x' }); r.fulfill({ json: await loadVoices(h, y.f, fast) }); });
await p.route(/kind=voice-resolve/, r => r.fulfill({ json: { enabled: true, platforms: { youtube: [{ handle: '@mina-new', name: 'Mina Example', confidence: 0.9 }] } } }));
const voices = NAMES.map(n => ({ id: 'person:' + n.toLowerCase().replace(' ', '-'), type: 'person', name: n, category: 'tech', handles: { youtube: '@' + key(n) }, status: 'confirmed' }));
await p.addInitScript(v => { if (!localStorage.getItem('v26_voices')) localStorage.setItem('v26_voices', JSON.stringify(v)); }, voices);
const visit = async () => { await p.goto(BASE, { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => typeof window.__nav === 'function'); await p.evaluate(() => window.__nav('voices')); await p.waitForFunction(() => /ready|error/.test((window.__dbg.voicesReport || {}).status), null, { timeout: 25000 }); await p.waitForTimeout(700); await p.evaluate(() => { const m = [...document.querySelectorAll('.voices-page button')].find(e => /^Show \d+ more$/.test(e.textContent)); if (m) m.click(); }); await p.waitForTimeout(150);
  return p.evaluate(() => ({ r: window.__dbg.voicesReport, head: document.querySelector('.vp-head + .vp-note').innerText, who: new Set([...document.querySelectorAll('[data-post] b')].map(e => e.textContent)).size, cached: [...document.querySelectorAll('.vp-cached')].map(e => e.textContent), att: (document.querySelector('[data-vp="attention"]') || {}).innerText || '' })); };
const tap = t => p.evaluate(x => [...document.querySelectorAll('.voices-page button')].find(e => e.textContent.trim() === x).click(), t);
__reset(); let q = await visit(); const full = q.r.postsLoaded;
ok(q.who === 13 && /YouTube: 13 read ·/.test(q.head) && full === 26, `first visit: "${q.head.split(' · ')[0]}", ${full} posts`);
// 3 h later: the server is new (nothing remembered), 8 fail first, 2 never recover, 1 channel is gone
await p.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('v26_voice_yt_')) { const c = JSON.parse(localStorage[k]); c.at -= 3 * 3600e3; localStorage[k] = JSON.stringify(c); } });
await p.evaluate(k => localStorage.removeItem('v26_voice_yt_' + k), KEYS[12]);
__reset(); y = youtube({ busy, gone: [KEYS[12]] }); asked.length = 0; q = await visit(); console.log('    ', q.head, JSON.stringify(q.r.youtube));
ok(q.r.youtube.requested === 13 && q.r.youtube.fetched === 10 && q.r.youtube.cached === 2 && q.r.youtube.failed === 1 && q.r.youtube.concurrency === 3 && q.r.youtube.retries === 8, `report: ${JSON.stringify(q.r.youtube)}`);
ok(/YouTube: 10 read, 2 cached, 1 needs attention/.test(q.head), `header: "${q.head.split(' · ')[0]}"`);
ok(q.cached.length > 0 && q.cached.every(t => t === 'cached 3h ago'), `a cached row says so: "${q.cached[0]}"`);
ok(q.who === 12 && q.r.postsLoaded === full - 2, 'every voice that ever loaded still shows its posts');
ok(q.r.failed.filter(f => f.reason === 'cached' && f.cause === 'rate-limited' && f.ageH === 3).length === 2 && q.r.failed.some(f => f.voice === NAMES[12] && f.reason === 'not-found'), `failed: ${JSON.stringify(q.r.failed.map(f => [f.voice, f.reason]))}`);
ok(/Mina Example/.test(q.att) && /does not exist/.test(q.att) && /Fix handle/.test(q.att), `the missing channel: "${q.att.replace(/\s+/g, ' ')}"`);
// Retry: the two that failed, nothing else
y = youtube(); asked.length = 0; await tap('Retry'); await p.waitForFunction(() => window.__dbg.voicesReport.youtube.fetched === 12); await p.waitForTimeout(300);
ok(asked.length === 1 && asked[0].retry === '1' && asked[0].h.join() === dead.slice().sort().join(), `Retry asked only for ${asked[0].h.join(', ')}`);
ok(!await p.evaluate(() => [...document.querySelectorAll('.voices-page button')].some(e => e.textContent.trim() === 'Retry')), 'nothing left to retry → no Retry button (the 404 channel needs a handle, not a retry)');
// Fix handle opens the confirm flow; nothing is stored until a candidate is accepted
await tap('Fix handle'); await p.waitForSelector('.vr-panel'); const before = await p.evaluate(() => JSON.parse(localStorage.v26_voices).find(v => v.name === 'Mina Example').handles.youtube);
ok(before === '@mina-test' && /mina-new/.test(await p.innerText('.vr-panel')), 'Fix handle opens the confirm panel; the stored handle is unchanged until CB accepts one');
await p.click('.vr-x');
// everything down, new server: still not blank
__reset(); down = true; q = await visit();
ok(q.who === 12 && q.r.youtube.cached === 12 && q.r.radar.blind.includes('youtube'), `endpoint down: ${q.who} voices still on screen ("${q.head.split(' · ')[0]}"), and YouTube counts as not read`);
const small = await p.evaluate(() => [...document.querySelectorAll('.voices-page button,.voices-page a')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.height < 44; }).map(e => e.textContent.slice(0, 30))); ok(!small.length && !errs.length, `0 targets under 44 px, no errors ${small}${errs[0] || ''}`);
await b.close(); console.log(fail ? `\nFAIL (${fail})` : '\nVOICES YOUTUBE R77: ALL PASS'); process.exit(fail ? 1 : 0);
