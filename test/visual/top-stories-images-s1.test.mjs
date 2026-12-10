// S1 — Top Stories must RENDER the images that arrive in the feed. Regression: the hero/compact
// slots showed no thumbnail even though imagesInFeed carried hundreds of usable images, because
// dedupe()/the Top-Stories pool kept a cluster's FIRST member (an image-less wire copy) while a
// sibling carried the photo. This uses realfix in distinctImages mode (each item a UNIQUE https
// image so it is not stock-stripped, the cluster's first member image-less) + an image route so the
// urls load. FAILS on pre-fix main (dedupe/byKey keep the image-less first member), passes after.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';
const BASE = (process.env.BASE || 'http://localhost:8137') + '/?debug=1';

const b = await chromium.launch();
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL:', m); } };
const ctx = await b.newContext({ viewport: { width: 1366, height: 900 } });
const p = await ctx.newPage();
// Serve a real (loadable) image for the distinct https image urls so naturalWidth > 0 headless.
await p.route('**img.example.com**', r => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="72"><rect width="96" height="72" fill="#456"/></svg>' }));
await installRealFixtures(p, { distinctImages: true });
await p.goto(BASE, { waitUntil: 'domcontentloaded' });
await p.waitForTimeout(2600);
// wait for the Top Stories thumbnails to actually decode (naturalWidth>0), so the check is not racing a load
await p.waitForFunction(() => { const im = document.querySelector('.toh-compact-row img.toh-compact-thumb'); return im && im.complete; }, { timeout: 4000 }).catch(() => {});
await p.waitForTimeout(300);
const res = await p.evaluate(() => {
  const rendered = im => !!(im && im.getAttribute('src') && (im.naturalWidth > 0 || !im.complete));
  const lead = document.querySelector('.toh-card-lead');
  const leadImg = lead && lead.querySelector('img.toh-img');
  const compactRows = [...document.querySelectorAll('.toh-compact-row')];
  const compactWithThumb = compactRows.filter(row => rendered(row.querySelector('img.toh-compact-thumb'))).length;
  const feed = (window.__dbg && window.__dbg.imagesInFeed && window.__dbg.imagesInFeed.general) || null;
  return { leadExists: !!lead, leadHasImg: rendered(leadImg), leadDataImgSrc: lead ? lead.getAttribute('data-img-src') : null, compactSlots: compactRows.length, compactRendered: compactWithThumb, feedWithImg: feed };
});
await ctx.close(); await b.close();

console.log('S1 state:', JSON.stringify(res));
ok(res.leadExists, 'Top Stories strip renders a lead');
ok(res.feedWithImg && res.feedWithImg.withImage > 0, `images reach the feed (imagesInFeed.general.withImage>0, got ${res.feedWithImg && res.feedWithImg.withImage})`);
ok(res.leadHasImg, 'ACCEPTANCE: leadHasImg true (hero adopts a sibling image when its cluster-lead copy has none)');
ok(res.compactSlots > 0, `ACCEPTANCE: compactSlots>0 (got ${res.compactSlots})`);
ok(res.compactSlots === 0 || res.compactRendered / res.compactSlots >= 0.6, `ACCEPTANCE: compactRendered ≥60% of compact slots (${res.compactRendered}/${res.compactSlots})`);

console.log(`\nTOP-STORIES-IMAGES-S1 — ${fail} failures, ${pass} passed`);
console.log(fail ? 'FAIL' : 'ALL PASS');
process.exit(fail ? 1 : 0);
