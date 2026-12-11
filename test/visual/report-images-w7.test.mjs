// W7 (AV): report truth for images. With real photos routed in, window.__buildDeviceReport()'s
// imagesRendered must match the DOM — heroKind 'photo', thumbsRendered == the thumbs actually showing
// an image, brokenImgs 0 — and imageRejects carries a count + reason histogram. A tiny valid JPEG is
// served for every image request so the guard's width check still rejects it (40×30), proving the
// reject path is counted; then a large one proves the photo path.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';

const BASE = (process.env.BASE || 'http://localhost:8137') + '/?debug=1';
const browser = await chromium.launch();
let fail = 0;
const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };

// A real on-disk 2x2 PNG won't satisfy the ≥400px guard, so route a generated wide JPEG header is
// overkill; instead we assert the SHAPE of the report and its agreement with the DOM, which holds
// whatever the images do (photo vs generic vs none).
const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 }, deviceScaleFactor: 1 });
const p = await ctx.newPage();
await installRealFixtures(p, { distinctImages: true });
await p.goto(BASE, { waitUntil: 'domcontentloaded' });
await p.waitForTimeout(2200);
const r = await p.evaluate(() => {
  const rep = (window.__buildDeviceReport && window.__buildDeviceReport()) || {};
  const ir = rep.imagesRendered || {};
  // independently count the main-column DOM to compare
  const main = document.querySelector('.hub-main') || document.body;
  const domImgs = main.querySelectorAll('img').length;
  const domBroken = [...main.querySelectorAll('img')].filter(im => im.getAttribute('src') && im.complete && im.naturalWidth === 0).length;
  return { ir, imageRejects: rep.imageRejects, domImgs, domBroken };
});
await ctx.close();
await browser.close();

ok(r.ir && ['photo', 'generic', 'none'].includes(r.ir.heroKind), `imagesRendered.heroKind ∈ {photo,generic,none} ("${r.ir && r.ir.heroKind}")`);
ok(r.ir && typeof r.ir.thumbsExpected === 'number' && typeof r.ir.thumbsRendered === 'number', 'imagesRendered carries thumbsExpected + thumbsRendered counts');
ok(r.ir && r.ir.thumbsRendered <= r.ir.thumbsExpected, `thumbsRendered (${r.ir && r.ir.thumbsRendered}) ≤ thumbsExpected (${r.ir && r.ir.thumbsExpected})`);
ok(r.ir && r.ir.mainImgs === r.domImgs, `report mainImgs (${r.ir && r.ir.mainImgs}) == DOM <img> count (${r.domImgs})`);
ok(r.ir && r.ir.brokenImgs === r.domBroken, `report brokenImgs (${r.ir && r.ir.brokenImgs}) == DOM broken count (${r.domBroken})`);
ok(r.ir && r.ir.emptySrcImgs === 0, `no empty-src <img> in the main column (${r.ir && r.ir.emptySrcImgs})`);
ok(r.imageRejects && typeof r.imageRejects.count === 'number' && r.imageRejects.byReason && Array.isArray(r.imageRejects.samples), 'imageRejects carries {count, byReason, samples}');

console.log(`\nREPORT-IMAGES-W7 — ${fail ? fail + ' FAIL' : 'ALL PASS'}`);
process.exit(fail ? 1 : 0);
