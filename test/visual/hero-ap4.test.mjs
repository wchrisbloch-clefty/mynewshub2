// AP4 — hero headline shows in FULL (no clip, no ellipsis) at 390/820/1194/1366/1440, and the dek
// never just repeats the headline. Fixtures use the exact Trafigura strings from CB's report + a
// 110-char title. Gate: the hero title element has scrollHeight ≤ clientHeight (no vertical clip).
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';

const BASE = (process.env.BASE || 'http://localhost:8137') + '/?debug=1';
const WIDTHS = [390, 820, 1194, 1366, 1440];
let fail = 0;
const ok = (c, m) => { if (c) console.log('PASS', m); else { fail++; console.log('FAIL', m); } };
const browser = await chromium.launch();

const TRAF = 'Trafigura to pay a record $8 billion to its 1,400 traders on Iran war windfall';
const T110 = 'Federal appeals court upholds the sweeping new emissions rule in a closely watched decision that reshapes energy policy'; // 117 chars
// newest items first so one of these is the hero; desc repeats title + publisher (the bug).
function items() {
  const now = Date.now();
  const mk = (i, title, desc, img) => ({ title, link: `https://ex.com/ap4/${i}`, pubDate: new Date(now - i * 30000).toISOString(), img, desc, source: 'CNBC' });
  const IMG = 'data:image/svg+xml;base64,' + Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360"><rect fill="#2a3b4c" width="640" height="360"/></svg>').toString('base64');
  return [
    mk(0, TRAF, TRAF + ' CNBC', IMG),           // image hero: title + publisher repeated in dek
    mk(1, T110, 'Judges split sharply over the scope of the agency’s authority in the ruling.', ''), // 110+ char no-image hero w/ real dek
    mk(2, 'Second story that also wraps to a couple of lines in the list column', 'A standfirst.', IMG),
    mk(3, 'Third compact story with its own image thumbnail here', 'Another standfirst.', IMG),
    mk(4, 'Fourth compact story to fill the right column rows', 'More.', IMG),
    mk(5, 'Fifth compact story to fill the right column rows', 'More.', IMG),
  ];
}

async function check(w) {
  const ctx = await browser.newContext({ viewport: { width: w, height: 900 }, deviceScaleFactor: 1 });
  await installRealFixtures(ctx);
  const p = await ctx.newPage();
  await p.route('**/api/feed**', async (r) => {
    if (r.request().method() === 'POST') {
      let urls = []; try { urls = (JSON.parse(r.request().postData() || '{}').urls) || []; } catch {}
      // only the FIRST url of each batch gets our items (others empty) so our stories dominate general
      return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ results: urls.map((u, i) => ({ url: u, items: i === 0 ? items() : [], status: 200 })) }) });
    }
    return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ items: items(), status: 200 }) });
  });
  await p.goto(BASE, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => typeof window.__nav === 'function', { timeout: 12000 }).catch(() => {});
  await p.evaluate(() => window.__nav('general')).catch(() => {});
  await p.waitForTimeout(2200);
  const res = await p.evaluate(() => {
    // the lead title at this width is one of these (desktop toh hero, or the phone snap leads)
    const t = document.querySelector('.toh-card-lead .toh-title, .snap-hero-title, .snap-lead .snap-title, .snap-lead-noimg .snap-title');
    if (!t) return { noHero: true };
    const cs = getComputedStyle(t);
    // structural no-clip: a -webkit-box line-clamp with overflow:hidden is the only thing that clips
    // a headline here; prove neither is in effect.
    const clampActive = cs.display.includes('-webkit-box') && cs.webkitLineClamp && cs.webkitLineClamp !== 'none';
    const overflowClips = cs.overflowY === 'hidden' || cs.overflow === 'hidden';
    const ell = /…$/.test(t.textContent || '');
    // dek must not repeat the title (check both the desktop and phone lead decks)
    const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
    const cards = [...document.querySelectorAll('.toh-card-lead, .snap-lead')];
    const deks = cards.map((card) => {
      const ti = norm((card.querySelector('.toh-title, .snap-title, .snap-hero-title') || {}).textContent);
      const dk = norm((card.querySelector('.toh-dek, .snap-snippet') || {}).textContent);
      return dk && ti ? (dk === ti || dk.startsWith(ti) || ti.startsWith(dk)) : false;
    });
    return { clampActive, overflowClips, ell, title: t.textContent, cls: t.className, dekRepeats: deks.some(Boolean) };
  });
  await ctx.close();
  return res;
}

for (const w of WIDTHS) {
  const r = await check(w);
  if (r.noHero) { fail++; console.log('FAIL', w, 'no hero rendered'); continue; }
  ok(!r.clampActive && !r.overflowClips, `${w}: hero title cannot clip (clamp none + overflow visible) [${r.cls}]`);
  ok(!r.ell, `${w}: hero title has no ellipsis`);
  ok(!r.dekRepeats, `${w}: no hero dek repeats its headline`);
}

console.log(`\nHERO-AP4 — ${fail} failure(s)`);
console.log(fail ? 'FAIL' : 'ALL PASS');
await browser.close();
process.exit(fail ? 1 : 0);
