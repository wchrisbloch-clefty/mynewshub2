// V1b (AU): the Sports league row is the shared executive tab bar (ChipRow variant="tabs"), and the
// followed-teams "My Teams" strip replaces the heavy pill ribbon — a fixed label + a borderless
// horizontal scroll of 20px ESPN-logo items (neutral --text2 monogram fallback, no coloured initials
// circles). Seeds a followed-teams fixture (no "real data" wait). Acceptance: Sports chrome
// (scores+tabs+My Teams) ≤230px and first headline <560px @1366; tab row and My Teams strip each
// ≤45/44px one line @390; team items carry no border; monogram is neutral.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';

const BASE = (process.env.BASE || 'http://localhost:8137') + '/?debug=1';
const SEED = [
  { name: 'Texans', league: 'nfl' }, { name: 'Rockets', league: 'nba' }, { name: 'Astros', league: 'mlb' },
  { name: 'Braves', league: 'mlb' }, { name: 'Kentucky', league: 'cbb' }, { name: 'Kentucky', league: 'cfb' },
  { name: 'Clemson', league: 'cfb' },
];
const browser = await chromium.launch();
let fail = 0;
const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };

for (const [w, h] of [[1366, 892], [390, 844]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: w <= 640, hasTouch: w <= 640 });
  const p = await ctx.newPage();
  await p.addInitScript(seed => { try { localStorage.setItem('myTeams', JSON.stringify(seed)); } catch { /* */ } }, SEED);
  await installRealFixtures(p, { distinctImages: true });
  await p.goto(BASE, { waitUntil: 'domcontentloaded' });
  await p.evaluate(() => window.__nav && window.__nav('sports')).catch(() => {});
  await p.waitForTimeout(2600);
  const r = await p.evaluate(() => {
    const H = s => { const e = document.querySelector(s); return e ? e.getBoundingClientRect() : null; };
    const tabsEl = document.querySelector('.cat-chip-row.tabs');
    const stripEl = document.querySelector('.my-teams-strip');
    const tabs = tabsEl && tabsEl.getBoundingClientRect();
    const strip = stripEl && stripEl.getBoundingClientRect();
    const items = stripEl ? [...stripEl.querySelectorAll('.my-teams-item')] : [];
    const maxBorder = items.length ? Math.max(...items.map(i => { const c = getComputedStyle(i); return parseFloat(c.borderTopWidth) + parseFloat(c.borderBottomWidth) + parseFloat(c.borderLeftWidth) + parseFloat(c.borderRightWidth); })) : 0;
    const phColors = [...new Set([...document.querySelectorAll('.team-logo-ph')].map(e => getComputedStyle(e).color))];
    const scores = H('.sports-score-strip') || H('.sports-score-strip.empty');
    const hero = H('.sports-hero-title');
    const chromeTop = scores ? scores.top : (tabs ? tabs.top : null);
    const chromeBottom = strip ? strip.bottom : (tabs ? tabs.bottom : null);
    return {
      tabsPresent: !!tabsEl, tabsH: tabs ? Math.round(tabs.height) : null,
      stripPresent: !!stripEl, stripH: strip ? Math.round(strip.height) : null,
      label: stripEl ? (stripEl.querySelector('.my-teams-strip-label') || {}).textContent : null,
      nItems: items.length, maxBorder,
      neutralMono: phColors.every(c => c !== 'rgb(18, 85, 140)'), // not --accent
      chrome: (chromeTop != null && chromeBottom != null) ? Math.round(chromeBottom - chromeTop) : null,
      heroTop: hero ? Math.round(hero.top) : null,
    };
  });
  await ctx.close();
  if (w === 1366) {
    ok(r.tabsPresent && r.stripPresent && r.nItems >= 5, `[sports ${w}] league tabs + My Teams strip (${r.nItems} teams), label "${r.label}"`);
    ok(r.maxBorder === 0 && r.neutralMono, `[sports ${w}] team items borderless + neutral monogram`);
    ok(r.chrome != null && r.chrome <= 230, `[sports ${w}] chrome (scores+tabs+MyTeams) ≤230px (${r.chrome})`);
    ok(r.heroTop != null && r.heroTop < 560, `[sports ${w}] first headline top <560px (${r.heroTop})`);
  } else {
    ok(r.tabsPresent && r.tabsH <= 45, `[sports ${w}] league tab row one line ≤45px (${r.tabsH})`);
    ok(r.stripPresent && r.stripH <= 44, `[sports ${w}] My Teams strip one line ≤44px (${r.stripH})`);
    ok(r.maxBorder === 0 && r.neutralMono, `[sports ${w}] team items borderless + neutral monogram`);
  }
}

console.log(`\nEXEC-MYTEAMS-V1B — ${fail ? fail + ' FAIL' : 'ALL PASS'}`);
await browser.close();
process.exit(fail ? 1 : 0);
