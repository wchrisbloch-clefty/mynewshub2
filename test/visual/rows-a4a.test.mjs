// AV.2 A4a (D7) — the STANDARD row in the real render: headline + ONE meta line with the ghost
// Ask/Save ON that line. Text-only row ≤88 CSS px, thumbnail row ≤108, no blank gap (>8px) between the
// headline and its meta line, actions vertically inside the meta line, and every Ask/Save/sources
// control keeps a ≥44px EFFECTIVE touch target (box + ::after hit area, as the device report counts).
// Home, Energy, Sports × 1366 / 820 / 390. MOCKED fixtures (images served locally).
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';
import { EXTRA } from './dec12fix.mjs';

const BASE = (process.env.BASE || 'http://localhost:8137') + '/?debug=1';
const iso = m => new Date(Date.now() - m * 60000).toISOString(); let n = 0;
const en = (title, m) => ({ title, link: `https://ex.com/a4e/${++n}`, pubDate: iso(m), img: '', desc: 'Energy fixture' });
const ENERGY = ['ERCOT issues conservation appeal as winter demand climbs past forecast', 'Permian crude output hits record as drilling efficiency gains offset rig cuts', 'Midstream operator expands natural gas pipeline capacity to Gulf Coast LNG terminals', 'Refinery outage on the Gulf Coast lifts gasoline futures and downstream margins', 'Utility files plan to add gas peakers and batteries for data center load growth', 'Clean energy developers race to start solar and wind projects before credit cutoff', 'Oil prices rise as OPEC+ signals output restraint into first quarter', 'Federal regulators propose new permitting rule for interstate transmission lines'].map((t, i) => en(t, 20 + i * 15));
const b = await chromium.launch();
let fail = 0; const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };

for (const route of ['general', 'bloom', 'sports']) for (const [w, h] of [[1366, 892], [820, 1180], [390, 844]]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: w <= 640, hasTouch: w <= 1366 });
  const p = await ctx.newPage();
  await p.route('**img.example.com**', r => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="270"><rect width="480" height="270" fill="#456"/></svg>' }));
  await installRealFixtures(p, { distinctImages: true, extraItems: { ...EXTRA, bloom: ENERGY } });
  await p.goto(BASE, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => typeof window.__nav === 'function', { timeout: 12000 }).catch(() => {});
  if (route !== 'general') await p.evaluate(r => window.__nav(r), route).catch(() => {});
  await p.waitForTimeout(3500);
  const r = await p.evaluate(() => {
    const vis = e => e.getBoundingClientRect().height > 0;
    const rows = [...document.querySelectorAll('.snap-card.snap-row:not(.snap-lead)')].filter(e => vis(e) && !e.closest('.sidebar, .srail, .toh-strip'));
    const eff = el => { const rc = el.getBoundingClientRect(); let hh = rc.height, ww = rc.width; for (const pe of ['::before', '::after']) { const s = getComputedStyle(el, pe); if (s.content && s.content !== 'none' && s.position === 'absolute') { const v = q => Math.abs(parseFloat(s[q]) || 0); hh = Math.max(hh, rc.height + v('top') + v('bottom')); ww = Math.max(ww, rc.width + v('left') + v('right')); } } return { h: hh, w: ww }; };
    return rows.slice(0, 12).map(e => {
      const rc = e.getBoundingClientRect(); const t = e.querySelector('.snap-title'); const f = e.querySelector('.snap-foot');
      const thumb = e.querySelector('.snap-thumb'); const hasThumb = !!(thumb && thumb.getBoundingClientRect().width > 0);
      const acts = [...e.querySelectorAll('.snap-ask, .snap-save, .snap-sources-btn')].filter(vis);
      const fr = f.getBoundingClientRect();
      return { h: Math.round(rc.height), hasThumb, gap: Math.round(fr.top - t.getBoundingClientRect().bottom),
        actsOnMeta: acts.every(a => { const ar = a.getBoundingClientRect(); const c = (ar.top + ar.bottom) / 2; return c >= fr.top - 1 && c <= fr.bottom + 1; }),
        minTap: Math.min(...acts.map(a => Math.min(eff(a).h, eff(a).w)), 99), snippet: !!e.querySelector('.snap-snippet'), topMeta: !!e.querySelector('.snap-meta'),
        title: (t.textContent || '').slice(0, 40) };
    });
  });
  const tag = `${route} ${w}`;
  if (!r.length) { ok(route === 'bloom' && w >= 1101 ? true : false, `${tag}: standard rows present (${r.length})`); await ctx.close(); continue; }
  const bad = r.filter(x => x.h > (x.hasThumb ? 108 : 88));
  ok(bad.length === 0, `${tag}: ${r.length} rows ≤88 (text) / ≤108 (thumb) — max ${Math.max(...r.map(x => x.h))}px${bad.length ? ' ' + JSON.stringify(bad.slice(0, 2)) : ''}`);
  ok(r.every(x => x.gap <= 8), `${tag}: no blank gap between headline and meta (max ${Math.max(...r.map(x => x.gap))}px)`);
  ok(r.every(x => x.actsOnMeta), `${tag}: Ask/Save/sources sit on the meta line`);
  ok(r.every(x => !x.snippet && !x.topMeta), `${tag}: no deck / no second meta row on a standard row`);
  if (w <= 1366) ok(r.every(x => x.minTap >= 44), `${tag}: every row control ≥44px effective (min ${Math.min(...r.map(x => x.minTap))})`);
  console.log(`   ${tag}: heights ${r.map(x => x.h + (x.hasThumb ? 'T' : '')).join(' ')}`);
  await ctx.close();
}
await b.close();
console.log(fail ? `\nROWS-A4A: ${fail} FAIL` : '\nROWS-A4A: ALL PASS');
process.exit(fail ? 1 : 0);
