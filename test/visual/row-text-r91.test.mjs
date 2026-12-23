// R91 "+N more on: <lead>" and R92 wire slugs + the age that is never cut. MOCKED, Chromium.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';
import { cleanTitle } from '../../lib/titles.js';
const BASE = process.env.BASE || 'http://localhost:8137';
let fail = 0; const ok = (c, m) => { if (!c) fail++; console.log((c ? 'PASS ' : 'FAIL ') + m); };
for (const [a, b] of [['SNAPSHOT Oil slips as talks resume', 'Oil slips as talks resume'], ['SNAPSHOT-What we know about the storm', 'What we know about the storm'], ['UPDATE 3-Oil slips as talks resume', 'Oil slips as talks resume'], ['WRAPUP 1-Fed holds rates steady - Reuters', 'Fed holds rates steady'],
  ['Snapshot of a city', 'Snapshot of a city'], ['Update: road reopens', 'Update: road reopens'], ['UPDATE: road reopens', 'UPDATE: road reopens'], ['Oil slips, SNAPSHOT shows', 'Oil slips, SNAPSHOT shows'], ['UPDATE 3-', 'UPDATE 3-'], ['SNAPSHOT', 'SNAPSHOT']])
  ok(cleanTitle(a, 'Reuters') === b, `"${a}" → "${cleanTitle(a, 'Reuters')}"`);
const ago = h => new Date(Date.now() - h * 3600e3).toISOString();
const mk = (title, i, f, h = 1) => ({ title, link: `https://ex.com/r91/${i}`, pubDate: ago(h), img: '', desc: '', feeds: f });
const TH = ['Congress passes sweeping measures to keep AI chips out of China', "Nvidia stock sinks, leading the chip sector lower as export bill heads to Trump's desk", 'US Stocks Set to Snap Four-Day Advance on Stricter Chip Rules', "Explainer: How a new US bill aims to limit chip access for China's AI giants", "Congress Unanimously Passes Sweeping China Chip Crackdown, Drawing Europe's Ire", 'Chip stocks fall after House passes bill tightening AI export controls', 'What the chip export crackdown means for Taiwan', 'ASML slides as chip export rules bite in China'];
const general = [mk('Photos: Texas Oil Regulator race night in Austin', 'g', [2], 1), ...TH.map((t, i) => mk(i ? t : 'UPDATE 2-' + t, 'c' + i, i ? [i % 6] : [0, 1, 2, 3, 4], 1 + i / 10))];
const b = await chromium.launch();
for (const [w, h] of [[375, 667], [393, 695], [1024, 768]]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: w < 700, hasTouch: true }), p = await ctx.newPage(); p.setDefaultTimeout(25000); const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await installRealFixtures(p, { distinctImages: true, extraItems: { general } });
  await p.addInitScript(() => { window.__cls = 0; new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: 'layout-shift', buffered: true }); });
  await p.goto(`${BASE}/?debug=1`, { waitUntil: 'domcontentloaded' }); await p.waitForSelector('.toh-strip'); await p.waitForTimeout(5000);
  const r = await p.evaluate(() => { const ts = [...document.querySelectorAll('.toh-title,.toh-text-title,.toh-compact-title')].map(e => e.textContent), full = e => { const x = document.createRange(); x.selectNodeContents(e); const q = x.getBoundingClientRect(); let c = e; while (c && c !== document.body) { const s = getComputedStyle(c); if (s.overflowX !== 'visible' && q.right > c.getBoundingClientRect().right + 0.6) return false; c = c.parentElement; } return q.right <= innerWidth; };
    return { ts, th: (window.__dbg.threads || []).map(t => [t.lead, t.hiddenRows]), btns: [...document.querySelectorAll('.thread-more')].map(e => { const q = e.getBoundingClientRect(), [n, l] = e.children; return { t: e.textContent, aria: e.getAttribute('aria-label'), h: q.height, one: l.getBoundingClientRect().height < 24, count: full(n), cut: l.scrollWidth > l.clientWidth }; }),
      meta: [...document.querySelectorAll('.toh-strip .meta-split')].map(e => ({ t: e.textContent, ok: full(e.querySelector('.meta-count')), cut: e.querySelector('.meta-lead').scrollWidth > e.querySelector('.meta-lead').clientWidth })), over: document.documentElement.scrollWidth - innerWidth, cls: window.__cls }; });
  console.log(`     [${w}] ${JSON.stringify(r.btns)}\n     ${JSON.stringify(r.meta)}`);
  ok(r.btns.length >= 2 && r.btns.some(x => x.t.startsWith('+1 more on: ')) && r.btns.some(x => /^\+[5-9] more on: /.test(x.t)), `[${w}] threads: ${r.btns.map(x => x.t.slice(0, 40)).join(' | ')}`);
  ok(r.btns.every(x => r.ts.includes(x.aria.replace(/^\d+ more on: /, '')) && x.t.slice(1) === x.aria), `[${w}] every button names a lead that is on the screen in Top Stories`);
  ok(r.btns.every(x => x.h >= 44 && x.one && x.count), `[${w}] one line, 44 px, the count is never cut`); ok(r.over <= 0 && r.cls < 0.01 && !errs.length, `[${w}] no overflow (${r.over}), CLS ${r.cls.toFixed(4)}`);
  ok(r.ts.includes(TH[0]) && !r.ts.some(t => /^UPDATE/.test(t)), `[${w}] the wire slug is gone on the page`);
  ok(r.meta.length > 2 && r.meta.every(m => m.ok), `[${w}] age and ladder label in full on ${r.meta.length} rows`);
  // the longest case, forced: long source + topic tag + "Single source"
  const f = await p.evaluate(() => { const e = document.querySelector('.toh-strip .meta-split'), l = e.querySelector('.meta-lead'), c = e.querySelector('.meta-count'); l.textContent = 'Business & Markets · The Northern Counties Evening Telegraph and Observer'; c.textContent = ' · 45m ago · Single source'; const a = c.getBoundingClientRect(), q = e.getBoundingClientRect(); return { cut: l.scrollWidth > l.clientWidth, in: a.right <= q.right + 0.6 && a.width > 60 && c.scrollWidth <= Math.ceil(a.width) + 1 }; });
  ok(f.in && (w > 700 || f.cut), `[${w}] long source + tag + "Single source": the source shrinks, the age stays whole`); await ctx.close();
}
await b.close(); console.log(fail ? `\nFAIL (${fail})` : '\nROW TEXT R91/R92: ALL PASS'); process.exit(fail ? 1 : 0);
