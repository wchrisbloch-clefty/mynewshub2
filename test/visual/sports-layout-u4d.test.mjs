// U4d: Sports page layout acceptance. The league row + Following row are each ONE line of ≤36px
// pills and together ≤96px at the desktop width CB framed (1366; also checked at 820); the first Top
// Stories headline (the hero title) sits at or above y=760 at 1366×892, 820×1180 and 390×844; and
// NO State of Play renders on the Sports category page. Uses the shared fixtures + dist server.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';

const BASE = (process.env.BASE || 'http://localhost:8137') + '/?debug=1';
const browser = await chromium.launch();
let fail = 0;
const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };

async function measure(w, h) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: w <= 640, hasTouch: w <= 640 });
  const p = await ctx.newPage();
  await installRealFixtures(p, { distinctImages: true });
  await p.goto(BASE, { waitUntil: 'domcontentloaded' });
  await p.evaluate(() => window.__nav && window.__nav('sports')).catch(() => {});
  await p.waitForTimeout(2800);
  const r = await p.evaluate(() => {
    const league = document.querySelector('.sport-tabs.sport-index');
    const foll = document.querySelector('.my-teams-ribbon');
    const hero = document.querySelector('.sports-hero-title');
    const lr = league && league.getBoundingClientRect();
    const fr = foll && foll.getBoundingClientRect();
    return {
      sopNodes: document.querySelectorAll('.sports-sop-hoist, .sidebar-sop, .sop-hoist, .sop-mobile').length,
      combined: (lr && fr) ? Math.round(fr.bottom - lr.top) : null,
      leagueH: lr ? Math.round(lr.height) : null,
      heroTop: hero ? Math.round(hero.getBoundingClientRect().top) : null,
    };
  });
  await ctx.close();
  return r;
}

for (const [w, h] of [[1366, 892], [820, 1180], [390, 844]]) {
  const r = await measure(w, h);
  ok(r.sopNodes === 0, `[sports ${w}] no State of Play rendered (${r.sopNodes} SoP nodes)`);
  ok(r.heroTop != null && r.heroTop <= 760, `[sports ${w}] first Top Stories headline at/above y=760 (top=${r.heroTop})`);
  if (w >= 641) ok(r.combined != null && r.combined <= 96, `[sports ${w}] league + Following rows together ≤96px (combined=${r.combined}, leagueRow=${r.leagueH})`);
}

console.log(`\nSPORTS-LAYOUT-U4D — ${fail ? fail + ' FAIL' : 'ALL PASS'}`);
await browser.close();
process.exit(fail ? 1 : 0);
