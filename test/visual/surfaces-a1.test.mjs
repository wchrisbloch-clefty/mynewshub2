// AV.2 A1 — WHITE DOMINATES. One Playwright crawl over Home / Energy / Sports × 5 widths
// (390 / 820 / 1194 / 1366 / 1440) × light + dark asserting:
//   1. one surface tone: the computed background of <body>, .hub-main, the feed column and EVERY
//      rail module resolves (first opaque ancestor) to the SAME colour as the page — an allowlist
//      (chips, hover, inputs, skeletons, the photo hero overlay) may differ;
//   2. no boxed module: no rail module draws a full 1px box (all four borders) or a shadow;
//   3. contrast: every meta/secondary text node (opacity included) is ≥4.5:1 on its backdrop.
// Shared real-shape fixtures + the dist server (BASE, default :8137). Sandbox = MOCKED.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';

const BASE = (process.env.BASE || 'http://localhost:8137') + '/?debug=1';
const PAGES = [['Home', 'general'], ['Energy', 'bloom'], ['Sports', 'sports']];
const WIDTHS = [[390, 844, true], [820, 1180, false], [1194, 834, false], [1366, 892, false], [1440, 900, false]];
const RAIL_MODS = '.sidebar > *, .srail-mod';
const META_RE = /(meta|time|age|src|source|label|eyebrow|sub\b|dek|why|byline|kicker|count|rec\b|-upd|note|tag)/i;

const browser = await chromium.launch();
let fails = 0; const table = [];

for (const dark of [false, true]) for (const [w, h, mob] of WIDTHS) for (const [name, route] of PAGES) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: mob, hasTouch: mob });
  const p = await ctx.newPage();
  await installRealFixtures(p, { distinctImages: true });
  await p.goto(BASE, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => typeof window.__nav === 'function', { timeout: 12000 }).catch(() => {});
  if (route !== 'general') await p.evaluate(r => window.__nav(r), route).catch(() => {});
  await p.evaluate(d => document.documentElement.classList.toggle('dark', d), dark);
  await p.waitForTimeout(1500);
  const r = await p.evaluate(({ RAIL_MODS, META_SRC }) => {
    const META_RE = new RegExp(META_SRC, 'i');
    const parse = s => { const m = (s || '').match(/rgba?\(([^)]+)\)/); if (!m) return null; const q = m[1].split(',').map(parseFloat); return { r: q[0], g: q[1], b: q[2], a: q[3] === undefined ? 1 : q[3] }; };
    const lum = c => { const f = x => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
    const cr = (a, b) => { const l1 = lum(a), l2 = lum(b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); };
    const blend = (fg, bg) => ({ r: fg.r * fg.a + bg.r * (1 - fg.a), g: fg.g * fg.a + bg.g * (1 - fg.a), b: fg.b * fg.a + bg.b * (1 - fg.a), a: 1 });
    const key = c => c ? `${Math.round(c.r)},${Math.round(c.g)},${Math.round(c.b)}` : 'none';
    const page = parse(getComputedStyle(document.body).backgroundColor);
    // first opaque ancestor background (or onImage when text sits over media)
    function backdrop(el) {
      for (let cur = el; cur; cur = cur.parentElement) {
        const st = getComputedStyle(cur);
        if (st.backgroundImage !== 'none') return { onImage: true };
        if (cur !== el && st.position !== 'static' && (cur.querySelector(':scope > img, :scope > video, :scope > picture') || /(\b|-)(img|media|photo|cover|hero|thumb|grad)(\b|-)/.test(String(cur.className)))) return { onImage: true };
        const bc = parse(st.backgroundColor);
        if (bc && bc.a >= 0.999) return { bg: bc, el: cur };
      }
      return { bg: page, el: document.body };
    }
    const out = { surfaces: [], boxed: [], contrast: [], mods: 0, metas: 0 };
    const hub = document.querySelector('.hub-main');
    const col = document.querySelector('.feed-col, .sports-page');
    for (const [label, el] of [['hub-main', hub], ['feed-col', col]]) {
      if (!el) continue; const b = backdrop(el);
      if (!b.onImage && key(b.bg) !== key(page)) out.surfaces.push(`${label} ${key(b.bg)} != page ${key(page)}`);
    }
    for (const el of document.querySelectorAll(RAIL_MODS)) {
      const r = el.getBoundingClientRect(); if (r.width < 1 || r.height < 1) continue;
      out.mods++;
      const b = backdrop(el);
      if (!b.onImage && key(b.bg) !== key(page)) out.surfaces.push(`rail <${String(el.className).slice(0, 30)}> ${key(b.bg)} != page ${key(page)}`);
      const st = getComputedStyle(el);
      const four = ['Top', 'Right', 'Bottom', 'Left'].every(s => parseFloat(st[`border${s}Width`]) > 0 && st[`border${s}Style`] !== 'none');
      if (four) out.boxed.push(`<${String(el.className).slice(0, 30)}> four-sided box`);
      if (st.boxShadow && st.boxShadow !== 'none') out.boxed.push(`<${String(el.className).slice(0, 30)}> shadow`);
    }
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); const seen = new Set(); let n;
    while ((n = walk.nextNode())) {
      const txt = n.nodeValue.trim(); if (!txt) continue;
      const el = n.parentElement; if (!el || seen.has(el)) continue; seen.add(el);
      if (el.closest('.debug-overlay, [data-debug], .dbg')) continue;
      let probe = el, isMeta = false;
      for (let i = 0; i < 3 && probe; i++, probe = probe.parentElement) if (META_RE.test(String(probe.className))) { isMeta = true; break; }
      if (!isMeta) continue;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') continue;
      const rr = el.getBoundingClientRect(); if (rr.width < 1 || rr.height < 1) continue;
      if (txt.length === 1 && !/[0-9A-Za-z]/.test(txt)) continue;
      const b = backdrop(el); if (b.onImage) continue;
      let op = 1; for (let c = el; c; c = c.parentElement) op *= parseFloat(getComputedStyle(c).opacity) || 1;
      if (op === 0) continue;
      const fg0 = parse(cs.color); if (!fg0) continue;
      const fg = blend({ ...fg0, a: fg0.a * op }, b.bg);
      out.metas++;
      const fs = parseFloat(cs.fontSize), bold = parseInt(cs.fontWeight, 10) >= 700;
      const floor = (fs >= 24 || (fs >= 19 && bold)) ? 3 : 4.5;
      const ratio = cr(fg, b.bg);
      if (ratio < floor - 0.05) out.contrast.push(`<${String(el.className).slice(0, 28)}> "${txt.slice(0, 16)}" ${ratio.toFixed(2)}:1`);
    }
    return out;
  }, { RAIL_MODS, META_SRC: META_RE.source });
  await ctx.close();
  const bad = r.surfaces.length + r.boxed.length + r.contrast.length;
  fails += bad;
  const tag = `${name} ${w} ${dark ? 'dark' : 'light'}`;
  table.push(`${bad ? 'FAIL' : 'PASS'} ${tag.padEnd(20)} mods=${r.mods} meta=${r.metas}`);
  for (const x of [...r.surfaces, ...r.boxed, ...new Set(r.contrast)].slice(0, 8)) table.push(`     ${x}`);
}
console.log(table.join('\n'));
console.log(fails ? `\nA1 SURFACES: ${fails} failures` : '\nA1 SURFACES: ALL PASS');
await browser.close();
process.exit(fails ? 1 : 0);
