// AV.2 B6 (D11) — the card grammar in the real render (Home / Energy / Sports × 1366 / 390, light):
//   • no inline "+ Follow" chip, no topic tag, and no byline except on an opinion piece, on any card;
//   • every standard row carries ONE ghost "⋯" overflow (Follow source / Follow topic live there);
//   • ≤2 chip STYLES per page (a bordered neutral meta chip, a text accent label) — no filled pill,
//     no dot/pip chip, no dashed box (X Pulse is a plain row);
//   • 0 "Full Story ↗" strings; meta text ≥12px; the text hero has no border box.
// MOCKED fixtures.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';
import { EXTRA } from './dec12fix.mjs';
const iso = m => new Date(Date.now() - m * 60000).toISOString(); let n = 0;
const ENERGY = ['ERCOT issues conservation appeal as winter demand climbs past forecast', 'Permian crude output hits record as drilling efficiency gains offset rig cuts', 'Midstream operator expands natural gas pipeline capacity to Gulf Coast LNG terminals', 'Refinery outage on the Gulf Coast lifts gasoline futures and downstream margins', 'Utility files plan to add gas peakers and batteries for data center load growth', 'Clean energy developers race to start solar and wind projects before credit cutoff', 'Oil prices rise as OPEC+ signals output restraint into first quarter', 'Federal regulators propose new permitting rule for interstate transmission lines']
  .map((t, i) => ({ title: t, link: `https://ex.com/b6e/${++n}`, pubDate: iso(20 + i * 15), img: '', desc: 'Energy fixture' }));

const BASE = (process.env.BASE || 'http://localhost:8137') + '/?debug=1';
const b = await chromium.launch();
let fail = 0; const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };
const CHIP = '.snap-persp, .snap-opinion, .snap-live, .toh-why-inline, .sources-tag, .snap-tag, .follow-src-chip, .coverage-pips, .cov-pip, .xp-trigger, .snap-fav, .th-tag';
const META = '.snap-time, .snap-source, .snap-sources-n, .toh-meta, .toh-text-meta, .toh-compact-meta, .th-meta, .foryou-meta, .almv-foot, .conn-meta';

for (const route of ['general', 'bloom', 'sports']) for (const [w, h] of [[1366, 892], [390, 844]]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: w <= 640, hasTouch: w <= 1366 });
  const p = await ctx.newPage();
  await installRealFixtures(p, { distinctImages: true, extraItems: { ...EXTRA, bloom: ENERGY } });
  await p.goto(BASE, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => typeof window.__nav === 'function', { timeout: 12000 }).catch(() => {});
  if (route !== 'general') await p.evaluate(r => window.__nav(r), route).catch(() => {});
  await p.waitForTimeout(3500);
  const r = await p.evaluate(({ CHIP, META }) => {
    const vis = e => e.getBoundingClientRect().height > 0;
    const cards = [...document.querySelectorAll('.snap-card')].filter(vis);
    const rows = cards.filter(c => c.classList.contains('snap-row') && !c.classList.contains('snap-lead'));
    const sig = e => { const s = getComputedStyle(e); const border = parseFloat(s.borderTopWidth) > 0 && s.borderTopStyle !== 'none'; const fill = s.backgroundColor !== 'rgba(0, 0, 0, 0)' && s.backgroundColor !== 'transparent'; return (s.borderTopStyle === 'dashed' ? 'dashed' : border ? 'bordered' : fill ? 'filled' : 'text'); };
    const chips = [...document.querySelectorAll(CHIP)].filter(e => vis(e) && !e.closest('.sidebar .sidebar-section:not(.th-mod)'));
    const styles = [...new Set(chips.map(sig))];
    const metaMin = Math.min(99, ...[...document.querySelectorAll(META)].filter(vis).map(e => parseFloat(getComputedStyle(e).fontSize)));
    const hero = document.querySelector('.toh-card-noimg');
    const hs = hero ? getComputedStyle(hero) : null;
    return {
      cards: cards.length, rows: rows.length,
      followInline: cards.reduce((n, c) => n + c.querySelectorAll('.follow-src-chip').length, 0),
      topicTags: cards.reduce((n, c) => n + c.querySelectorAll('.snap-tag').length, 0),
      bylineNoOpinion: cards.filter(c => c.querySelector('.snap-byline') && !c.querySelector('.snap-opinion')).length,
      rowsWithMore: rows.filter(c => c.querySelector('.snap-more')).length,
      styles, fullStory: /Full Story ↗/.test(document.body.textContent || ''), metaMin,
      heroBox: hs ? (parseFloat(hs.borderLeftWidth) > 0 || parseFloat(hs.borderTopWidth) > 0) : false,
    };
  }, { CHIP, META });
  const tag = `${route} ${w}`;
  console.log(`   ${tag}: ${JSON.stringify(r)}`);
  ok(r.followInline === 0 && r.topicTags === 0, `${tag}: no inline "+ Follow" chip / topic tag on cards`);
  ok(r.bylineNoOpinion === 0, `${tag}: a byline only on an opinion piece`);
  ok(r.rows > 0 && r.rowsWithMore === r.rows, `${tag}: every standard row has the ⋯ overflow (${r.rowsWithMore}/${r.rows})`);
  ok(r.styles.length <= 2 && !r.styles.includes('dashed') && !r.styles.includes('filled'), `${tag}: ≤2 chip styles, none dashed / filled (${r.styles.join(', ') || 'none'})`);
  ok(!r.fullStory, `${tag}: 0 "Full Story ↗" strings`);
  ok(r.metaMin >= 12, `${tag}: meta text ≥12px (min ${r.metaMin})`);
  ok(!r.heroBox, `${tag}: the text hero has no border box`);
  await ctx.close();
}
await b.close();
console.log(fail ? `\nCARDS-B6: ${fail} FAIL` : '\nCARDS-B6: ALL PASS');
process.exit(fail ? 1 : 0);
