// T1 — Home reorg acceptance. At desktop (1366×892) and phone (390×844):
//  • DOM order === visual order for the main-column modules (no CSS `order` tricks, so keyboard
//    and screen-reader order match what is painted).
//  • Desktop: Developing + Trending live in the RAIL (.sidebar), not the main column.
//    Phone: Developing + Trending are inline in the main column (.home-feed).
//  • No "unavailable" outlet row (.across-row-off) renders anywhere on Home.
//  • No story headline appears twice across Breaking / Top Stories / Top now / Also moving /
//    Latest / Developing.
//  • 0 console errors.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';
const BASE = (process.env.BASE || 'http://localhost:8137') + '/?debug=1';

const b = await chromium.launch();
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL:', m); } };

async function run(width, height, wide) {
  const ctx = await b.newContext({ viewport: { width, height } });
  const p = await ctx.newPage();
  const errs = [];
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  p.on('pageerror', e => errs.push(String(e)));
  await p.route('**img.example.com**', r => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="72"><rect width="96" height="72" fill="#456"/></svg>' }));
  await installRealFixtures(p, { distinctImages: true });
  await p.goto(BASE, { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(2600);
  const res = await p.evaluate((wide) => {
    const main = document.querySelector('.home-feed');
    if (!main) return { noMain: true };
    // Modules expected in the main column, in intended order. Developing/Trending are only in the
    // main column on narrow screens (desktop puts them in the rail).
    // AV.2 A3: main column = Top Stories → Latest (Top now bucket first); For Me / Also Moving / Trending
    // are rail modules — on narrow they stack AFTER Latest (in .rail-stack).
    const order = wide
      ? ['.toh-strip, .toh-reserve', '.home-topnow', '.home-latest']
      : ['.toh-strip, .toh-reserve', '.th-mod', '.home-topnow', '.home-latest', '.foryou', '.almv', '.tv2'];
    const present = [];
    for (const sel of order) { const el = main.querySelector(sel); if (el) present.push({ sel, el }); }
    // Verify DOM order === visual order: sort present elements by document order, check rect.top ascends.
    const inDom = [...present].sort((a, bb) => (a.el.compareDocumentPosition(bb.el) & Node.DOCUMENT_POSITION_FOLLOWING) ? -1 : 1);
    let domEqVisual = true, domEqIntended = true;
    for (let i = 1; i < inDom.length; i++) {
      if (inDom[i].el.getBoundingClientRect().top < inDom[i - 1].el.getBoundingClientRect().top - 2) domEqVisual = false;
    }
    // intended order == dom order (present[] is built in intended order; inDom is dom order)
    for (let i = 0; i < present.length; i++) { if (present[i].sel !== inDom[i].sel) domEqIntended = false; }
    // Rail placement
    const railDev = !!document.querySelector('.sidebar .th-mod'); // A2: Top Headlines replaced Developing
    const brkStrip = document.querySelectorAll('.brk-strip, .dev-rail').length;
    const railTrend = !!document.querySelector('.sidebar .tv2');
    const mainDev = !!main.querySelector('.th-mod');
    const mainTrend = !!main.querySelector('.tv2');
    // Unavailable rows anywhere on the page
    const unavail = document.querySelectorAll('.across-row-off').length;
    // Duplicate headline detection across the listed modules.
    const norm = t => (t || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(' ').slice(0, 8).join(' ');
    const titleSels = ['.th-title', '.toh-card-lead .toh-lead-title', '.toh-compact-title', '.home-topnow .snap-title', '.home-latest .snap-title', '.almv-title', '.foryou-title'];
    const titles = [];
    for (const s of titleSels) document.querySelectorAll(s).forEach(n => { const t = norm(n.textContent); if (t && t.length > 8) titles.push(t); });
    const seen = new Set(); const dups = [];
    for (const t of titles) { if (seen.has(t)) dups.push(t); else seen.add(t); }
    return { brkStrip, present: present.map(x => x.sel), domEqVisual, domEqIntended, railDev, railTrend, mainDev, mainTrend, unavail, titleCount: titles.length, dups: [...new Set(dups)] };
  }, wide);
  const shot = `/tmp/claude-0/s/845483781868/scratchpad/home-${width}.png`;
  await p.screenshot({ path: shot, fullPage: false }).catch(() => {});
  await ctx.close();
  console.log(`\n[${width}×${height} ${wide ? 'desktop' : 'phone'}]`, JSON.stringify(res));
  console.log('  console errors:', errs.length, errs.slice(0, 3));
  if (res.noMain) { ok(false, `home-feed main column present @${width}`); return; }
  // Top Stories + Latest are the always-present spine; Breaking/Top now/For you/Developing only
  // render when the feed carries qualifying content (the shared fixture's general feed uses
  // sourceless items, so those are exercised on the live booth — see the report).
  ok(res.present.length >= 2, `@${width} main spine present (${res.present.join(',')})`);
  ok(res.domEqVisual, `@${width} DOM order === visual order (rect.top ascends in document order)`);
  ok(res.domEqIntended, `@${width} DOM order === intended spec order`);
  ok(res.brkStrip === 0, `@${width} no Breaking strip / Developing rail anywhere (A2)`);
  ok(res.unavail === 0, `@${width} no "unavailable" outlet rows on Home (got ${res.unavail})`);
  ok(res.dups.length === 0, `@${width} no duplicate headline across modules (dups: ${res.dups.join(' | ')})`);
  if (wide) {
    ok(!res.mainDev && !res.mainTrend, `@${width} Top Headlines+Trending NOT in the main column (moved to rail)`);
    ok(res.railDev || res.railTrend, `@${width} rail renders Top Headlines/Trending (railDev=${res.railDev} railTrend=${res.railTrend})`);
  } else {
    ok(res.mainDev || res.mainTrend, `@${width} Top Headlines/Trending inline in the main column`);
    ok(!res.railDev && !res.railTrend, `@${width} rail does NOT also render Top Headlines/Trending (no duplicate)`);
  }
  ok(errs.length === 0, `@${width} 0 console errors`);
}

// NOTE: at ≤640px this fixture harness does not mount the two-column feed (a separate mobile
// landing renders — true on clean main too), so the narrow path is verified at 820 (iPad portrait,
// <1101 so isWide=false → Top Headlines/Trending inline). Phone ≤640 order is NEEDS-DEVICE (booth).
await run(1366, 892, true);   // CB's iPad landscape — rail layout
await run(820, 1180, false);  // iPad portrait — single column, Top Headlines/Trending inline
await b.close();

console.log(`\nHOME-ORDER-T1 — ${fail} failures, ${pass} passed`);
console.log(fail ? 'SOME FAILED' : 'ALL PASS');
process.exit(fail ? 1 : 0);
