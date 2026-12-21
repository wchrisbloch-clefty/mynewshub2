// W1 (AV): counts sweep — no visible article/story/item count anywhere it isn't a credibility signal
// or a user-owned badge. Scans each page's visible text for /\b\d+\s+(articles|stories|items)\b/i and
// checks the category/league tabs carry no trailing count. "N outlets"/"N sources" (credibility) and
// transient "N new stories" notification pills are allowed. Shared fixtures + dist server (:8137).
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';

const BASE = (process.env.BASE || 'http://localhost:8137') + '/?debug=1';
const browser = await chromium.launch();
let fail = 0;
const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };
const COUNT_RE = /\b\d+\s+(articles|stories|items)\b/i;
const ROUTES = ['general', 'business', 'bloom', 'tech', 'sports', 'health', 'popculture', 'briefing', 'podcasts', 'sources', 'saved'];

async function scan(route, w) {
  const ctx = await browser.newContext({ viewport: { width: w, height: 900 }, deviceScaleFactor: 1, isMobile: w < 700, hasTouch: w < 700 });
  const p = await ctx.newPage();
  await installRealFixtures(p, { distinctImages: true });
  await p.goto(BASE, { waitUntil: 'domcontentloaded' });
  if (route !== 'general') await p.evaluate(r => window.__nav && window.__nav(r), route).catch(() => {});
  await p.waitForTimeout(w < 700 ? 1400 : 1100);
  const r = await p.evaluate(() => {
    // visible text minus transient "N new stories" notification pills (a user-facing new-content badge)
    const strip = (el) => { el.querySelectorAll('.new-stories-pill, .nsp-dot, [class*="new-stories"], [class*="debug"], .dbg-overlay' /* K1: the ?debug=1 Connections diagnostic line ("why: … · 3 stories") is instrumentation, not page copy — same exclusion as consistency-sweep */).forEach(n => n.remove()); return el.innerText || ''; };
    const body = document.body.cloneNode(true);
    const text = strip(body);
    // tabs: category chip-row + sports league tabs must have no digit-only count suffix
    const tabEls = [...document.querySelectorAll('.cat-chip, .sport-tab, .nav-tab, .cat-chip-count, .sport-league-count')];
    const tabCounts = tabEls.map(e => (e.textContent || '').trim()).filter(t => /\b\d+\b/.test(t) && !/outlet|source|min|%|:/i.test(t));
    return { text, tabCounts };
  });
  await ctx.close();
  const m = r.text.match(COUNT_RE);
  ok(!m, `[${route} ${w}] no "N articles/stories/items" (${m ? 'found: ' + m[0] : 'clean'})`);
  if (r.tabCounts.length) ok(false, `[${route} ${w}] tab/count element still shows a number: ${r.tabCounts.slice(0, 3).join(' | ')}`);
}

for (const w of [390, 1366]) for (const route of ROUTES) await scan(route, w);

// More menu: the toggle button reads "More", never "More (N)"
{
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 }, deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  await installRealFixtures(p);
  await p.goto(BASE, { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1000);
  const moreTxt = await p.evaluate(() => { const b = document.querySelector('.nav-more-btn'); return b ? (b.textContent || '').trim() : null; });
  await ctx.close();
  ok(moreTxt === null || !/\(\s*\d+\s*\)/.test(moreTxt), `More button has no count ("${moreTxt}")`);
}

console.log(`\nCOUNTS-SWEEP-W1 — ${fail ? fail + ' FAIL' : 'ALL PASS'}`);
await browser.close();
process.exit(fail ? 1 : 0);
