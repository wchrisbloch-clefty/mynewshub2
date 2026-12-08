// AP3 — Top Stories images. When the feed provides an image, the slot must render it. `empty` may
// only mean "the item has no image anywhere", never "we dropped it". Uses the ?debug report's AP3
// accounting (imagesInFeed vs imagesRendered) + a direct no-img[src=""] scan of the Top Stories strip.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';

const BASE = (process.env.BASE || 'http://localhost:8137') + '/?debug=1';
let fail = 0;
const ok = (c, m) => { if (c) console.log('PASS', m); else { fail++; console.log('FAIL', m); } };
const browser = await chromium.launch();

// Distinct image per item so the stock-image blanker (repeatedImageUrls, ≥3 identical = drop)
// does not zero them — this isolates the AP3 render path (feed image → slot), not the blanker.
const uniqImg = (seed) => 'data:image/svg+xml;base64,' + Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180"><rect fill="rgb(${(seed*37)%255},${(seed*71)%255},${(seed*53)%255})" width="320" height="180"/></svg>`).toString('base64');
let SEED = 0;
function feedItems(n = 8) {
  const out = [];
  for (let i = 0; i < n; i++) { SEED++; out.push({ title: `Distinct-image Top Story number ${SEED} that wraps to a second line in the list`, link: `https://ex.com/ap3/${SEED}`, pubDate: new Date(Date.now() - i * 60000).toISOString(), img: uniqImg(SEED), desc: `Standfirst ${SEED} wrapping to a second excerpt line.`, source: ['Reuters', 'AP', 'BBC News', 'CNBC'][i % 4] });
  }
  return out;
}

async function load(w, h) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  await installRealFixtures(ctx);
  const p = await ctx.newPage();
  // Override /api/feed (after realfix → wins) with DISTINCT-image items for both GET and batch POST.
  await p.route('**/api/feed**', async (r) => {
    const req = r.request();
    if (req.method() === 'POST') {
      let urls = []; try { urls = (JSON.parse(req.postData() || '{}').urls) || []; } catch {}
      return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ results: urls.map((u) => ({ url: u, items: feedItems(3), status: 200 })) }) });
    }
    return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ items: feedItems(8), status: 200 }) });
  });
  await p.goto(BASE, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => typeof window.__nav === 'function', { timeout: 12000 }).catch(() => {});
  await p.evaluate(() => window.__nav('general')).catch(() => {});
  await p.waitForTimeout(2500);
  const rep = await p.evaluate(() => (window.__buildDeviceReport ? window.__buildDeviceReport() : null));
  // direct scan: Top Stories strip must have zero <img src="">
  const emptyInStrip = await p.evaluate(() => document.querySelectorAll('.toh-strip img[src=""]').length);
  await ctx.close();
  return { rep, emptyInStrip };
}

// Desktop Top-of-Hub (lead + 2 text rows + 3 compact image rows).
const { rep, emptyInStrip } = await load(1366, 892);
const inFeed = rep && rep.imagesInFeed && rep.imagesInFeed.general;
const rendered = rep && rep.imagesRendered;
console.log('imagesInFeed.general =', JSON.stringify(inFeed), ' imagesRendered =', JSON.stringify(rendered));

ok(inFeed && inFeed.withImage > 0, 'fixtures provide feed items with images (withImage > 0)');
ok(rendered && rendered.leadSlotFilled, 'lead slot is filled (image or designed no-image card)');
// THE GATE: the feed has images → at least the compact image slots must render images, never all empty.
ok(rendered && rendered.compactSlots > 0 && rendered.compactRendered >= 1, `compact image slots render images (${rendered && rendered.compactRendered}/${rendered && rendered.compactSlots})`);
ok(rendered && rendered.emptySrcImgs === 0, 'no img[src=""] in Top Stories (report)');
ok(emptyInStrip === 0, 'no img[src=""] in Top Stories (direct DOM scan)');

console.log(`\nIMAGES-AP3 — ${fail} failure(s)`);
console.log(fail ? 'FAIL' : 'ALL PASS');
await browser.close();
process.exit(fail ? 1 : 0);
