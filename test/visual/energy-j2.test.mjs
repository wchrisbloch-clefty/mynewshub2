// AV.2 J2 (D5 + D10 clamp) — Energy in the real render: Top Headlines on Energy "All" AND every Energy
// sub-tab (≥3 rows, or the parent-category fallback); 0 duplicate stories across main + rail INCLUDING
// Trending rows; a text hero clamps with an ellipsis (no unmarked mid-phrase cut). MOCKED fixtures.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';
import { EXTRA } from './dec12fix.mjs';
// Energy trade press (single outlet each, like the live feed) — enough stories that the page has a
// remainder after Top Stories, so Top Headlines' thin-lane fill is exercised on every sub-tab.
const iso = m => new Date(Date.now() - m * 60000).toISOString(); let n = 0;
const en = (title, m) => ({ title, link: `https://ex.com/j2e/${++n}`, pubDate: iso(m), img: '', desc: 'Energy fixture' });
const ENERGY = [
  en('ERCOT issues conservation appeal as winter demand climbs past forecast', 25),
  en('Permian crude output hits record as drilling efficiency gains offset rig cuts', 40),
  en('Midstream operator expands natural gas pipeline capacity to Gulf Coast LNG terminals', 55),
  en('Refinery outage on the Gulf Coast lifts gasoline futures and downstream margins', 65),
  en('Utility files plan to add gas peakers and batteries for data center load growth', 80),
  en('Clean energy developers race to start solar and wind projects before credit cutoff', 95),
  en('Oil prices rise as OPEC+ signals output restraint into first quarter', 110),
  en('Federal regulators propose new permitting rule for interstate transmission lines', 125),
];
const EXTRA_E = { ...EXTRA, bloom: ENERGY };

const BASE = (process.env.BASE || 'http://localhost:8137') + '/?debug=1';
const SUBS = ['All', 'Oil & Gas', 'Upstream', 'Midstream', 'Downstream', 'Power & Utilities', 'Data Centers', 'Clean Energy', 'Markets', 'Policy'];
const b = await chromium.launch();
let fail = 0; const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };

const probe = p => p.evaluate(() => {
  const vis = e => !!e && e.getBoundingClientRect().height > 0;
  const norm = t => (t || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(' ').slice(0, 7).join(' ');
  const titles = [...document.querySelectorAll('.th-title, .toh-lead-title, .toh-compact-title, .toh-text-title, .toh-title, .snap-title, .foryou-title, .almv-title, .conn-title, .tv2-row-term')].filter(vis).map(e => norm(e.textContent)).filter(t => t.split(' ').length >= 4);
  const seen = {}; titles.forEach(t => { seen[t] = (seen[t] || 0) + 1; });
  const hero = document.querySelector('.toh-card-noimg .toh-title');
  const cs = hero ? getComputedStyle(hero) : null;
  return { th: [...document.querySelectorAll('.th-mod .th-row')].filter(vis).length, thInRail: !!document.querySelector('.sidebar .th-mod'),
    dupes: Object.entries(seen).filter(([, c]) => c > 1).map(([t, c]) => `${t} ×${c}`),
    heroClamp: cs ? (cs.webkitLineClamp || cs.getPropertyValue('-webkit-line-clamp')) : 'no-text-hero',
    heroClipped: hero ? hero.scrollHeight > hero.clientHeight + 1 : false };
});

for (const [w, h] of [[1366, 892], [390, 844]]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: w <= 640, hasTouch: true });
  const p = await ctx.newPage();
  await installRealFixtures(p, { distinctImages: true, extraItems: EXTRA_E });
  await p.goto(BASE, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => typeof window.__nav === 'function', { timeout: 12000 }).catch(() => {});
  await p.evaluate(() => window.__nav('bloom')).catch(() => {});
  await p.waitForTimeout(4000);
  for (const sub of SUBS) {
    if (sub !== 'All') {
      const clicked = await p.evaluate(l => { const c = [...document.querySelectorAll('.cat-chip')].find(x => (x.textContent || '').trim() === l); if (c) { c.click(); return true; } return false; }, sub);
      if (!clicked) { ok(false, `${w} Energy sub-tab "${sub}" chip exists`); continue; }
      await p.waitForTimeout(1200);
    }
    const r = await probe(p);
    ok(r.th >= 3, `${w} Energy › ${sub}: Top Headlines ≥3 rows (${r.th})${w >= 1101 ? (r.thInRail ? ' in the rail' : ' NOT in rail') : ''}`);
    if (w >= 1101) ok(r.thInRail, `${w} Energy › ${sub}: Top Headlines is in the rail`);
    ok(r.dupes.length === 0, `${w} Energy › ${sub}: 0 duplicates main↔rail incl. Trending ${r.dupes.length ? JSON.stringify(r.dupes) : ''}`);
    if (sub === 'All') ok(r.heroClamp === 'no-text-hero' || String(r.heroClamp) === '3', `${w} Energy text hero clamps at 3 lines with an ellipsis (line-clamp=${r.heroClamp})`);
  }
  await ctx.close();
}
await b.close();
console.log(fail ? `\nENERGY-J2: ${fail} FAIL` : '\nENERGY-J2: ALL PASS');
process.exit(fail ? 1 : 0);
