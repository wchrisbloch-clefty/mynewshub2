// R89 — the Today strip is off the phone. With BASE_OLD set (the build before) the lead card's gain is measured in
// the same run; without it only the new build is checked. Mocked feeds, Chromium.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';
const NEW = process.env.BASE || 'http://localhost:8137', OLD = process.env.BASE_OLD || '';
let fail = 0; const ok = (c, m) => { if (!c) fail++; console.log((c ? 'PASS ' : 'FAIL ') + m); };
const b = await chromium.launch();
async function look(base, w, h) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: w < 700, hasTouch: true }); await installRealFixtures(ctx, { distinctImages: true, houston: true });
  const p = await ctx.newPage(), reqs = []; p.on('request', r => reqs.push(r.url()));
  await p.addInitScript(() => { window.__cls = 0; new PerformanceObserver(l => l.getEntries().forEach(e => { if (!e.hadRecentInput) window.__cls += e.value; })).observe({ type: 'layout-shift', buffered: true }); if (!localStorage.getItem('v26_lastVisit')) localStorage.setItem('v26_lastVisit', String(Date.now() - 6 * 3600e3)); });
  await p.goto(base + '/?debug=1', { waitUntil: 'domcontentloaded' }); await p.waitForSelector('.toh-card-lead', { timeout: 25000 }); await p.waitForTimeout(4500);
  const r = await p.evaluate(() => { const y = s => { const e = document.querySelector(s); if (!e) return null; const q = e.getBoundingClientRect(); return [q.left, q.top + scrollY, q.width].map(n => Math.round(n * 10) / 10); }; const D = window.__dbg, rep = window.__buildDeviceReport();
    return { lead: y('.toh-card-lead'), geo: ['.toh-strip', '.toh-card-lead', '.th-mod', '.rail-stack', '[data-houston-local="1"]'].map(y), rings: document.querySelectorAll('.today-ring').length, cls: window.__cls, hook: D.mobileHook, u44: rep.controlsUnder44, sl: [...(D.startupSlices || []).map(x => x.cat), ...(D.startupPhases || []).map(x => x.name)].filter(n => /^today/.test(n)) }; });
  await ctx.close(); return { ...r, chunks: reqs.filter(u => /TodayViewer|\/assets\/cards-/.test(u)).length };
}
for (const [w, h] of [[393, 695], [375, 667]]) {
  const n = await look(NEW, w, h), o = OLD && await look(OLD, w, h);
  if (o) ok(Math.abs(o.lead[1] - n.lead[1] - 80) <= 2, `[${w}×${h}] lead card top ${o.lead[1]} → ${n.lead[1]} px (${Math.round(o.lead[1] - n.lead[1])} px higher)`); else console.log(`    [${w}×${h}] lead card top ${n.lead[1]}`);
  ok(n.rings === 0 && n.chunks === 0 && !n.sl.length, `[${w}] no ring, no Today chunk, no "today" slice or phase`);
  ok(n.cls < 0.01 && n.u44 === 0, `[${w}] CLS ${n.cls.toFixed(4)}, controlsUnder44 ${n.u44}`);
  ok(n.hook.todayRings === 0 && !n.hook.ringLabels.length && n.hook.stripHidden === 'retired-r12', `[${w}] mobileHook: retired-r12`);
}
if (OLD) for (const [w, h] of [[1024, 768], [1366, 1024]]) { const o = await look(OLD, w, h), n = await look(NEW, w, h); ok(JSON.stringify(o.geo) === JSON.stringify(n.geo), `[${w}] Home geometry unchanged ${JSON.stringify(n.geo)}${JSON.stringify(o.geo) === JSON.stringify(n.geo) ? '' : ' was ' + JSON.stringify(o.geo)}`); }
await b.close(); console.log(fail ? `\nFAIL (${fail})` : '\nTODAY RETIRED R89: ALL PASS'); process.exit(fail ? 1 : 0);
