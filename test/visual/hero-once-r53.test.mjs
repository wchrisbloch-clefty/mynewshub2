// R53 (browser, MOCKED) — the chip-export event (M1..M7, seven outlets) appears ONCE across Top Stories +
// Top Headlines + Also Moving on Home (hero angle lines under the same story don't count as a repeat).
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';
const BASE = (process.env.BASE || 'http://localhost:8137') + '/?debug=1';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const MT = ["Congress targets China's AI ambitions with sweeping bipartisan chip crackdown headed to Trump", 'US Congress passes AI chip export restrictions in wake of Nvidia scandal', 'US House unanimously passes export-control bill in emphatic rebuke to Trump', 'Congress Passes New Export Restrictions on A.I. Chips', 'House unanimously passes chip export control package after Senate does the same', 'House passes AI export control bills, sending them to Trump amid Nvidia scandal fallout', "House sends China chip sales crackdown to Trump's desk"];
const iso = (m) => new Date(Date.now() - m * 60000).toISOString();
const general = MT.map((title, i) => ({ title, link: `https://chip.example/${i}`, pubDate: iso(10 + i * 4), desc: title + '.', feeds: [i] }));
const b = await chromium.launch();
for (const w of [390, 1280]) {
  const ctx = await b.newContext({ viewport: { width: w, height: 900 } });
  await installRealFixtures(ctx, { distinctImages: true, extraItems: { general } });
  const p = await ctx.newPage();
  await p.goto(BASE, { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(5500);
  const r = await p.evaluate((MT) => {
    const set = new Set(MT);
    const nodes = [...document.querySelectorAll('body *')].filter(e => e.children.length === 0 && set.has((e.textContent || '').trim()) && e.offsetParent !== null);
    const surf = e => e.closest('.toh, .toh-strip, [class*="toh-"]') ? 'top-stories' : e.closest('.th, .top-headlines, [class*="th-"]') ? 'top-headlines' : e.closest('[class*="also"], .am') ? 'also-moving' : e.closest('.sop, [class*="sop-"]') ? 'breaking' : 'other';
    const angle = e => !!e.closest('[class*="angle"], [class*="toh-ang"], .toh-more, details');
    const hits = nodes.filter(e => !angle(e)).map(e => ({ s: surf(e), t: e.textContent.trim().slice(0, 40) }));
    const m = (window.__dbg && window.__dbg.mergedEvents) || [];
    return { hits, merged: m.length };
  }, MT);
  const inThree = r.hits.filter(h => ['top-stories', 'top-headlines', 'also-moving'].includes(h.s));
  console.log(`  [${w}] hits:`, JSON.stringify(r.hits));
  ok(inThree.length === 1, `[${w}] chip-export event shown ONCE across Top Stories + Top Headlines + Also Moving (${inThree.length})`);
  await ctx.close();
}
await b.close();
console.log(`\nHERO-ONCE-R53 — ${fail} failure(s)`); console.log(fail ? 'FAIL' : 'ALL PASS'); process.exit(fail ? 1 : 0);
