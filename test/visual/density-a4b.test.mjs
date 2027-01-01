// AV.2 A4b (D7) — page header, rail density and the scores strip, in the real render (?debug's own
// debug-only lines hidden, so they do not count). 1366×892 on Home / Energy / Sports: ≥6 main-column story rows and ≥6
// rail rows above y=892; rail rows ≤64px; no rail module taller than 5 rows; no dead gap >32px between
// rail modules or between two Latest rows; page header ≤48px with a GHOST Customize (no border, ≥44
// effective); the Home scores strip's "All →" is at its right end. 820 / 390: the same row / gap limits
// on the stacked rail. Reports headerHeight (ticker + nav + scores). MOCKED fixtures.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';
import { EXTRA } from './dec12fix.mjs';

const BASE = process.env.BASE || 'http://localhost:8137';
const iso = m => new Date(Date.now() - m * 60000).toISOString(); let n = 0;
const ENERGY = ['ERCOT issues conservation appeal as winter demand climbs past forecast', 'Permian crude output hits record as drilling efficiency gains offset rig cuts', 'Midstream operator expands natural gas pipeline capacity to Gulf Coast LNG terminals', 'Refinery outage on the Gulf Coast lifts gasoline futures and downstream margins', 'Utility files plan to add gas peakers and batteries for data center load growth', 'Clean energy developers race to start solar and wind projects before credit cutoff', 'Oil prices rise as OPEC+ signals output restraint into first quarter', 'Federal regulators propose new permitting rule for interstate transmission lines']
  .map((t, i) => ({ title: t, link: `https://ex.com/a4b/${++n}`, pubDate: iso(20 + i * 15), img: '', desc: 'Energy fixture' }));
const RAIL_ROW = '.th-row, .foryou-row, .almv-row, .tv2-row, .conn-row, .srail-move, .trend-ent-row, .gl-row'; // R66: the ROW (it used to match Sports Trending's whole module)
const b = await chromium.launch();
let fail = 0; const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };

for (const [w, h] of [[1366, 892], [820, 1180], [390, 844]]) for (const route of ['general', 'bloom', 'sports']) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: w <= 640, hasTouch: w <= 1366 });
  const p = await ctx.newPage();
  await p.route('**img.example.com**', r => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="270"><rect width="480" height="270" fill="#456"/></svg>' }));
  // CB's real follows include energy topics — seeded so For Me renders as on his device (live Trending
  // signals are egress-blocked here, so Trending rows are NEEDS-DEVICE).
  await p.addInitScript(() => { try { localStorage.setItem('v26_myTopics', JSON.stringify(['ercot', 'permian', 'lng', 'refinery', 'opec', 'grid', 'nato', 'supreme court'])); } catch {} });
  await installRealFixtures(p, { distinctImages: true, extraItems: { ...EXTRA, bloom: ENERGY } });
  await p.goto(BASE + '/?debug=1', { waitUntil: 'domcontentloaded' });
  await p.addStyleTag({ content: '.conn-debug{display:none!important}' }).catch(() => {}); // ?debug-only line, not user-visible
  await p.waitForFunction(() => typeof window.__nav === 'function', { timeout: 12000 }).catch(() => {});
  if (route !== 'general') await p.evaluate(r => window.__nav(r), route).catch(() => {});
  await p.waitForTimeout(3500);
  const r = await p.evaluate((RAIL_ROW) => {
    const vis = e => e.getBoundingClientRect().height > 0;
    const rail = document.querySelector('.sidebar');
    const main = document.querySelector('.hub-main');
    const mainRows = [...document.querySelectorAll('.toh-card-lead, .toh-text-row, .toh-compact-row, .snap-card, .sports-hero, .gn-card')].filter(e => vis(e) && !e.closest('.sidebar'));
    const railRows = [...document.querySelectorAll(RAIL_ROW)].filter(vis);
    const inRail = rail ? railRows.filter(e => rail.contains(e)) : [];
    const mods = rail ? [...rail.children].filter(vis) : [];
    const modGaps = []; for (let i = 1; i < mods.length; i++) modGaps.push({ g: Math.round(mods[i].getBoundingClientRect().top - mods[i - 1].getBoundingClientRect().bottom), pair: String(mods[i - 1].className).split(' ')[0] + '→' + String(mods[i].className).split(' ')[0] });
    const modRows = mods.filter(m => !m.querySelector('.tv2-row, .gl-row')).map(m => m.querySelectorAll(RAIL_ROW).length); const trendRows = mods.reduce((n, m) => Math.max(n, m.querySelectorAll('.tv2-row').length), 0); // Trending has its own cap: 10 (R45/R66)
    const latest = [...document.querySelectorAll('.snap-card.snap-row:not(.snap-lead)')].filter(e => vis(e) && !e.closest('.sidebar'));
    const rowGaps = []; for (let i = 1; i < latest.length; i++) { if (latest[i].previousElementSibling !== latest[i - 1]) continue; /* a time-group label between rows is not a dead gap */ const g = latest[i].getBoundingClientRect().top - latest[i - 1].getBoundingClientRect().bottom; if (g >= 0) rowGaps.push(Math.round(g)); }
    const hdr = [...document.querySelectorAll('.page-header-row')].find(vis);
    const cust = [...document.querySelectorAll('.page-customize-btn')].find(vis);
    let custEff = null; if (cust) { const rc = cust.getBoundingClientRect(); const a = getComputedStyle(cust, '::after'); const v = q => Math.abs(parseFloat(a[q]) || 0); custEff = { h: rc.height + v('top') + v('bottom'), w: rc.width + v('left') + v('right'), border: getComputedStyle(cust).borderTopWidth, text: cust.textContent.trim() }; }
    const strip = document.querySelector('.topbar-scores .home-scores');
    const kids = strip ? [...strip.children].filter(vis) : [];
    return {
      headerHeight: main ? Math.round(main.getBoundingClientRect().top + scrollY) : null,
      mainAbove: mainRows.filter(e => e.getBoundingClientRect().top < innerHeight).length,
      railAbove: inRail.filter(e => e.getBoundingClientRect().top < innerHeight).length,
      railRowMax: Math.max(0, ...railRows.map(e => Math.round(e.getBoundingClientRect().height))),
      modRowsMax: Math.max(0, ...modRows), trendRows, modGapMax: Math.max(0, ...modGaps.map(x => x.g)), modGapPairs: modGaps.filter(x => x.g > 32), rowGapMax: Math.max(0, ...rowGaps),
      hdrH: hdr ? Math.round(hdr.getBoundingClientRect().height) : null, custEff,
      allLast: kids.length ? kids[kids.length - 1].classList.contains('home-scores-see-all') : null,
    };
  }, RAIL_ROW);
  const tag = `${route} ${w}`;
  console.log(`   ${tag}: ${JSON.stringify(r)}`);
  if (w === 1366) {
    ok(r.mainAbove >= 6, `${tag}: ≥6 main-column story rows above y=892 (${r.mainAbove})`);
    ok(r.railAbove >= 6, `${tag}: ≥6 rail rows above y=892 (${r.railAbove})`);
    ok(r.modRowsMax <= 5, `${tag}: no rail module taller than 5 rows (${r.modRowsMax})`);
    ok(r.trendRows <= 8, `${tag}: Trending stays within its cap of 8 (${r.trendRows})`);
    ok(r.modGapMax <= 32, `${tag}: no dead gap >32px between rail modules (${r.modGapMax})`);
  }
  ok(r.railRowMax <= 64, `${tag}: rail rows ≤64px (max ${r.railRowMax})`);
  ok(r.rowGapMax <= 32, `${tag}: no gap >32px between two Latest rows (${r.rowGapMax})`);
  const hdrMax = w <= 640 && route !== 'general' ? 92 : 48; // R166: on a phone "What's happening" has its own 44 px row, it does not fit beside the name
  if (r.hdrH != null) ok(r.hdrH <= hdrMax, `${tag}: page header ≤${hdrMax}px (${r.hdrH})`);
  if (r.custEff) ok(r.custEff.border === '0px' && !r.custEff.text && r.custEff.h >= 44 && r.custEff.w >= 44, `${tag}: Customize is a ghost icon, ≥44 effective (${JSON.stringify(r.custEff)})`);
  if (route === 'general' && w >= 1101 && r.allLast != null) ok(r.allLast, `${tag}: scores strip "All →" sits at the right end`);
  await ctx.close();
}
await b.close();
console.log(fail ? `\nDENSITY-A4B: ${fail} FAIL` : '\nDENSITY-A4B: ALL PASS');
process.exit(fail ? 1 : 0);
