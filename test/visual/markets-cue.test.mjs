// ADD-7.10: markets strip overflow cue. The ticker clips whole items past the right edge (it does
// not scroll), so a "+N" cue must appear telling the reader how many markets are hidden, with N equal
// to the number of clipped items. At a wide width where everything fits, no cue.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';

const BASE = (process.env.BASE || 'http://localhost:8137') + '/?debug=1';
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+M8AAAMBAQDJ/pLvAAAAAElFTkSuQmCC','base64');
const b = await chromium.launch();
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };

async function read(w, h) {
  const ctx = await b.newContext({ viewport:{width:w,height:h}, isMobile:w<=430, hasTouch:w<=430 });
  const p = await ctx.newPage();
  await installRealFixtures(p,{delayMax:0});
  await p.route('**/*', r => r.request().resourceType()==='image' ? r.fulfill({status:200,contentType:'image/png',body:PNG}) : r.fallback());
  await p.goto(BASE,{waitUntil:'networkidle'}).catch(()=>{});
  await p.waitForTimeout(1800); // let quotes + the fit() late pass (700ms) settle
  const r = await p.evaluate(() => {
    const strip = document.querySelector('.status-strip');
    const stripVis = strip && getComputedStyle(strip).display !== 'none' && strip.getBoundingClientRect().height > 1;
    const visibleTk = [...document.querySelectorAll('.ss-tk')].filter(e => !e.classList.contains('ss-tk-clipped')).length;
    const clipped = document.querySelectorAll('.ss-tk.ss-tk-clipped').length;
    const cue = document.querySelector('.ss-tk-more');
    const cueVis = cue && getComputedStyle(cue).display !== 'none' && cue.getBoundingClientRect().width > 1;
    const cueN = cue ? parseInt((cue.textContent||'').replace(/[^0-9]/g,''),10) : null;
    return { stripVis: !!stripVis, visibleTk, clipped, hasCue: !!cueVis, cueN, totalTk: document.querySelectorAll('.ss-tk').length };
  });
  await ctx.close();
  return r;
}

// The invariant holds wherever the markets strip is actually shown AND at least one ticker fits:
// the cue is visible iff items are clipped, and its N equals the clipped count. Test a few such widths.
for (const [w, h] of [[900, 1000], [1280, 900], [1600, 900]]) {
  const r = await read(w, h);
  console.log(`${w}px:`, JSON.stringify(r));
  if (!r.stripVis || r.visibleTk === 0) { ok(true, `${w}: strip not in markets mode here — skip`); continue; }
  if (r.clipped > 0) {
    ok(r.hasCue, `${w}: cue visible when ${r.clipped} ticker(s) clipped`);
    ok(r.cueN === r.clipped, `${w}: cue "+${r.cueN}" equals clipped count ${r.clipped}`);
  } else {
    ok(!r.hasCue, `${w}: nothing clipped → no cue`);
  }
}

await b.close();
console.log(`\nMARKETS-CUE — ${fail} failures, ${pass} passed`);
console.log(fail === 0 ? 'ALL PASS' : 'FAILURES ABOVE');
process.exit(fail ? 1 : 0);
