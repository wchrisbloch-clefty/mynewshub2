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
const iso = m => new Date(Date.now() - m * 60000).toISOString();
let n = 0;
const g = (title, feeds, minAgo) => ({ title, feeds, link: `https://ex.com/dec12/${++n}`, pubDate: iso(minAgo), img: '', desc: 'Dec 12 fixture' });
const CORE5 = [0, 1, 2, 6, 7];
const GENERAL = [
  g('Blasts at Serbian arms plant kill 11, injure more than 1,600', CORE5, 12),
  g('Israeli strikes kill dozens across Gaza as ceasefire talks stall', [0, 1, 6, 7], 40),
  g('Trump urges Zelenskiy to go to Moscow for peace talks', [0, 6, 3], 50),
  g('Senate passes stopgap bill as Schumer and Thune strike deal', [1, 2, 7], 35),
  g('Federal Reserve signals pause as inflation cools in November', [0, 2, 6], 55),
  g('Wildfire forces evacuation of thousands near Los Angeles foothills', [1, 6, 7], 25),
  g('Supreme Court agrees to hear challenge to birthright citizenship order', [0, 2, 7], 70),
  g('Earthquake of magnitude 6.8 strikes off northern Japan coast', [1, 2, 6], 45),
  g('NATO ministers meet in Brussels on Ukraine air defence package', [0, 7, 4], 80),
  g('Trump cheered at Army-Navy game ahead of coin toss', [2], 37),
  g('Lacey Turner forced to withdraw from Strictly after injury', [3, 4], 30),
  g('Fort Bend Elkins vs Houston Math Science & Tech Boys Soccer - Dec 12, 2026', [4, 5], 20),
];
const sp = (title, minAgo) => ({ title, link: `https://ex.com/dec12s/${++n}`, pubDate: iso(minAgo), img: '', desc: 'Dec 12 sports fixture', perFeedLink: true });
const SPORTS = [
  sp('LSU fires coach Brian Kelly after blowout loss to Texas A&M', 30),
  sp('Texans star Nico Collins ruled out with torn ACL', 25),
  sp('Jaguars rule out Parker Washington; J.K. Dobbins to play', 40),
  sp('Lions place Penei Sewell on injured reserve with knee sprain', 50),
  sp('Yankees agree to six-year deal with ace free agent pitcher', 60),
  sp('NBA suspends Knicks forward two games for altercation', 70),
  sp('Chiefs sign veteran kicker after injury to starter', 35),
  sp('Bruins trade captain to Oilers in blockbuster deal', 45),
  sp('Kentucky vs. Louisville prediction, pick, odds, spread', 20),
];
const EXTRA = { general: GENERAL, sports: SPORTS };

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
    const firstRailIsTH = !!(railMods[0] && (railMods[0].matches('.th-mod') || railMods[0].querySelector('.th-mod')));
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
ok(hw.inRail && hw.firstRailIsTH, 'Home 1366: Top Headlines is the first rail module');
for (const [re, lbl] of [[/serbian arms plant/, 'Serbia'], [/strikes kill dozens across gaza/, 'Gaza'], [/urges zelenskiy/, 'Trump–Zelenskiy']]) ok(count(hw.titles, re) === 1, `Home 1366: ${lbl} appears once across main + rail (${count(hw.titles, re)})`);
ok(!hw.thRows.some(x => /Army-Navy|Strictly|Boys Soccer/.test(x.t)), 'Home 1366: Army-Navy / Strictly / Boys Soccer not in Top Headlines');
const serb = hw.thRows.find(x => /Serbian/.test(x.t));
ok(!serb || serb.dot, `Home 1366: Serbia row (if in Top Headlines) carries the red dot (${serb ? 'in TH' : 'placed in Top Stories'})`);
ok(hw.thRows.filter(x => x.top < 892).length >= 6, `Home 1366: ≥6 Top Headlines rows above y=892 (${hw.thRows.filter(x => x.top < 892).length})`);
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
