// R104 in a browser, on the full story pool: the filters, the rows, and that nothing from the lane reaches another page.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import assert from 'node:assert';
import { installRealFixtures } from './realfix.mjs';
import { installLivePool } from './livepool.mjs';
import { MAILBOX_FEEDS } from '../../src/modules/mailbox/feeds.js';
const BASE = process.env.BASE || 'http://localhost:8137', now = Date.now(), URLS = new Set(MAILBOX_FEEDS.map(f => f.url));
const items = f => Array.from({ length: 8 }, (_, k) => ({ title: k === 1 ? '10 Ultra High Dividend REITs With Yields Up To 23.6%' : `Mbxlane ${f.name} lesson ${k}`, link: `https://mbx.example/${f.name.replace(/\W/g, '')}/${k}`, pubDate: new Date(now - (k * 20 + 1) * 36e5).toISOString(), desc: 'x' }));
const b = await chromium.launch(); let n = 0; const ok = (s) => { n++; console.log('ok', s); };
for (const [w, h] of [[393, 852], [1194, 834]]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, reducedMotion: 'reduce' }); let asked = 0;
  await installRealFixtures(ctx); await installLivePool(ctx, { delay: [10, 60] });
  await ctx.route('**/api/feed', async r => { let urls = []; try { urls = JSON.parse(r.request().postData() || '{}').urls || []; } catch { /* not ours */ } if (!urls.some(u => URLS.has(u))) return r.fallback(); asked++; r.fulfill({ json: { results: urls.map(u => ({ url: u, status: 200, items: items(MAILBOX_FEEDS.find(f => f.url === u)) })) } }); });
  const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto(BASE + '/business', { waitUntil: 'domcontentloaded' }); await p.waitForSelector('.cat-chip', { timeout: 20000 }); await p.waitForTimeout(1500);
  assert.equal(asked, 0, 'the lane is read only when opened'); assert(!(await p.innerText('body')).includes('Mbxlane'));
  await p.evaluate(() => { window.__cls = 0; new PerformanceObserver(l => l.getEntries().forEach(e => { if (!e.hadRecentInput) window.__cls += e.value; })).observe({ type: 'layout-shift' }); });
  await p.click('.cat-chip:has-text("Mailbox Money")'); await p.waitForSelector('.mbx-row'); assert.equal(asked, 1); ok(`${w}: opens, one request`);
  assert((await p.innerText('.mbx')).includes('Education and opinion, not financial advice.')); assert(p.url().endsWith('/business/mailbox'), p.url());
  for (const l of await p.$$('.mbx-lanes .mbx-lane')) { await l.click(); await p.waitForTimeout(60); assert((await p.$$('.mbx-row')).length > 0, await l.innerText()); assert.equal(await l.getAttribute('aria-pressed'), 'true'); } ok(`${w}: every filter has rows`);
  await p.click('.mbx-lane >> nth=1'); assert((await p.innerText('.mbx-row:has-text("23.6%")')).includes('Check this claim')); assert(!(await p.innerText('.mbx-row:has-text("lesson 2")')).includes('Check this claim')); ok(`${w}: claim chip`);
  const small = await p.$$eval('.mbx button, .mbx a', els => els.filter(e => { const r = e.getBoundingClientRect(); return r.height < 44; }).length); assert.equal(small, 0); assert.equal(await p.$$eval('.mbx img', e => e.length), 0);
  assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scroll'); assert((await p.evaluate(() => window.__cls)) < 0.001); ok(`${w}: 44 px, no pictures, no shift`);
  if (process.env.SHOT) await p.screenshot({ path: `${process.env.SHOT}/mbx-${w}.png` });
  for (const path of ['/', '/business', '/finance', '/trending', '/briefing']) { await p.goto(BASE + path, { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(2500); assert(!(await p.innerText('body')).includes('Mbxlane'), path); } ok(`${w}: nothing leaves the lane`);
  await p.goto(BASE + '/business/mailbox', { waitUntil: 'domcontentloaded' }); await p.waitForSelector('.mbx-row'); ok(`${w}: opens from its own address`);
  assert.deepEqual(errs, []); await ctx.close();
}
await b.close(); console.log(`mailbox-page-r104: ${n} passed`);
