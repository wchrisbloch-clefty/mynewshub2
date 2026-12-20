// AQ3 — Sports and Briefing never show a bare empty box. Sports: the scoreboard renders and the news
// area shows real items (or borrowed sports stories) + Retry, never "Couldn't load". Briefing: when
// the AI summary is unavailable, a deterministic Quick digest (top-per-category) shows + Retry.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';
const BASE = (process.env.BASE || 'http://localhost:8137') + '/?debug=1';
let fail = 0; const ok = (c, m) => { if (c) console.log('PASS', m); else { fail++; console.log('FAIL', m); } };
const b = await chromium.launch();

// Sports: feeds slow/empty must not leave a blank news box.
{
  const ctx = await b.newContext({ viewport: { width: 1366, height: 892 }, deviceScaleFactor: 2 });
  await installRealFixtures(ctx);
  const p = await ctx.newPage();
  const sportItem = { title: 'Texans clinch the AFC South with a playoff win over the Colts', link: 'https://ex.com/sp1', pubDate: new Date().toISOString(), img: '', desc: 'x', source: 'ESPN' };
  await p.route('**/api/feed**', async (r) => { const req = r.request(); if (req.method() === 'POST') { let urls = []; try { urls = (JSON.parse(req.postData() || '{}').urls) || []; } catch {} return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ results: urls.map((u) => ({ url: u, items: /cbssports|espn|nfl|sport/i.test(u) ? [] : [sportItem], status: 200, ms: 5 })) }) }); } return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ items: [sportItem], status: 200 }) }); });
  await p.goto(BASE, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => typeof window.__nav === 'function', { timeout: 12000 }).catch(() => {});
  await p.evaluate(() => window.__nav('general')).catch(() => {}); await p.waitForTimeout(1500);
  await p.evaluate(() => window.__nav('sports')).catch(() => {}); await p.waitForTimeout(4000);
  const r = await p.evaluate(() => ({ scoreboard: !!document.querySelector('.sports-score-strip, .score-strip-scroll, .topbar-scores'), couldntLoad: (document.body.innerText || '').includes("Couldn't load Sports"), emptyBox: document.querySelectorAll('.empty-state').length, storyLinks: document.querySelectorAll('.feed-col a[href]').length }));
  ok(r.scoreboard, 'Sports: scoreboard always renders');
  ok(!r.couldntLoad, 'Sports: no "Couldn\'t load Sports" dead-end');
  ok(r.emptyBox === 0 && r.storyLinks > 3, `Sports: the column has content (${r.storyLinks} story links), no empty box`);
  await ctx.close();
}
// Briefing: AI unavailable → deterministic Quick digest.
{
  const ctx = await b.newContext({ viewport: { width: 1366, height: 892 }, deviceScaleFactor: 2 });
  await installRealFixtures(ctx, { batchStub: true });
  const p = await ctx.newPage();
  await p.goto(BASE, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => typeof window.__nav === 'function', { timeout: 12000 }).catch(() => {});
  await p.evaluate(() => window.__nav('general')).catch(() => {}); await p.waitForTimeout(2000);
  await p.evaluate(() => window.__nav('briefing')).catch(() => {}); await p.waitForTimeout(3000);
  const r = await p.evaluate(() => ({ quick: !!document.querySelector('.briefing-quick'), cats: document.querySelectorAll('.briefing-quick-cat').length, items: document.querySelectorAll('.briefing-quick-list li').length, retry: !!document.querySelector('.briefing-quick .sport-retry-inline') }));
  // R11 (#230) replaced the per-category Quick digest with the deterministic "5 things" (one cluster
  // pass across categories, no per-category headings) — so the never-blank guarantee is 5 rows, not ≥3
  // category headings. (This line failed on main since #230; fixed in R13.)
  ok(r.quick && r.items >= 5, `Briefing: deterministic 5 things show (${r.items} items, ${r.cats} category headings)`);
  ok(r.retry, 'Briefing: Quick digest carries a Retry');
  await ctx.close();
}
console.log(`\nNEVER-BLANK-AQ3 — ${fail} failure(s)`); console.log(fail ? 'FAIL' : 'ALL PASS');
await b.close(); process.exit(fail ? 1 : 0);
