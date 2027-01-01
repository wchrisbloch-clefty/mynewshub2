// AV.2 A2 — TOP HEADLINES in the real render path. Injects a Dec-12-style General set through the
// shared fixtures (per-feed carriage → real outlet counts; BBC/NPR/Fox/Guardian/Axios are core) and
// checks, on Home + every category page:
//   • no Breaking strip / Developing rail anywhere (main column or rail);
//   • Top Headlines is the FIRST rail module on wide (1366) and sits directly after Top Stories on
//     narrow (820 / 390 phone Home);
//   • Serbia / Gaza / Trump–Zelenskiy appear ONCE across main column + rail; Army-Navy coin toss,
//     "Strictly" and the "Boys Soccer" game thread never appear in Top Headlines; Serbia has the dot;
//   • ≥6 Top Headlines rows above y=892 at 1366×892 on Home;
//   • the rows hold their order across the settle window (no reorder after first paint).
// Sandbox = MOCKED (fixtures); live composition NEEDS-DEVICE.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';

const BASE = (process.env.BASE || 'http://localhost:8137') + '/?debug=1';
import { EXTRA } from './dec12fix.mjs';

const browser = await chromium.launch();
let fail = 0; const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };

async function visit(route, w, h) {
  const mob = w <= 640;
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: mob, hasTouch: w <= 1366 });
  const p = await ctx.newPage();
  await installRealFixtures(p, { distinctImages: true, extraItems: EXTRA });
  await p.goto(BASE, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => typeof window.__nav === 'function', { timeout: 12000 }).catch(() => {});
  if (route !== 'general') await p.evaluate(r => window.__nav(r), route).catch(() => {});
  await p.waitForTimeout(2400);
  const snap = () => p.evaluate(() => [...document.querySelectorAll('.th-row .th-title')].map(e => e.textContent.trim()));
  const first = await snap();
  await p.waitForTimeout(2500);
  const r = await p.evaluate(() => {
    const norm = t => (t || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(' ').slice(0, 6).join(' ');
    const th = document.querySelector('.th-mod');
    const rows = [...document.querySelectorAll('.th-row')];
    const railMods = [...document.querySelectorAll('.sidebar > *, .srail > *')].filter(e => e.getBoundingClientRect().height > 0);
    const firstMod = railMods.filter(e => !e.matches('.gl-mod'))[0]; const firstRailIsTH = !!(firstMod && (firstMod.matches('.th-mod') || firstMod.querySelector('.th-mod')));
    const main = document.querySelector('.feed-col, .mobile-home, .sports-page');
    const toh = document.querySelector('.toh-strip, .mh-topstories');
    const afterTop = !!(th && toh && (toh.compareDocumentPosition(th) & Node.DOCUMENT_POSITION_FOLLOWING));
    const titles = [...document.querySelectorAll('.th-title, .toh-lead-title, .toh-compact-title, .toh-text-title, .toh-title, .snap-title, .mh-title, .mh-compact-title, .almv-title')].map(e => norm(e.textContent)).filter(Boolean);
    return {
      legacy: document.querySelectorAll('.brk-strip, .dev-rail, .mh-brk-strip').length,
      thRows: rows.map(e => ({ t: e.querySelector('.th-title').textContent.trim(), dot: e.dataset.breaking === '1', top: e.getBoundingClientRect().top })),
      inRail: !!(th && th.closest('.sidebar, .srail')), inMain: !!(th && main && main.contains(th) && !th.closest('.sidebar')),
      firstRailIsTH, afterTop, titles,
    };
  });
  await ctx.close();
  return { ...r, stable: JSON.stringify(first) === JSON.stringify(r.thRows.map(x => x.t)) };
}

const count = (titles, re) => titles.filter(t => re.test(t)).length;

// Home — wide
const hw = await visit('general', 1366, 892);
console.log('Home 1366 TH:', hw.thRows.map(x => (x.dot ? '● ' : '') + x.t.slice(0, 50)));
ok(hw.legacy === 0, 'Home 1366: no Breaking strip / Developing rail');
ok(hw.inRail && hw.firstRailIsTH, 'Home 1366: Top Headlines is the first rail module after Today (R165)');
for (const [re, lbl] of [[/serbian arms plant/, 'Serbia'], [/strikes kill dozens across gaza/, 'Gaza'], [/urges zelenskiy/, 'Trump–Zelenskiy']]) ok(count(hw.titles, re) === 1, `Home 1366: ${lbl} appears once across main + rail (${count(hw.titles, re)})`);
ok(!hw.thRows.some(x => /Army-Navy|Strictly|Boys Soccer/.test(x.t)), 'Home 1366: Army-Navy / Strictly / Boys Soccer not in Top Headlines');
const serb = hw.thRows.find(x => /Serbian/.test(x.t));
ok(!serb || serb.dot, `Home 1366: Serbia row (if in Top Headlines) carries the red dot (${serb ? 'in TH' : 'placed in Top Stories'})`);
// AV.2 A4b: no rail module is taller than 5 rows (Show more reveals up to 8); ≥6 RAIL rows above the
// fold is now asserted across the whole rail by density-a4b.
ok(hw.thRows.filter(x => x.top < 892).length >= 4, `Home 1366: Top Headlines shows 4 of its rows above y=892 (R165: Today stands above it) (${hw.thRows.filter(x => x.top < 892).length})`);
ok(hw.stable, 'Home 1366: Top Headlines order unchanged across the settle window');

// Home — narrow (iPad portrait FeedPage) and phone (MobileHome)
for (const [w, h] of [[820, 1180], [390, 844]]) {
  const r = await visit('general', w, h);
  ok(r.legacy === 0, `Home ${w}: no Breaking strip / Developing rail`);
  ok(r.thRows.length > 0 && !r.inRail && r.afterTop, `Home ${w}: Top Headlines inline, directly after Top Stories (rows=${r.thRows.length})`);
  ok(r.thRows.length <= 5, `Home ${w}: ≤5 rows before "Show more" (${r.thRows.length})`);
}

// Sports: Top Headlines leads the Sports rail; betting framing never a headline.
const sw = await visit('sports', 1366, 892);
console.log('Sports 1366 TH:', sw.thRows.map(x => x.t.slice(0, 50)));
ok(sw.thRows.length >= 3 && sw.inRail && sw.firstRailIsTH, `Sports 1366: Top Headlines (rows=${sw.thRows.length}) is the first Sports rail module`);
ok(!sw.thRows.some(x => /prediction, pick/.test(x.t)), 'Sports 1366: betting framing not in Top Headlines');
// Every category page: no legacy surfaces; when Top Headlines renders on wide it is the first rail module.
for (const route of ['business', 'bloom', 'tech', 'health', 'popculture', 'sports']) {
  const r = await visit(route, 1366, 892);
  ok(r.legacy === 0, `${route} 1366: no Breaking strip / Developing rail`);
  ok(!r.thRows.length || (r.inRail && r.firstRailIsTH), `${route} 1366: Top Headlines (rows=${r.thRows.length}) is the first rail module when present`);
}
await browser.close();
console.log(fail ? `\nTOP-HEADLINES-DOM-A2: ${fail} FAIL` : '\nTOP-HEADLINES-DOM-A2: ALL PASS');
process.exit(fail ? 1 : 0);
