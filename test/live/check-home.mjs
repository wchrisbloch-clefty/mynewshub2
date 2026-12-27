// R137 — the live check: N first visits and N return visits to production, one at a time, with ?debug=1.
//   node test/live/check-home.mjs [N]        N is 2 unless given; 10 at most (20 loads)
// Vercel's checkpoint stops a cloud browser. The way in is the project's own bypass, which CB sets up; its value is read
// from VERCEL_AUTOMATION_BYPASS_SECRET, goes out as a header to HOST only, and is never printed. Without it, or when the
// checkpoint shows anyway, this says "live check left to the booth" and ends. It never looks for another way in.
import { pathToFileURL } from 'node:url';
export const HOST = 'mynewshub2.vercel.app', LEFT = 'live check left to the booth', MAX_LOADS = 20;
const TITLES = '.toh-title,.toh-text-title,.toh-compact-title';

// The page also calls ESPN, weather and picture hosts, so the header is never set for the whole browser. Chrome stops only
// requests to HOST here, and what is added to one request is not carried along when the answer sends it to another host.
export async function bypassOn(ctx, page, secret, host = HOST) {
  const cdp = await ctx.newCDPSession(page);
  cdp.on('Fetch.requestPaused', ({ requestId, request }) => {
    const u = new URL(request.url), ours = u.protocol === 'https:' && u.host === host;
    const headers = Object.entries(request.headers).map(([name, value]) => ({ name, value: String(value) }));
    if (ours) headers.push({ name: 'x-vercel-protection-bypass', value: secret }, { name: 'x-vercel-set-bypass-cookie', value: 'true' });
    cdp.send('Fetch.continueRequest', ours ? { requestId, headers } : { requestId }).catch(() => {}); // the page may be gone
  });
  await cdp.send('Fetch.enable', { patterns: [{ urlPattern: `https://${host}/*` }] });
}
const watch = sel => {
  window.__cls = 0; new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: 'layout-shift', buffered: true });
  const f = () => document.querySelector(sel) ? (window.__first = Math.round(performance.now())) : requestAnimationFrame(f); requestAnimationFrame(f);
};
const isCheckpoint = async (page, res) => !!res && (!!res.headers()['x-vercel-mitigated'] || [401, 403, 429].includes(res.status()) || new URL(page.url()).host !== HOST) || /security checkpoint|log in to vercel/i.test(await page.title().catch(() => ''));
const top = (page, n = 3) => page.evaluate(([s, k]) => [...document.querySelectorAll(s)].slice(0, k).map((e, i) => `${e.textContent.trim()} [outlets ${(document.querySelectorAll('.toh-strip [data-outlets]')[i] || { dataset: {} }).dataset.outlets || '?'}]`), [TITLES, n]);
const tap = (page, name) => page.evaluate(t => { const b = [...document.querySelectorAll('button')].find(e => e.textContent.trim() === t && e.tabIndex >= 0 && e.getClientRects().length); if (b) b.click(); return !!b; }, name);

export async function run({ env = process.env, n = 2, say = console.log, browser, settle = 14000, gap = 3000, viewport = { width: 500, height: 900 }, context = {} } = {}) {
  const secret = env.VERCEL_AUTOMATION_BYPASS_SECRET, print = s => say(secret ? String(s).split(secret).join('***') : String(s));
  if (!secret) { print(LEFT); return { left: true, loads: 0 }; }
  n = Math.min(MAX_LOADS / 2, Math.max(1, Math.floor(n) || 1)); const own = !browser; let loads = 0; const rows = [];
  try {
    browser = browser || await (await import('/opt/node22/lib/node_modules/playwright/index.mjs')).chromium.launch();
    for (let i = 0; i < n; i++) {
      const ctx = await browser.newContext({ viewport, ...context });
      for (const kind of ['first', 'return']) {
        const page = await ctx.newPage(); await page.addInitScript(watch, TITLES); await bypassOn(ctx, page, secret); loads++;
        const res = await page.goto(`https://${HOST}/?debug=1`, { waitUntil: 'domcontentloaded', timeout: 30000 });
        if (await isCheckpoint(page, res)) { print(LEFT); await ctx.close(); return { left: true, loads }; }
        await page.waitForTimeout(settle);
        const r = await page.evaluate(() => ({ movement: +window.__cls.toFixed(4), jumps: (window.__dbg || {}).scrollJumps, first: window.__first || null }));
        rows.push({ kind, ...r }); print(`${kind} visit ${i + 1}: movement ${r.movement.toFixed(4)}, content jumps ${r.jumps ?? 'not shown'}, first headline ${r.first == null ? 'never came' : r.first + ' ms'}`);
        if (kind === 'return' && i === n - 1) { // the other pages by tapping, so they cost no load
          print(`Home: ${(await top(page)).join(' | ') || 'no stories'}`);
          for (const name of ['AI & Tech', 'Business']) { const there = await tap(page, name); await page.waitForTimeout(settle / 2); print(`${name}: ${there ? (await top(page)).join(' | ') || 'no stories' : 'no such tab'}`); }
          const there = await tap(page, 'Briefing'); await page.waitForTimeout(settle / 2);
          print(`Briefing: ${there ? (await page.evaluate(() => [...document.querySelectorAll('.tb .briefing-quick-cat li a')].slice(0, 5).map(a => a.textContent.trim()))).join(' | ') || 'no stories' : 'no such tab'}`);
        }
        await page.close(); await new Promise(z => setTimeout(z, gap));
      }
      await ctx.close();
    }
    print(`${loads} loads`); return { left: false, loads, rows };
  } catch (e) { print(`live check stopped after ${loads} loads: ${String(e && e.message || e).split('\n')[0]}`); return { left: false, loads, rows, error: true }; }
  finally { if (own && browser) await browser.close(); }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) { const r = await run({ n: +(process.argv[2] || 2) }); process.exitCode = r.error ? 1 : 0; }
