// V1d (AU): the 127px "Local Teams" box (which sat ABOVE the hero and pushed Top Stories down) is
// removed; a compact "My Teams" list of ≤3 rows (≤72px each) renders AFTER Top Stories, built from
// feed items that genuinely name a followed team (_favTeam). Injects team-named sports stories and
// relies on the app's default followed teams (which include UK Basketball = "Kentucky").
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from '../visual/realfix.mjs';

const BASE = (process.env.BASE || 'http://localhost:8137') + '/?debug=1';
const iso = m => new Date(Date.now() - m * 60000).toISOString();
const EXTRA = { sports: [
  { title: 'Kentucky routs Duke 90-70 behind a freshman star', link: 'https://ex.com/sports/uk', pubDate: iso(20), img: '', desc: 'college basketball recap', source: 'ESPN' },
  { title: 'Kentucky survives a late rally to stay unbeaten', link: 'https://ex.com/sports/uk2', pubDate: iso(42), img: '', desc: 'college basketball', source: 'CBS Sports' },
] };
const browser = await chromium.launch();
let fail = 0;
const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };

const ctx = await browser.newContext({ viewport: { width: 1366, height: 892 }, deviceScaleFactor: 1 });
const p = await ctx.newPage();
await installRealFixtures(p, { distinctImages: true, extraItems: EXTRA });
await p.goto(BASE, { waitUntil: 'domcontentloaded' });
await p.evaluate(() => window.__nav && window.__nav('sports')).catch(() => {});
await p.waitForTimeout(2800);
const r = await p.evaluate(() => {
  const list = document.querySelector('.my-teams-list');
  const rows = list ? [...list.querySelectorAll('.my-teams-row')] : [];
  const hero = document.querySelector('.sports-hero-title');
  return {
    ltBoxPresent: !!document.querySelector('.lt-panel'),
    listPresent: !!list,
    nRows: rows.length,
    maxRowH: rows.length ? Math.max(...rows.map(x => Math.round(x.getBoundingClientRect().height))) : null,
    teamLabels: rows.map(x => (x.querySelector('.my-teams-row-team') || {}).textContent),
    listAfterHero: (list && hero) ? (list.getBoundingClientRect().top > hero.getBoundingClientRect().top) : null,
  };
});
await ctx.close();
await browser.close();

ok(!r.ltBoxPresent, `127px Local Teams box removed (.lt-panel present=${r.ltBoxPresent})`);
ok(r.listPresent && r.nRows >= 1 && r.nRows <= 3, `My Teams list present, ≤3 rows (${r.nRows})`);
ok(r.maxRowH != null && r.maxRowH <= 72, `each row ≤72px (max=${r.maxRowH})`);
ok(r.teamLabels.length > 0 && r.teamLabels.every(t => t && t.trim().length > 0), `every row names a followed team (${JSON.stringify(r.teamLabels)})`);
ok(r.listAfterHero === true, `list renders AFTER Top Stories (below the hero)`);

console.log(`\nMY-TEAMS-LIST-V1D — ${fail ? fail + ' FAIL' : 'ALL PASS'}`);
process.exit(fail ? 1 : 0);
