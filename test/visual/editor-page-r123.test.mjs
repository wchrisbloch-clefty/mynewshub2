// R123 in a browser: the editor is asked after the page has painted, its answer never moves what is on screen, the next
// opening uses it, and a dead or silent provider changes nothing. MOCKED (feeds, AI). Invented names.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';
import { FEEDS } from './livepool.mjs';
import { EDITOR_ON } from '../../src/modules/editor/labels.js';
const BASE = (process.env.BASE || 'http://localhost:8137') + '/?debug=1'; let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const now = Date.now(), G = FEEDS.general, pool = new Map(), put = (u, title, m, id) => pool.set(u, [...(pool.get(u) || []), { title, link: `https://ex.test/${id}`, pubDate: new Date(now - m * 6e4).toISOString(), desc: '' }]);
const EV = ['Norvania shuts Brimwell port after blast kills nine', 'Marlowe signs chip export bill into law', 'Kelland raises interest rates by a quarter point', 'Tolland court blocks tariff order on steel', 'Harwick mayor resigns over water report', 'Selby floods force thousands from homes'], FILLER = 'The Orvane telephone turned 150 this week and engineers gathered in Tarvo';
EV.forEach((t, e) => { for (let k = 0; k < 3; k++) put(G[(e * 2 + k) % G.length].url, k ? `${t}, officials say` : t, 20 + e * 9 + k, `${e}-${k}`); }); for (let k = 0; k < 2; k++) put(G[(13 + k) % G.length].url, FILLER, 4 + k, `x-${k}`);
for (let i = 0; i < 8; i++) put(G[i % G.length].url, `${['Pellham', 'Lund', 'Renwick', 'Quantel', 'Aurelio', 'Vesper', 'Dunmore', 'Castor'][i]} ${['library', 'ferry', 'bridge', 'factory', 'museum', 'orchard', 'stadium', 'harbor'][i]} ${['reopens', 'halts', 'closes', 'expands', 'returns statues', 'burns', 'sold', 'dredged'][i]} after ${['repairs', 'strike', 'crack', 'orders', 'ruling', 'lightning', 'vote', 'storm'][i]}`, 200 + i, `s-${i}`);
const b = await chromium.launch();
async function open(answer, { w = 390, h = 844 } = {}) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: w < 500, hasTouch: true, reducedMotion: 'reduce' }), calls = [], errs = []; await installRealFixtures(ctx, {});
  await ctx.route('**/api/feed**', r => { let urls; if (r.request().method() === 'POST') { try { urls = JSON.parse(r.request().postData() || '{}').urls || []; } catch { urls = []; } } else urls = [new URL(r.request().url()).searchParams.get('url') || '']; const one = u => ({ url: u, items: pool.get(u) || [], status: 200 }); return r.fulfill({ json: r.request().method() === 'POST' ? { results: urls.map(one) } : one(urls[0]) }).catch(() => {}); });
  await ctx.route('**/api/summarize**', r => { const d = r.request().postDataJSON() || {}; if (d.mode !== 'editor') return r.fulfill({ json: {} }); calls.push(d.items); return answer(r, d.items); });
  await ctx.addInitScript(() => { window.__cls = []; new PerformanceObserver(l => { for (const e of l.getEntries()) window.__cls.push({ t: e.startTime, v: e.value }); }).observe({ type: 'layout-shift', buffered: true }); });
  const go = async () => { const p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e))); await p.goto(BASE, { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => ((window.__dbg || {}).importance || []).length > 3, null, { timeout: 25000 }); await p.waitForTimeout(1500); return p; };
  return { ctx, go, calls, errs };
}
const tops = p => p.evaluate(() => window.__dbg.importance.map(x => x.title)), text = p => p.evaluate(() => (document.querySelector('main') || document.body).innerText.split('\n').filter(l => /\bafter\b|officials|Marlowe|Kelland|Tolland|Harwick|Selby|telephone/.test(l)).join('\n').replace(/\b\d+ ?(?:m|min|h)(?: ago)?\b|just now/g, '')); // every story line on the page, in order
const label = items => ({ json: { ok: true, bad: 0, model: 'test', labels: items.map((x, i) => ({ i, l: /telephone/.test(x.t) ? 'feature' : 'news', r: 'normal', q: [] })) } });
const [good, dead, hang, wide] = await Promise.all([open((r, it) => r.fulfill(label(it))), open(r => r.fulfill({ json: { ok: false, reason: 'no-answer', labels: [] } })), open(() => {}), open((r, it) => r.fulfill(label(it)), { w: 1366, h: 900 })]);
await Promise.all([[good, 'phone, labels come back'], [dead, 'phone, dead provider'], [hang, 'phone, silent provider'], [wide, 'desktop, labels come back']].map(async ([o, name]) => {
  const p = await o.go(), first = await tops(p), early = o.calls.length;
  if (EDITOR_ON) for (let i = 0; i < 200 && !o.calls.length; i++) await p.waitForTimeout(100); else await p.waitForTimeout(6000); const at = await p.evaluate(() => performance.now()) - 100, t1 = await text(p); await p.waitForTimeout(2500);
  if (!EDITOR_ON) { ok(!o.calls.length, `${name}: switched off, never asked`); return; }
  ok(!early && o.calls.length === 1 && o.calls[0].length >= 8 && o.calls[0].length <= 40, `${name}: asked once, after the page was there (${(o.calls[0] || []).length} headlines)`);
  const moved = await p.evaluate(a => window.__cls.filter(x => x.t > a).reduce((s, x) => s + x.v, 0), at); ok(JSON.stringify(await tops(p)) === JSON.stringify(first) && (await text(p)) === t1 && moved === 0, `${name}: nothing on screen changed or moved (CLS ${moved}${(await text(p)) === t1 ? '' : ', the text changed'})`);
  const had = first.some(t => /telephone/.test(t)); await p.close(); const q = await o.go(), next = await tops(q);
  if (/labels/.test(name)) { ok(had && !next.some(t => /telephone/.test(t)), `${name}: the next opening leaves the feature out of Top Stories`); const r = await q.evaluate(() => [...((window.__dbg || {}).editorChanged || new Map()).values()]); ok(r.some(x => /telephone/.test(x.title) && x.label === 'feature'), `${name}: and the report names it`); }
  else ok(JSON.stringify(next) === JSON.stringify(first), `${name}: the next opening is the same page`);
  ok(!o.errs.length, `${name}: no error`);
}));
await b.close(); console.log(`\nEDITOR-PAGE-R123 — ${fail} failure(s)`); process.exit(fail ? 1 : 0);
