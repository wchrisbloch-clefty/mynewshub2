// AN5 — the DOM must never contain an <img> with an empty/missing src (fallbacks render as a
// CSS tile div, not an empty <img>), and the debug image scanner must read the REAL hero slot.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';

const BASE = (process.env.BASE || 'http://localhost:8137') + '/?debug=1';
let fail = 0;
const browser = await chromium.launch();

for (const w of [390, 820, 1194, 1440]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: 900 }, deviceScaleFactor: 1 });
  await installRealFixtures(ctx);
  const pg = await ctx.newPage();
  await pg.goto(BASE, { waitUntil: 'networkidle', timeout: 30000 }).catch(() => {});
  await pg.waitForTimeout(1300);
  const r = await pg.evaluate(() => {
    const emptyImgs = document.querySelectorAll('img[src=""], img:not([src])').length;
    // the lead slot the scanner will read (desktop toh-card OR snap lead) must carry data-img-*.
    const leadNode = document.querySelector('.toh-card-lead[data-img-src], .snap-lead[data-img-src], .mh-lead .snap-card[data-img-src]');
    const leadKind = leadNode ? (leadNode.className.match(/toh-card-lead|snap-lead/) || [''])[0] : null;
    // a fallback slot (no usable image) renders the CSS tile, never an <img>.
    const tiles = document.querySelectorAll('.src-img-ph').length;
    return { emptyImgs, leadPresent: !!leadNode, leadKind, tiles };
  });
  const ok = r.emptyImgs === 0;
  if (!ok) fail++;
  // On desktop (≥1025) the lead must be the real toh-card hero, not a mislabelled text row.
  let leadNote = '';
  if (w >= 1025) { const lok = r.leadKind === 'toh-card-lead'; if (!lok) fail++; leadNote = ` · lead=${r.leadKind} ${lok ? 'OK' : 'FAIL'}`; }
  console.log(`${w}: img[src=""]=${r.emptyImgs} ${ok ? 'PASS' : 'FAIL'} · tiles=${r.tiles}${leadNote}`);
  await ctx.close();
}
await browser.close();
console.log(`\nIMG-SRC — ${fail} failure(s)`);
console.log(fail ? 'FAIL' : 'ALL PASS');
process.exit(fail ? 1 : 0);
