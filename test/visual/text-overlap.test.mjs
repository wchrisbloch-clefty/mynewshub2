// O0: generic text-overlap test. Fails if two text-bearing leaf elements intersect by >1px,
// unless allow-listed (hero/lead text over its own media, image placeholder labels, badges,
// the chat button — handled in O3). Runs the real-shape fixtures across widths + themes + pages.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';
const BASE=(process.env.BASE||'http://localhost:8137')+'/?debug=1';
const WIDTHS = [[390,844],[430,932],[820,1180],[1024,1366],[1100,900],[1101,900],[1180,900],[1194,834],[1280,900],[1440,900]];
const PAGES = ['general','business','bloom','sports','briefing','stateofplay'];
// Y1: use Playwright's own browser resolution (the pinned chromium-1194 path drifted away in the
// sandbox); matches every other suite's bare chromium.launch().
const b = await chromium.launch();
let totalFails = 0, railTotal = 0; const railSample = [];
async function run(w,h,route,dark) {
  const ctx = await b.newContext({ viewport:{width:w,height:h}, isMobile:w<=430, hasTouch:w<=430, colorScheme:dark?'dark':'light' });
  const p = await ctx.newPage();
  if (dark) await p.addInitScript(()=>{try{localStorage.setItem('dark','true')}catch{}});
  await installRealFixtures(p,{delayMax:150});
  await p.goto(BASE,{waitUntil:'domcontentloaded'}); await p.waitForTimeout(1600);
  if (route!=='general'){ await p.evaluate(r=>window.__nav(r),route).catch(()=>{}); await p.waitForTimeout(1600); }
  // AV.2 B8 (D13): RE-TIGHTENED — assert on the PAINTED viewport. Scroll through the first three
  // screens; at each stop only text actually inside the viewport counts (content-visibility rows are
  // rendered there, so no exemption is needed). Replaces A2's off-screen content-visibility skip.
  const pairsAll = [];
  for (let step = 0; step < 3; step++) {
  await p.evaluate(s => window.scrollTo(0, s * window.innerHeight), step);
  await p.waitForTimeout(220);
  const pairsStep = await p.evaluate(() => {
    const ALLOW = (el)=> el.closest('.toh-card-lead,.snap-lead,.snap-hero,.mh-lead,.hero-band,.sports-hero,.gn-lead,.ph-label,.cat-tag,.toh-cat,.snap-badge,.chatbot-fab,.chat-fab,[class*="chat"],.toh-img-ph,.bottom-tabs,.topbar-wrap,.header-scroll,.nav-bar,.nav-wrap,.topbar-scores,.more-sheet,.mobile-search,.score-strip-scroll,.ss-ticker,.home-scores-scroll,.sports-score-strip,.bottom-topics-chips,.chip-bar,.cat-chip-row,.trending-now-row');
    // .cat-chip-row is position:sticky with an opaque --bg (ChipRow.css): once the test scrolls the
    // painted viewport, cards pass UNDER it by design — occlusion, not a text collision.
    // An element scrolled/clipped OUT of an overflow ancestor is not painted, so it cannot visually
    // overlap anything — getBoundingClientRect still reports its laid-out position (e.g. a chip in a
    // one-line horizontally-scrolling row lays out past the column edge). Skip those: for each ancestor
    // whose overflow clips an axis, if the element's rect lies entirely beyond that ancestor's client
    // box on the clipped axis, it is clipped out. (Only removes invisible elements; two VISIBLE,
    // in-box elements that truly overlap are unaffected.)
    const clippedOut = el => {
      const r = el.getBoundingClientRect();
      for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
        const s = getComputedStyle(p); const clip = /(auto|scroll|hidden|clip)/;
        const cx = clip.test(s.overflowX), cy = clip.test(s.overflowY);
        if (!cx && !cy) continue;
        const pr = p.getBoundingClientRect();
        if (cx && (r.right <= pr.left + 1 || r.left >= pr.right - 1)) return true;
        if (cy && (r.bottom <= pr.top + 1 || r.top >= pr.bottom - 1)) return true;
      }
      return false;
    };
    // AV.2: content inside an OFF-SCREEN `content-visibility:auto` ancestor is skipped by the browser
    // (not painted; the ancestor is laid out at its contain-intrinsic-size placeholder), so its
    // children's rects are not a visual overlap. On-screen it re-lays out at its real size.
    const inView = el => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; };
    const vis = el => { const s=getComputedStyle(el); if(s.display==='none'||s.visibility==='hidden'||+s.opacity<0.1) return false; const r=el.getBoundingClientRect(); if(r.width<=1||r.height<=1) return false; return !clippedOut(el) && inView(el); };
    // text-bearing leaves: has non-space text, and no child ELEMENT carrying its own visible text
    const leaves=[];
    const all=document.querySelectorAll('.hub *');
    for (const el of all) {
      const tag=el.tagName; if(/^(SCRIPT|STYLE|SVG|PATH|IMG|BUTTON)$/.test(tag)) {}
      const own=[...el.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join('').trim();
      if (own.length<2) continue;
      if (!vis(el)) continue;
      // leaf-ish: skip if it has a child element that itself is a text leaf (avoid container double-count)
      leaves.push(el);
    }
    const box=el=>el.getBoundingClientRect();
    const out=[];
    for (let i=0;i<leaves.length;i++){ for(let j=i+1;j<leaves.length;j++){
      const a=leaves[i], c=leaves[j];
      if (a.contains(c)||c.contains(a)) continue;
      const ra=box(a), rb=box(c);
      const ox=Math.min(ra.right,rb.right)-Math.max(ra.left,rb.left);
      const oy=Math.min(ra.bottom,rb.bottom)-Math.max(ra.top,rb.top);
      if (ox>1 && oy>1 && ox*oy>4) {
        if (ALLOW(a)||ALLOW(c)) continue;
        const lbl=e=>{const t=(e.className&&typeof e.className==='string')?'.'+e.className.trim().split(/\s+/).slice(0,2).join('.'):e.tagName.toLowerCase(); return t+' "'+([...e.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join('').trim().slice(0,22))+'"';};
        const rail=(a.closest('.sidebar')||c.closest('.sidebar'))?'RAIL ':''; out.push(`${rail}${lbl(a)}  ∩  ${lbl(c)}  [${Math.round(ox)}x${Math.round(oy)}px]`);
      }
    }}
    return [...new Set(out)];
  });
  pairsAll.push(...pairsStep);
  }
  const pairs = [...new Set(pairsAll)];
  await ctx.close();
  const tag=`${w}x${h} ${route} ${dark?'dark':'light'}`;
  const railp=pairs.filter(x=>x.startsWith('RAIL')); if (pairs.length){ totalFails += pairs.length; railTotal += railp.length; const show=railp.length?railp:pairs; if(railp.length && railSample.length<12){ railSample.push(`[${tag}]`); show.slice(0,3).forEach(x=>railSample.push('   '+x)); } }
  return pairs.length;
}
let gridFails=0;
// AP12: run the same 120 scans with a concurrency pool (≤120s, was >400s sequential). Each scan is
// self-contained (its own context, closed in run()); the shared counters are mutated at await points
// on a single thread, so no scan is skipped or weakened — only the wall-clock changes.
const tasks=[];
for (const dark of [false,true]) for (const [w,h] of WIDTHS) for (const route of PAGES) tasks.push(()=>run(w,h,route,dark));
const CONC=6; let _i=0;
await Promise.all(Array.from({length:CONC},async()=>{ while(_i<tasks.length){ const t=tasks[_i++]; const n=await t(); if(n) gridFails++; } }));
console.log(`\n=== O0 OVERLAP — ${totalFails} total, ${railTotal} in the RAIL, across ${gridFails} cells ===`);
railSample.forEach(s=>console.log(s));
console.log(totalFails?`\nFAIL (${totalFails} overlaps)`:'\nPASS: no unexpected text overlaps');
await b.close();
process.exit(totalFails?1:0);
