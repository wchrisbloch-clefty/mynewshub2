// R103 — the Briefing page: three types, no AI call on a switch, own copies, Edit, Share, old copy. MOCKED (feeds, AI).
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';
const BASE = (process.env.BASE || 'http://localhost:8137') + '/?debug=1';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
// R107: the mock writes one line per numbered story. R153: its headline plus something its description says; bad = inventions only (a mix of true and
// invented sentences is in paragraph-r153 and briefing-honest-r107: this fixture gives two described stories, so one invention leaves no paragraph)
let bad = false; const said = c => [...String(c).matchAll(/^\[(\d+)\] (.+) \([^()]+\)$/gm)].map(m => `[${m[1]}] ${bad ? 'Zorblatt sparked a reckless record feud.' : `${m[2]}, in a real-shape excerpt.`}`).join('\n');
const b = await chromium.launch(), today = new Date().toDateString();
for (const [w, h] of [[390, 844], [1194, 834]]) {
  const open = async (seed, aiOk = true) => {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: w < 500 }), calls = [], errs = [];
    await installRealFixtures(ctx, { distinctImages: true });
    await ctx.route('**/api/summarize**', r => { const d = r.request().postDataJSON() || {}; if (d.mode !== 'briefing-gen') return r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }); calls.push(String(d.content || '')); return aiOk ? r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ summary: said(d.content), provider: 'Groq', model: 'openai/gpt-oss-120b', attempts: [] }) }) : r.fulfill({ status: 502, contentType: 'application/json', body: '{"error":"All providers failed","attempts":[]}' }); });
    await ctx.addInitScript(s => { try { if (!localStorage.getItem('seeded')) { localStorage.setItem('seeded', '1'); for (const [k, v] of Object.entries(s)) localStorage.setItem('v26_' + k, JSON.stringify(v)); } } catch { /* */ } }, seed);
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto(BASE, { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => typeof window.__nav === 'function'); await p.waitForTimeout(2000); await p.evaluate(() => window.__nav('briefing')); await p.waitForSelector('.tb-tabs'); await p.waitForTimeout(1800); return { ctx, p, calls, errs };
  };
  { const { ctx, p, calls, errs } = await open({ hub: { briefing: { pin: 'morning' } } });
    ok(await p.getAttribute('#tb-morning', 'aria-selected') === 'true' && calls.length === 1, `${w}: the pinned type opens and writes itself once (${calls.length} AI call)`);
    const body = await p.textContent('.briefing-inline-body'), firstOne = await p.textContent('.briefing-five li a'); ok(!/Zorblatt/.test(await p.textContent('.tb')) && body.startsWith(firstOne) && /generated just now/.test(await p.textContent('.tb')) && await p.locator('.briefing-five li').count() > 0, `${w}: one paragraph, the five things, its own time`);
    const said1 = await p.evaluate(() => window.__dbg.briefingAi.sentences); ok(said1.length > 1 && said1.every(x => x.used && !x.replaced && x.item), `${w}: the debug report lists each sentence, its story and whether it was used (${said1.length})`);
    { const shown = await p.$$eval('.briefing-five li a', e => e.map(x => x.textContent)); ok(said1.every(x => shown.some(t => t.startsWith(x.item.slice(0, 60)))), `${w}: every sentence belongs to a headline under it`); }
    await p.click('#tb-full'); await p.waitForTimeout(500);
    ok(calls.length === 1 && /Generate briefing/.test(await p.textContent('.tb')) && await p.locator('.briefing-quick-label').count() > 0, `${w}: Full day shows its sections and waits for a tap (no AI call)`);
    ok(await p.locator('[data-tb=changed]').count() === 1, `${w}: "What changed since this morning" is there, a morning briefing exists`);
    await p.click('.briefing-inline-refresh-btn'); await p.waitForTimeout(900); ok(calls.length === 2 && /whole day/.test(calls[1]), `${w}: a tap writes it`);
    await p.click('#tb-morning'); await p.waitForTimeout(300); await p.click('#tb-full'); await p.waitForTimeout(300); ok(calls.length === 2, `${w}: switching back and forth makes no AI call`);
    await p.click('#tb-industry'); await p.waitForTimeout(300); const boxes = p.locator('.tb-form .cp-briefing-cat'); ok(await boxes.count() === 9 && !/News/.test(await p.textContent('.tb-form')), `${w}: Industry asks first: 9 choices, no News`);
    await boxes.filter({ hasText: 'Energy' }).click(); await p.waitForTimeout(800);
    const cats = await p.$$eval('.briefing-quick-cat', e => e.map(x => x.dataset.cat)); ok((cats.length ? cats.every(c => c === 'bloom') : /ot enough new stories in Energy|Only/.test(await p.textContent('.tb'))) && await p.locator('.tb .briefing-inline-label', { hasText: 'Energy' }).count() === 1, `${w}: an Energy briefing is only Energy (${cats.join()})`);
    ok(calls.length === 2, `${w}: picking an industry makes no AI call`);
    await p.click('.tb-edit'); await p.waitForTimeout(200); await boxes.filter({ hasText: 'Comedy' }).click(); await boxes.filter({ hasText: 'Mailbox' }).click(); ok(await p.locator('.tb-form .cp-briefing-cat input:disabled').count() === 6, `${w}: three picks at most`);
    await p.click('.tb-form summary'); ok(await p.locator('.tb-form .cp-briefing-src').count() > 20, `${w}: Edit has the anchor sources too`);
    const small = await p.$$eval('.tb button, .tb summary, .tb label', e => e.filter(x => x.offsetParent && x.getBoundingClientRect().height < 43.5).map(x => x.textContent.slice(0, 20))); ok(w > 500 || !small.length, `${w}: tap targets 44 px (${small.slice(0, 4).join('|') || 'all'})`);
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${w}: no sideways scroll`);
    await p.screenshot({ path: `/tmp/claude-0/s/788652738377/scratchpad/shots/r103-ind-${w}.png` }).catch(() => {});
    await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForSelector('.tb-tabs', { timeout: 9000 }).catch(async () => { await p.evaluate(() => window.__nav('briefing')); await p.waitForSelector('.tb-tabs'); }); await p.waitForTimeout(1500);
    await p.screenshot({ path: `/tmp/claude-0/s/788652738377/scratchpad/shots/r103-am-${w}.png` }).catch(() => {});
    ok(calls.length === 2, `${w}: reopening within 90 minutes makes no AI call`); await p.click('#tb-industry'); ok(/Energy \+ Comedy \+ Mailbox Money/.test(await p.textContent('.tb')), `${w}: the picks are remembered`);
    ok(!errs.length, `${w}: no page errors ${errs.slice(0, 2).join(' | ')}`); await ctx.close(); }
  { const { ctx, p, calls } = await open({ hub: { briefing: { pin: 'full' } }, briefingCache: { date: today, body: 'Saved before the update.', bullets: ['Old bullet one.'], ts: Date.now() - 20 * 6e4 } });
    const t = await p.textContent('.tb'); ok(/Saved before the update/.test(t) && /Old bullet one/.test(t) && /generated 20m ago/.test(t) && !calls.length, `${w}: today's briefing saved before the update still opens`); await ctx.close(); }
  { bad = true; const { ctx, p, calls } = await open({ hub: { briefing: { pin: 'morning' } } }); bad = false;
    const t = await p.textContent('.tb'); ok(!/Headlines only|Zorblatt/.test(t) && !/did not match|Retry/.test(t) && await p.locator('.briefing-inline-body').count() === 0 && await p.locator('.briefing-five li').count() > 0 && calls.length === 1, `${w}: everything invented → the list alone, without a label, one AI call`); await ctx.close(); }
  { const { ctx, p } = await open({ hub: { briefing: { pin: 'morning' } } }, false);
    ok(/AI summary unavailable/.test(await p.textContent('.tb')) && await p.locator('.briefing-five li').count() > 0, `${w}: AI down → the list still shows, and says so`); await ctx.close(); }
}
await b.close(); console.log(`\nBRIEFING-PAGE-R103 — ${fail} failure(s)`); process.exit(fail ? 1 : 0);
