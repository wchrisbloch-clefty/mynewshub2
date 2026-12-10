// T5 — the imagesRendered metric must count the REAL hero + thumbnails on screen. Live report:
// imagesRendered read {leadHasImg:false, compactSlots:0, compactRendered:0} while a hero and
// thumbnails were clearly visible (the hero image is a background-image div, which the old
// `img.toh-img`-only selector missed). This asserts window.__buildDeviceReport().imagesRendered
// matches an independent visibility check of the Top Stories strip.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';
const BASE = (process.env.BASE || 'http://localhost:8137') + '/?debug=1';

const b = await chromium.launch();
let fail = 0; const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };
const ctx = await b.newContext({ viewport: { width: 1366, height: 900 } });
const p = await ctx.newPage();
await p.route('**img.example.com**', r => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="72"><rect width="96" height="72" fill="#456"/></svg>' }));
await installRealFixtures(p, { distinctImages: true });
await p.goto(BASE, { waitUntil: 'domcontentloaded' });
await p.waitForTimeout(2600);
await p.waitForFunction(() => { const im = document.querySelector('.toh-compact-row img.toh-compact-thumb'); return im && im.complete; }, { timeout: 4000 }).catch(() => {});
await p.waitForTimeout(300);

const res = await p.evaluate(() => {
  const metric = (window.__buildDeviceReport && window.__buildDeviceReport().imagesRendered) || null;
  // Independent ground truth: what is actually on screen.
  const rendered = (im) => !!(im && im.getAttribute && im.getAttribute('src') && (im.naturalWidth > 0 || !im.complete));
  const hasBg = (el) => { try { const c = getComputedStyle(el); return !!c.backgroundImage && c.backgroundImage !== 'none' && /url\(/.test(c.backgroundImage); } catch { return false; } };
  const lead = document.querySelector('.toh-card-lead');
  const leadVisibleImg = !!lead && (rendered(lead.querySelector('img')) || hasBg(lead.querySelector('.toh-img')) || hasBg(lead));
  const compactRows = [...document.querySelectorAll('.toh-compact-row')];
  const compactVisible = compactRows.filter(r => rendered(r.querySelector('img')) || hasBg(r.querySelector('.toh-img')) || hasBg(r)).length;
  return { metric, truth: { leadHasImg: leadVisibleImg, compactSlots: compactRows.length, compactRendered: compactVisible } };
});
await ctx.close(); await b.close();

console.log('metric:', JSON.stringify(res.metric));
console.log('truth :', JSON.stringify(res.truth));
ok(res.metric !== null, 'imagesRendered metric is produced by buildDeviceReport()');
if (res.metric) {
  ok(res.metric.leadHasImg === res.truth.leadHasImg, `metric.leadHasImg (${res.metric.leadHasImg}) matches what is visible (${res.truth.leadHasImg})`);
  ok(res.metric.compactSlots === res.truth.compactSlots, `metric.compactSlots (${res.metric.compactSlots}) matches visible rows (${res.truth.compactSlots})`);
  ok(res.metric.compactRendered === res.truth.compactRendered, `metric.compactRendered (${res.metric.compactRendered}) matches visible thumbnails (${res.truth.compactRendered})`);
  // ACCEPTANCE: on a page that shows them, the metric reads true / >0 (not the stale 0 of the bug).
  ok(res.truth.leadHasImg ? res.metric.leadHasImg === true : true, 'ACCEPTANCE: leadHasImg true when a hero image is on screen');
  ok(res.truth.compactSlots > 0 ? res.metric.compactRendered > 0 : true, 'ACCEPTANCE: compactRendered > 0 when thumbnails are on screen');
}

console.log(`\nMETRIC-IMAGES-T5 — ${fail} failures`);
console.log(fail ? 'SOME FAILED' : 'ALL PASS');
process.exit(fail ? 1 : 0);
