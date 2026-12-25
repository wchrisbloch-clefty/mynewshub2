// AV.2 B8 — CONSISTENCY SWEEP, FULL MATRIX (the final Phase-B gate). One Playwright crawl over EVERY
// page and sub-tab × 5 viewports (phone 390 · iPad portrait 820 · iPad landscape 1194 · iPad 1366 ·
// desktop 1440) × light + dark, printing a page × viewport PASS/FAIL table. Sandbox = MOCKED fixtures.
//
// Kept from X8: no count text / "More (N)"; no legacy Topics cloud; rails without ☆/✕, dashed chips or
// nested scroll; every row declares a card tier; weather LOU (never SDF); touch targets ≥44 effective;
// phone sticky chrome ≤80; non-nav chrome ≤96.
// Added in B8 (AV.2 A1–B7):
//   A1  one white surface — body, .hub-main and every rail module share the same background;
//   A3  no Top Headlines / For Me / Also Moving / Trending / Breaking / Developing in the WIDE main column;
//   A2  Top Headlines present on EVERY category feed page, sub-tab and league tab;
//   A3  no story twice across main column + rail (Trending rows included);
//   A4  standard rows ≤88px (≤108 with a thumbnail) and rail rows ≤64px;
//   A5  scores strip only on Home + Sports, as the first row under the nav;
//   B6  no inline "+ Follow" / topic tag / non-opinion byline on cards; ≤2 chip styles;
//   B6  12px minimum text; meta text contrast ≥4.5:1;
//   D1  no feed SECTION name shown as a source ("ESPN NFL", "CNBC Top News" …);
//   D3/D13  Home hero / Top Stories / Top Headlines carry no routine-sports or junk item.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';
import { EXTRA } from './dec12fix.mjs';

const BASE = (process.env.BASE || 'http://localhost:8137') + '/?debug=1';
// [name, route, subcat (route), chip label (in-page sub-tab), isFeedPage]
const PAGES = [
  ['Home', 'general', null, null, true],
  ['Business', 'business', null, null, true],
  ['Markets', 'finance', null, null, false],
  ['Energy', 'bloom', null, null, true],
  ...['Oil & Gas', 'Upstream', 'Midstream', 'Downstream', 'Power & Utilities', 'Data Centers', 'Clean Energy', 'Markets', 'Policy'].map(l => [`Energy›${l}`, 'bloom', null, l, true]),
  ['AI&Tech', 'tech', null, null, true],
  ...['AI & Models', 'Stay current', 'Big Tech', 'Chips & Infra', 'Startups'].map(l => [`Tech›${l}`, 'tech', null, l, true]),
  ['Sports', 'sports', null, null, true],
  ...['nfl', 'nba', 'mlb', 'cfb', 'cbb', 'racing', 'golf'].map(lg => [`Sports›${lg}`, 'sports', lg, null, true]),
  ['Health', 'health', null, null, true],
  ['PopCulture', 'popculture', null, null, true],
  ...['Shows/Movies', 'Music', 'Books', 'Comedy'].map(l => [`Pop›${l}`, 'popculture', null, l, true]),
  ['Briefing', 'briefing', null, null, false], ['Podcasts', 'podcasts', null, null, false], ['Sources', 'sources', null, null, false],
  ['Saved', 'saved', null, null, false], ['Trending', 'trending', null, null, false], ['Radar', 'radar', null, null, false], ['Voices', 'voices', null, null, false],
  ['SeeAll', 'stateofplay', null, null, false],
];
// [w, h, isMobile, hasTouch]
const VIEWPORTS = [[390, 844, true, true], [820, 1180, false, true], [1194, 834, false, true], [1366, 892, false, true], [1440, 900, false, false]];
const ROW_SEL = ['.fc', '.snap-card', '.snap-lead-hero', '.snap-lead-noimg', '.toh-card-lead', '.toh-compact-row', '.toh-text-row', '.houston-card', '.gf-item', '.sb-across-item', '.trend-row', '.mh-lead', '.mh-compact', '.mh-card'].join(',');
// D3/D13: routine sports + junk that must never lead Home (fixtures carry them in General feeds).
const iso = m => new Date(Date.now() - m * 60000).toISOString(); let n = 0;
const g = (title, feeds, m) => ({ title, feeds, link: `https://ex.com/b8/${++n}`, pubDate: iso(m), img: '', desc: '' });
const EXTRA_B8 = { ...EXTRA, general: [...EXTRA.general, g('Man United relegation fears grow after another home defeat', [3, 4], 14), g('WATCH: Houston Texans execute fake punt', [2, 3], 16)] };
const JUNK_HOME = /Man United|fake punt|Army-Navy|Boys Soccer|Strictly|Live Score|Daily Listings/i;
const SECTION_NAME = /^(ESPN (NFL|NBA|MLB|CFB|CBB|Golf)|CBS Sports \w+|CNBC (Top News|Energy|Finance|Tech|Business)|NPR (News|Politics|Business)|Reuters( Business)? \(Google News\))$/;

const browser = await chromium.launch();
let totalFail = 0;
const table = [];

async function cell([pname, route, sub, chip, feedPage], [w, h, mobile, touch], dark) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: mobile, hasTouch: touch, colorScheme: dark ? 'dark' : 'light' });
  const p = await ctx.newPage();
  if (dark) await p.addInitScript(() => { try { localStorage.setItem('dark', 'true'); } catch {} });
  await installRealFixtures(p, { distinctImages: true, extraItems: EXTRA_B8 });
  await p.goto(BASE, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => typeof window.__nav === 'function', { timeout: 12000 }).catch(() => {});
  if (route !== 'general' || sub) await p.evaluate(([r, s]) => window.__nav(r, s || null, null), [route, sub]).catch(() => {});
  await p.waitForTimeout(1800);
  if (chip) { await p.evaluate(l => { const c = [...document.querySelectorAll('.cat-chip')].find(x => (x.textContent || '').trim() === l); if (c) c.click(); }, chip); await p.waitForTimeout(900); }
  // Top Headlines renders once the feeds settle — wait for it on feed pages (≤4s) rather than a fixed sleep
  // (with 8 parallel browsers a fixed 1.8s made a few cells race the load).
  if (feedPage) await p.waitForFunction(() => !!document.querySelector('.th-mod .th-row'), { timeout: 4000 }).catch(() => {});
  await p.addStyleTag({ content: '.conn-debug,.dbg-overlay{display:none!important}' }).catch(() => {});
  const v = await p.evaluate(({ ROW_SEL, feedPage, isHome, isSports, JUNK, SECTION }) => {
    const out = [];
    const vis = e => !!e && e.getBoundingClientRect().height > 0 && getComputedStyle(e).visibility !== 'hidden';
    const txt = [...document.querySelectorAll('body *')]
      .filter(el => !el.closest('[class*="debug"],[class*="tv2-dbg"],.gs-debug'))
      .flatMap(el => [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent)).join(' ');
    if (/\b\d+\s+(articles|stories|items)\b/i.test(txt)) out.push('count-text');
    if (/\bMore\s*\(\d+\)/.test(txt)) out.push('more-(N)');
    if (document.querySelector('.ttp-chips')) out.push('legacy-topics-cloud');
    const rail = document.querySelector('.sidebar, .srail');
    if (rail && vis(rail)) {
      if ([...rail.querySelectorAll('button,[role="button"]')].some(b => /[☆★✕✖]/.test(b.textContent || ''))) out.push('rail-star/x');
      if ([...rail.querySelectorAll('*')].some(el => { const s = getComputedStyle(el); return s.borderStyle && s.borderStyle.includes('dashed') && /chip/i.test(el.className || ''); })) out.push('rail-dashed-chip');
      if ([...rail.querySelectorAll('*')].some(el => { const o = getComputedStyle(el).overflowY; return o === 'auto' || o === 'scroll'; })) out.push('rail-nested-scroll');
    }
    for (const el of document.querySelectorAll(ROW_SEL)) {
      const r = el.getBoundingClientRect(); if (r.height < 8 || r.width < 8) continue;
      const t = el.closest('[data-card-tier]') ? el.closest('[data-card-tier]').getAttribute('data-card-tier') : null;
      if (!['lead', 'row', 'compact', 'brief'].includes(t)) { out.push('row-missing-tier:' + (String(el.className).split(' ')[0] || '?')); break; }
    }
    // R18 (b): a coverage count is never clipped — no ellipsis-truncated element may hold "N sources/src/outlets".
    // measured on the COUNT's own text node (a Range), not scrollWidth — a tap-area ::after inset widens
    // scrollWidth without clipping a glyph, and a truncated outlet NAME beside an intact count is fine.
    const COUNT = /\d+\s*(sources?|src|outlets?)\b|\b(Single source|Developing|Confirmed)\b/i; // C2: ladder labels are counts too
    const countClipped = el => { const box = el.getBoundingClientRect(); const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n;
      while ((n = w.nextNode())) { if (!COUNT.test(n.textContent || '')) continue; const r = document.createRange(); r.selectNodeContents(n); const b = r.getBoundingClientRect(); if (b.width && (b.right > box.right + 1 || b.left < box.left - 1)) return true; } return false; };
    const clipped = [...document.querySelectorAll('body *')].filter(el => vis(el) && getComputedStyle(el).textOverflow === 'ellipsis' && getComputedStyle(el).overflowX !== 'visible' && COUNT.test(el.textContent || '') && countClipped(el));
    if (clipped.length) out.push('clipped-count:' + clipped.length + '[' + String(clipped[0].className).split(' ')[0] + ']');
    if (/\bSDF\b/.test(txt)) out.push('weather-SDF');
    // B6: 12px minimum text (every visible text leaf).
    let sub12 = 0;
    for (const el of document.querySelectorAll('body *')) {
      if (el.closest('.dbg-overlay,[class*="debug"]')) continue;
      if (!el.offsetParent && getComputedStyle(el).position !== 'fixed') continue;
      if (![...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim().length > 1)) continue;
      if (parseFloat(getComputedStyle(el).fontSize) < 11.95) sub12++;
    }
    if (sub12 > 0) out.push('sub-12px-text:' + sub12);
    if (matchMedia('(any-pointer:coarse)').matches) {
      const under = []; // R76: 43.9, not 44 — a 44 px button inside a fading-in page measures 43.9998
      for (const el of document.querySelectorAll('button,a,[role=button],input,select')) {
        if (el.closest && (el.closest('.ss-ticker') || el.closest('[class*="debug"]') || el.closest('.dbg-overlay'))) continue;
        if (el.classList && el.classList.contains('hit44-ok')) continue;
        const rc = el.getBoundingClientRect(); const cs = getComputedStyle(el);
        if (!(rc.width > 0 && rc.height > 0) || cs.display === 'none' || cs.visibility === 'hidden') continue;
        let bh = rc.height, bw = rc.width;
        for (const pe of ['::before', '::after']) { try { const b = getComputedStyle(el, pe); if (b && b.content && b.content !== 'none' && b.position === 'absolute') { const ins = p => Math.abs(parseFloat(b[p]) || 0); bh = Math.max(bh, rc.height + ins('top') + ins('bottom')); bw = Math.max(bw, rc.width + ins('left') + ins('right')); } } catch {} }
        if (bh < 43.9 || bw < 43.9) under.push(((typeof el.className === 'string' ? el.className : '').trim().split(/\s+/)[0]) || el.tagName.toLowerCase());
      }
      if (under.length) out.push('touch<44:' + under.length + '[' + [...new Set(under)].slice(0, 6).join(',') + ']');
    }
    // A1: one surface tone.
    const bgOf = el => getComputedStyle(el).backgroundColor;
    const bodyBg = bgOf(document.body); const main = document.querySelector('.hub-main');
    if (main && bgOf(main) !== 'rgba(0, 0, 0, 0)' && bgOf(main) !== bodyBg) out.push('surface:hub-main');
    for (const m of [...document.querySelectorAll('.sidebar > *, .srail-mod')].filter(vis)) { const b = bgOf(m); if (b !== 'rgba(0, 0, 0, 0)' && b !== 'transparent' && b !== bodyBg) { out.push('surface:rail-module'); break; } }
    // A3: nothing rail-only in the WIDE main column.
    const feedCol = document.querySelector('.feed-col');
    if (innerWidth >= 1101 && feedCol) {
      const bad = [...feedCol.querySelectorAll('.th-mod, .foryou, .almv, .tv2, .brk-strip, .dev-rail')].filter(e => vis(e) && !e.closest('.rail-stack'));
      if (bad.length) out.push('main-has-rail-module:' + bad.map(e => String(e.className).split(' ')[0]).join(','));
    }
    // A2: Top Headlines on every category feed page.
    if (feedPage && !document.querySelector('.th-mod .th-row')) out.push('no-top-headlines');
    // A3: no story twice across main + rail. R110: a Trending label IS its topic's own headline, so it may match a story row; no two labels may match.
    const norm = t => (t || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(' ').slice(0, 7).join(' ');
    const titles = [...document.querySelectorAll('.th-title, .toh-lead-title, .toh-compact-title, .toh-text-title, .toh-title, .snap-title, .foryou-title, .almv-title, .conn-title, .gn-card-title, .sports-hero-title, .srail-move-title')].filter(vis).map(e => norm(e.textContent)).filter(t => t.split(' ').length >= 4);
    const seen = {}; for (const t of titles) seen[t] = (seen[t] || 0) + 1;
    const labels = [...document.querySelectorAll('.tv2-row-term')].filter(vis).map(e => norm(e.textContent));
    const dup = [...Object.entries(seen).filter(([, c]) => c > 1), ...labels.filter((t, i) => labels.indexOf(t) !== i)];
    if (dup.length) out.push('duplicate-story:' + dup.length);
    // A4: density.
    const tallRow = [...document.querySelectorAll('.snap-card.snap-row:not(.snap-lead)')].filter(vis).some(e => { const th = e.querySelector('.snap-thumb'); return e.getBoundingClientRect().height > (th && th.getBoundingClientRect().width > 0 ? 108 : 88) + 0.5; });
    if (tallRow) out.push('row>88');
    const tallRail = [...document.querySelectorAll('.th-row, .foryou-row, .almv-row, .tv2-row, .conn-row, .srail-move')].filter(vis).some(e => e.getBoundingClientRect().height > 64.5);
    if (tallRail) out.push('rail-row>64');
    // A5: scores strip only on Home + Sports, first row under the nav.
    const strip = [...document.querySelectorAll('.home-scores-band, .sports-score-strip')].find(vis);
    if (!(isHome || isSports) && strip) out.push('strip-on-non-scores-page');
    if (strip) { const nav = [...document.querySelectorAll('.topbar-wrap')].find(vis); if (nav && strip.getBoundingClientRect().top + scrollY - (nav.getBoundingClientRect().bottom + scrollY) > 24) out.push('strip-not-under-nav'); }
    // B6: card grammar + chip styles.
    const cards = [...document.querySelectorAll('.snap-card')].filter(vis);
    if (cards.some(c => c.querySelector('.follow-src-chip, .snap-tag'))) out.push('inline-follow/topic');
    if (cards.some(c => c.querySelector('.snap-byline') && !c.querySelector('.snap-opinion'))) out.push('byline-not-opinion');
    const sig = e => { const s = getComputedStyle(e); const bd = parseFloat(s.borderTopWidth) > 0 && s.borderTopStyle !== 'none'; const fill = s.backgroundColor !== 'rgba(0, 0, 0, 0)' && s.backgroundColor !== 'transparent'; return s.borderTopStyle === 'dashed' ? 'dashed' : bd ? 'bordered' : fill ? 'filled' : 'text'; };
    const chipStyles = new Set([...document.querySelectorAll('.snap-persp, .snap-opinion, .snap-live, .toh-why-inline, .snap-fav, .th-tag')].filter(vis).map(sig));
    if (chipStyles.size > 2 || chipStyles.has('dashed') || chipStyles.has('filled')) out.push('chip-styles:' + [...chipStyles].join('/'));
    // B6: meta contrast ≥4.5 on its real backdrop.
    const lum = c => { const m = c.match(/[\d.]+/g); if (!m) return 1; const [r, g, b] = m.slice(0, 3).map(x => { x = +x / 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const backdrop = el => { for (let e = el; e; e = e.parentElement) { const b = getComputedStyle(e).backgroundColor; if (b && b !== 'rgba(0, 0, 0, 0)' && b !== 'transparent') return b; } return bodyBg; };
    const lowC = [...document.querySelectorAll('.snap-time, .snap-source, .snap-sources-n, .th-meta, .foryou-meta, .almv-foot, .conn-meta, .toh-text-meta, .toh-compact-meta')].filter(vis).filter(e => !e.closest('.toh-card-lead:not(.toh-card-noimg)')).some(e => { const s = getComputedStyle(e); const a = lum(s.color), b = lum(backdrop(e)); const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); return ratio < 4.5 * (+s.opacity || 1) && ratio * (+s.opacity || 1) < 4.5; });
    if (lowC) out.push('meta-contrast<4.5');
    // D1: no feed SECTION name shown as a source.
    const srcs = [...document.querySelectorAll('.snap-source, .snap-hero-source, .th-src, .gn-card-source, .sports-hero-source')].filter(vis).map(e => (e.textContent || '').split('·')[0].trim());
    if (srcs.some(s => new RegExp(SECTION).test(s))) out.push('section-name-as-source');
    // D3/D13: Home hero / Top Stories / Top Headlines never lead with routine sports or junk.
    if (isHome) {
      const leadT = [...document.querySelectorAll('.toh-strip .toh-title, .toh-strip .toh-text-title, .toh-strip .toh-compact-title, .th-title')].filter(vis).map(e => e.textContent || '');
      if (leadT.some(t => new RegExp(JUNK, 'i').test(t))) out.push('home-leads-junk/sports');
    }
    const H = sel => { const el = document.querySelector(sel); return el && getComputedStyle(el).display !== 'none' ? Math.round(el.getBoundingClientRect().height) : 0; };
    return { fails: out, stickyH: H('.topbar-wrap'), scoresH: H('.header-scroll .topbar-scores'), stripH: H('.status-strip') };
  }, { ROW_SEL, feedPage, isHome: route === 'general', isSports: route === 'sports', JUNK: JUNK_HOME.source, SECTION: SECTION_NAME.source });
  await ctx.close();
  const fails = [...v.fails];
  if (mobile) { if (v.stickyH > 80) fails.push(`phone-sticky:${v.stickyH}`); }
  else { const nonNav = v.scoresH + v.stripH; if (nonNav > 96) fails.push(`non-nav-chrome:${nonNav}`); }
  return fails;
}

const jobs = [];
for (const dark of [false, true]) for (const vp of VIEWPORTS) for (const pg of PAGES) jobs.push({ pg, vp, dark });
const results = new Array(jobs.length);
let next = 0;
await Promise.all(Array.from({ length: Number(process.env.SWEEP_CONC || 8) }, async () => {
  while (next < jobs.length) {
    const i = next++; const { pg, vp, dark } = jobs[i];
    let fails;
    try { fails = await cell(pg, vp, dark); } catch (e) { fails = ['cell-error:' + String(e && e.message || e).slice(0, 60)]; }
    results[i] = { tag: `${pg[0]} ${vp[0]}${dark ? ' dark' : ' light'}`, fails };
  }
}));
for (const r of results) {
  if (r.fails.length) { totalFail += r.fails.length; console.log(`FAIL  ${r.tag}: ${r.fails.join(', ')}`); table.push(`${r.tag.padEnd(30)} FAIL (${r.fails.join(',')})`); }
  else table.push(`${r.tag.padEnd(30)} PASS`);
}
await browser.close();
console.log('\n── CONSISTENCY SWEEP — page × viewport (FULL MATRIX) ──');
for (const row of table) console.log('  ' + row);
console.log(`\n${results.length} cells (${PAGES.length} page states × ${VIEWPORTS.length} viewports × light+dark)`);
console.log(`CONSISTENCY-SWEEP — ${totalFail === 0 ? 'ALL PASS' : totalFail + ' violations'}`);
process.exit(totalFail ? 1 : 0);
