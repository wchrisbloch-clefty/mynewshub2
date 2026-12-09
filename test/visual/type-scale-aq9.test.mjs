// AQ9 — ONE type/spacing/grid system gate. Fails when:
//   (1) a visible HTML text leaf's computed font-size is not on the token scale
//       (--fs-hero/lead/headline/subhead/title/body/meta/label, resolved at the
//       current viewport so the fluid clamps are honoured), ±0.8px tolerance;
//   (2) a vertical gap between consecutive rendered modules in the main feed
//       column or the right rail exceeds 48px (the "no dead band" rule);
//   (3) on desktop (>=1101px) the right rail starts with blank space (its first
//       visible child sits >24px below the rail top) — "the rail never starts blank".
// SVG text (tspan etc.) is excluded: chart/sparkline glyphs are not UI type.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';
const BASE=(process.env.BASE||'http://localhost:8137')+'/?debug=1';
const WIDTHS=[[390,844],[430,932],[820,1180],[1101,900],[1194,834],[1366,900],[1440,900]];
const PAGES=['general','business','bloom','sports','briefing','stateofplay'];
const b=await chromium.launch();
let fails=0; const log=[];
async function run(w,h,route,dark){
  const ctx=await b.newContext({viewport:{width:w,height:h},isMobile:w<=430,hasTouch:w<=430,colorScheme:dark?'dark':'light'});
  const p=await ctx.newPage();
  if(dark) await p.addInitScript(()=>{try{localStorage.setItem('dark','true')}catch{}});
  await installRealFixtures(p,{delayMax:120});
  await p.goto(BASE,{waitUntil:'domcontentloaded'}); await p.waitForTimeout(1500);
  if(route!=='general'){ await p.evaluate(r=>window.__nav(r),route).catch(()=>{}); await p.waitForTimeout(1300); }
  const res=await p.evaluate((w)=>{
    const probe=document.createElement('div'); document.body.appendChild(probe);
    const g=v=>{probe.style.fontSize=`var(${v})`; return parseFloat(getComputedStyle(probe).fontSize);};
    const toks=['--fs-hero','--fs-lead','--fs-headline','--fs-subhead','--fs-title','--fs-body','--fs-meta','--fs-label'].map(g);
    probe.remove();
    const vis=el=>{const s=getComputedStyle(el); if(s.display==='none'||s.visibility==='hidden'||+s.opacity<0.1) return false; const r=el.getBoundingClientRect(); return r.width>1&&r.height>1;};
    // (1) off-scale type
    const offscale={};
    document.querySelectorAll('.hub *').forEach(el=>{
      if(el.closest('svg')) return; const tag=el.tagName; if(/^(SCRIPT|STYLE|SVG|PATH|IMG|BR)$/.test(tag)) return;
      if(!vis(el)) return;
      const own=[...el.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join('').trim();
      if(own.length<2) return;
      const fs=parseFloat(getComputedStyle(el).fontSize); if(fs<9) return;
      if(!toks.some(t=>Math.abs(t-fs)<=0.8)){ const cls=(typeof el.className==='string')?el.className.split(/\s+/).slice(0,2).join('.'):tag.toLowerCase(); offscale[`${Math.round(fs*10)/10}px .${cls}`]=1; }
    });
    // (2) big vertical gaps inside the feed column and the rail
    const gaps=[];
    const scan=(container,label)=>{
      const c=document.querySelector(container); if(!c) return;
      const kids=[...c.children].filter(vis).map(e=>({e,r:e.getBoundingClientRect()})).sort((a,b)=>a.r.top-b.r.top);
      for(let i=1;i<kids.length;i++){ const gap=Math.round(kids[i].r.top-kids[i-1].r.bottom); if(gap>48){ const nm=x=>(typeof x.e.className==='string'?x.e.className.split(/\s+/)[0]:x.e.tagName); gaps.push(`${label}: ${gap}px between .${nm(kids[i-1])} and .${nm(kids[i])}`); } }
    };
    scan('.feed-col','feed'); scan('.sidebar','rail');
    // (3) rail starts blank (desktop only)
    let railBlank=null;
    if(w>=1101){ const sb=document.querySelector('.sidebar'); if(sb&&vis(sb)){ const kids=[...sb.children].filter(vis); if(kids.length){ const top=Math.round(kids[0].getBoundingClientRect().top-sb.getBoundingClientRect().top); if(top>24) railBlank=`rail first child ${top}px below rail top`; } } }
    return {offscale:Object.keys(offscale),gaps,railBlank};
  },w);
  await ctx.close();
  const tag=`${w}x${h} ${route} ${dark?'dark':'light'}`;
  let bad=false;
  if(res.offscale.length){ bad=true; log.push(`[${tag}] OFF-SCALE: ${res.offscale.join(' | ')}`); }
  if(res.gaps.length){ bad=true; log.push(`[${tag}] GAP>48: ${res.gaps.join(' ; ')}`); }
  if(res.railBlank){ bad=true; log.push(`[${tag}] RAIL-BLANK: ${res.railBlank}`); }
  if(bad) fails++;
}
const tasks=[];
for(const dark of [false,true]) for(const [w,h] of WIDTHS) for(const route of PAGES) tasks.push(()=>run(w,h,route,dark));
const CONC=6; let _i=0;
await Promise.all(Array.from({length:CONC},async()=>{ while(_i<tasks.length){ await tasks[_i++](); } }));
console.log(`\n=== AQ9 TYPE/SPACING/GRID — ${fails} failing cells of ${tasks.length} ===`);
log.slice(0,30).forEach(s=>console.log('  '+s));
console.log(fails?`\nFAIL (${fails} cells)`:'\nALL PASS: type on-scale, no >48px gaps, rail never starts blank');
await b.close();
process.exit(fails?1:0);
