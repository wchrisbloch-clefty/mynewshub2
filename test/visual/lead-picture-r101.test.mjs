// R101 — the lead card has a picture or the white text layout, never an empty dark box: a too-small first picture gives
// way to the next one of the same story; a large square fills the slot; a small square does not; a row whose picture
// fails has no gap between its headline and its source line. MOCKED pictures on the Dec 23 evening.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installEvening } from './evening-r83.mjs';
let fail = 0; const ok = (c, m) => { if (!c) fail++; console.log((c ? 'PASS ' : 'FAIL ') + m); };
const BASE = process.env.BASE || 'http://localhost:8137', b = await chromium.launch();
const svg = (w, h) => ({ contentType: 'image/svg+xml', body: `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="#456"/></svg>` });
// size(url) → [w, h] or null (404)
async function open(w, size) {
  const ctx = await b.newContext({ viewport: { width: w, height: 834 }, isMobile: w < 768, hasTouch: true }); await installEvening(ctx, {}); const got = new Set();
  await ctx.route(/img\.example\.com/, r => { const u = r.request().url(); got.add(u); const s = size(u, got); return s ? r.fulfill(svg(...s)) : r.fulfill({ status: 404, body: '' }); });
  const p = await ctx.newPage(); p.got = got; await p.addInitScript(() => { // Round 16: only what moves AFTER the lead card is on screen. Never the Trending strip on its own: it drops when the box above it arrives, by a different amount on every load (0.005 to 0.098, on the build before this one too).
    let from = Infinity; window.__cls = 0; window.__sh = []; const add = () => { window.__cls = window.__sh.filter(x => x[0] > from).reduce((t, x) => t + x[1], 0); };
    const see = () => { if (document.querySelector('.toh-card-lead,.mh-lead')) requestAnimationFrame(t => { from = t + 1; add(); }); else requestAnimationFrame(see); }; requestAnimationFrame(see);
    new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput && !(e.sources.length && e.sources.every(x => { const n = x.node && (x.node.nodeType === 1 ? x.node : x.node.parentElement); return n && n.closest('.tv2'); }))) window.__sh.push([e.startTime, e.value]); add(); }).observe({ type: 'layout-shift', buffered: true }); });
  if (process.env.BREAK) await p.addInitScript(() => addEventListener('DOMContentLoaded', () => { const e = document.createElement('style'); e.textContent = '.toh-card-late{min-height:0!important;height:150px!important}'; document.head.append(e); })); // proof that the test still bites
  await p.goto(BASE + '/?debug=1', { waitUntil: 'domcontentloaded' }); await p.waitForSelector('.toh-card-lead,.mh-lead', { timeout: 25000 }); await p.waitForTimeout(4000);
  const r = await p.evaluate(() => { const c = document.querySelector('.toh-card-lead'); if (!c) return { none: true, cls: window.__cls }; const i = c.querySelector('img'), vis = i && i.offsetParent !== null && i.naturalWidth > 0;
    return { img: vis ? i.currentSrc : null, nat: vis ? [i.naturalWidth, i.naturalHeight] : null, fit: vis ? getComputedStyle(i).objectFit + ' ' + getComputedStyle(i).objectPosition : null, white: /toh-card-(noimg|late)/.test(c.className) && getComputedStyle(c.querySelector('.toh-body')).backgroundImage === 'none' && getComputedStyle(c).backgroundColor === 'rgb(255, 255, 255)', dark: [...c.querySelectorAll('.src-img-ph--lead')].some(e => e.offsetParent !== null), title: c.querySelector('.toh-title').textContent, h: c.offsetHeight, cls: Math.round(window.__cls * 1e4) / 1e4,
      score: (window.__dbg.importance || []).map(x => Math.round(x.score)), hero: window.__dbg.heroInfo, rows: [...document.querySelectorAll('.toh-compact-row')].map(e => { const t = e.querySelector('.toh-compact-title').getBoundingClientRect(), m = e.querySelector('.toh-compact-meta').getBoundingClientRect(), g = document.createRange(); g.selectNodeContents(e.querySelector('.toh-compact-title')); return { pic: !!e.querySelector('img'), gap: Math.round(m.top - g.getBoundingClientRect().bottom), t: t.height }; }) }; });
  await ctx.close(); return { ...r, got };
}
const good = [1200, 675];
for (const w of [820, 1194, 1366]) {
  const g = await open(w, () => good); // this fixture's own first load moves a little (Trending arriving in the rail, on the base build too)
  let first; const r = await open(w, u => (/eastwood|snl/.test(u) ? (!first || first === u ? (first = u, [140, 84]) : good) : good));
  ok(r.img && r.img !== first && r.nat[0] === 1200 && !r.dark, `[${w}] a 140 px first picture: the next one of the same story shows (${r.img} · ${r.h} px)`); ok(r.cls <= 0.005, `[${w}] the swap moves nothing: CLS ${r.cls}, ${g.cls} with a good picture`);
  ok(r.score[0] === Math.max(...r.score) || r.hero.skipped.length, `[${w}] the lead has the highest score shown: ${r.score} · ${r.hero.why}`);
  const n = await open(w, u => (/eastwood|snl/.test(u) ? null : good)); ok(!n.img && n.white && !n.dark, `[${w}] none of the story's pictures load: the white text layout (${n.h} px)`); ok(n.cls <= 0.005, `[${w}] the switch to the white layout moves nothing: CLS ${n.cls}, ${g.cls} with a good picture`);
  const s = await open(w, u => (/eastwood|snl/.test(u) ? [1800, 1799] : [900, 900])); ok(s.img && s.nat[0] === 1800 && s.fit === 'cover 50% 30%', `[${w}] a 1800 px square fills the lead: ${s.fit}`); ok(w < 900 || s.rows.some(x => x.pic), `[${w}] 900 px squares are used as thumbnails`);
  const q = await open(w, () => [600, 600]); ok(!q.img && q.white, `[${w}] 600 px squares stay rejected`); ok(q.rows.every(x => !x.pic && x.gap <= 8), `[${w}] rows without a picture: no gap above the source line (${q.rows.map(x => x.gap)})`);
}
{ const a = await open(393, () => good), s = await open(393, () => [1800, 1799]); ok(s.none || !s.img, 'phone: a large square is still not a picture there'); ok(s.got.size <= a.got.size, `phone: no more pictures asked for than before (${a.got.size}, ${s.got.size})`); }
await b.close(); console.log(fail ? `\nFAIL (${fail})` : '\nLEAD PICTURE R101: ALL PASS'); process.exit(fail ? 1 : 0);
