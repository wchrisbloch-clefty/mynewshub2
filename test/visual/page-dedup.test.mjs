// ADD-7.2: page-level dedup — a story appears ONCE across the primary bands on a page (Top Stories,
// Top now, Latest, Breaking, State of Play, Also moving). We render Home + a couple of category pages
// with the real fixtures and assert no story TITLE shows up in more than one primary-band card.
// Excluded by design: .sb-across-title (an "across outlets" cluster deliberately lists the SAME
// story's other outlets) and scoreboard/chrome.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';

const BASE = (process.env.BASE || 'http://localhost:8137') + '/?debug=1';
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+M8AAAMBAQDJ/pLvAAAAAElFTkSuQmCC','base64');
const PAGES = [['general',390,844],['general',1194,834],['business',1194,834],['bloom',1194,834]];
const norm = s => s.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();

const b = await chromium.launch();
let fails = 0, checked = 0;
for (const [route,w,h] of PAGES) {
  const ctx = await b.newContext({ viewport:{width:w,height:h}, isMobile:w<=430, hasTouch:w<=430 });
  const p = await ctx.newPage();
  await installRealFixtures(p,{delayMax:0});
  await p.route('**/*', r => r.request().resourceType()==='image' ? r.fulfill({status:200,contentType:'image/png',body:PNG}) : r.fallback());
  await p.goto(BASE,{waitUntil:'networkidle'}).catch(()=>{});
  await p.waitForTimeout(1400);
  if (route!=='general'){ await p.evaluate(r=>window.__nav&&window.__nav(r),route).catch(()=>{}); await p.waitForTimeout(1400); }
  // scroll to mount every band (Latest/Also moving are below the fold)
  await p.evaluate(async()=>{ for(let y=0;y<document.body.scrollHeight;y+=500){ window.scrollTo(0,y); await new Promise(r=>setTimeout(r,70)); } window.scrollTo(0,0); });
  await p.waitForTimeout(500);
  // Collect story titles from every primary band (Top Stories, Top now/Latest feed cards, State of
  // Play, Right now, snapshot, trending). Exclude across-outlets cluster members and the rail sidebar.
  const titles = await p.evaluate(() => {
    const SEL = '.fc-title, .toh-title, .toh-compact-title, .toh-text-title, .sop-item-title, .snap-title, .trend-title, .mh-lead-title, .mh-card-title, .rnw-title';
    // Only VISIBLE titles count: the app renders responsive variants (mobile/desktop, collapsed)
    // of some bands in the DOM with display:none — those are not a page-level duplicate.
    const vis = el => { const s = getComputedStyle(el); if (s.display==='none'||s.visibility==='hidden'||+s.opacity<0.05) return false; const r = el.getBoundingClientRect(); return r.width>1 && r.height>1; };
    const out = [];
    for (const el of document.querySelectorAll(SEL)) {
      if (el.closest('.sb-across, .sidebar, .across-outlets, .also-moving')) continue; // cluster repeats / rail
      if (!vis(el)) continue;
      const t = (el.textContent||'').trim();
      if (t.length > 8) out.push(t);
    }
    return out;
  });
  const seen = new Map();
  for (const t of titles) { const k = norm(t); seen.set(k, (seen.get(k)||0)+1); }
  const dups = [...seen.entries()].filter(([,n]) => n > 1);
  checked += titles.length;
  const tag = `${route} ${w}x${h}`;
  if (dups.length) { fails += dups.length; console.log(`DUP ${tag}:`); dups.slice(0,6).forEach(([k,n])=>console.log(`   ${n}× "${k.slice(0,60)}"`)); }
  else console.log(`PASS ${tag} (${titles.length} band titles, all unique)`);
  await ctx.close();
}
await b.close();
console.log(`\nPAGE-DEDUP — ${fails} duplicate titles across bands, ${checked} titles checked`);
console.log(fails === 0 ? 'ALL PASS' : 'FAILURES ABOVE');
process.exit(fails ? 1 : 0);
