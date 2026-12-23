// R80 (phone Today rings) + R81 (report gaps) + R82 (Houston Local position). Node half: ring order and uniqueness on
// invented stories. Browser half: 390×844 and 1194×834 — the drawn rings, where each opens, and the report fields.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';
import { buildTodayCards, ringsOf } from '../../src/modules/today/cards.js';
import { readableVia } from '../../src/modules/top-stories/event.js';
let fail = 0; const ok = (c, m) => { if (!c) fail++; console.log((c ? 'PASS ' : 'FAIL ') + m); };
const BASE = process.env.BASE || 'http://localhost:4173';
{ // ---- node half
  const now = Date.now(), ago = m => new Date(now - m * 60e3).toISOString(), arts = {};
  const T = ['Harbor bridge reopens after inspection', 'Grain exports climb on river levels', 'City council passes flood bond', 'Museum returns stolen bronze horse', 'Rail strike ends after nine days', 'Vaccine plant opens in Tulsa', 'Lake ferry sinks, all rescued'];
  const catOf = i => ['general', 'business', 'general', 'business', 'sports', 'general', 'sports'][i];
  T.forEach((title, i) => ['BBC', 'Reuters', 'NPR', 'CNN'].forEach((source, k) => (arts[catOf(i)] = arts[catOf(i)] || []).push({ title, link: `https://${source}.test/${i}`, source, pubDate: ago(10 + i + k), desc: 'A plain sentence.', cat: catOf(i) })));
  const cats = { general: { label: 'News' }, business: { label: 'Business' }, sports: { label: 'Sports' } };
  const cards = buildTodayCards({ arts, cats, breaking: [{ title: 'Dam gate fails north of Example City', link: 'https://x.test/b', source: 'Outlet 9', pubDate: ago(4), cat: 'general' }], since: { count: 12, label: '9:40 AM', items: [{ title: 'Newest one' }] }, voices: [1, 2, 3].map(i => ({ title: 'Post ' + i, link: 'https://v.test/' + i, voice: 'Voice ' + i })), nextAt: now });
  const rings = ringsOf(cards), labels = rings.map(r => r.label); console.log('   ', rings.map(r => `${r.label}×${r.n}@${r.start}`).join(' · '));
  ok(labels[0] === 'Break' && labels[1] === 'Briefing', 'Breaking first, then Briefing'); ok(new Set(labels).size === labels.length, 'no label twice');
  const five = cards.filter(c => c.kind === 'five'), byCat = new Map(); for (const c of five) byCat.set(c.cat, (byCat.get(c.cat) || 0) + 1);
  ok([...byCat].every(([c, n]) => rings.some(r => r.cat === c && r.n === n && cards[r.start].cat === c && r.label !== 'Break')), `one ring per category with its card count ${JSON.stringify([...byCat])}`);
  ok(rings.every(r => r.start >= 0 && cards[r.start] && r.ids.includes(cards[r.start].id)), 'every ring opens at its own first card');
  ok(cards.at(-1).kind === 'end' && ringsOf([{ kind: 'end' }]).length === 0, 'END stays last and has no ring');
  ok(readableVia('words:inventorie+oil') === 'words:inventory+oil' && readableVia('words:movie+star') === 'words:movie+star', 'R81: "inventorie" is written "inventory"');
}
const b = await chromium.launch();
for (const [w, h] of [[390, 844], [1194, 834]]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: w < 768, hasTouch: true }); await installRealFixtures(ctx, { distinctImages: true, houston: true });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e))); await p.goto(BASE + '/?debug=1&automore=1', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__dbg && window.__dbg.interaction && window.__dbg.interaction.more, null, { timeout: 25000 }).catch(() => {}); await p.waitForTimeout(1500);
  const r = await p.evaluate(() => window.__buildDeviceReport()); const more = r.interaction && r.interaction.more;
  ok(more && more.auto === true && more.open > 0 && more.open < 1000, `[${w}] interaction.more filled by one automatic tap: ${JSON.stringify(more)}`);
  ok(!(await p.$('.menu-sheet-overlay, .nav-more-menu:not([hidden])')), `[${w}] the menu it opened is closed again`);
  ok(r.phoneReport === (w < 768) && r.viewport.w === w, `[${w}] phoneReport ${r.phoneReport}, viewport.w ${r.viewport.w}`); ok('moreTrace' in r || w >= 768, `[${w}] moreTrace kept`);
  const H = r.houstonLocal, want = w < 768 ? { phone: 'under-top-stories' } : { ipad: 'after-latest' };
  ok(H.rendered && H.placement && Object.entries(want).every(([k, v]) => H.placement[k] === v) && H.placement.asDesigned, `[${w}] R82 Houston Local: ${JSON.stringify(H.placement)} (${H.position})`);
  if (w < 768) {
    const q = await p.evaluate(() => [...document.querySelectorAll('.today-ring')].map(e => { const n = e.querySelector('.today-name'), c = e.querySelector('.today-count'), b = e.getBoundingClientRect(); return { label: n.textContent, count: c ? +c.textContent : 1, size: parseFloat(getComputedStyle(n).fontSize), h: b.height, w: b.width, cut: n.scrollWidth > n.clientWidth + 1, glyph: e.querySelector('.today-glyph').firstChild.textContent }; }));
    console.log('   ', q.map(x => `${x.label}${x.count > 1 ? '(' + x.count + ')' : ''}`).join(' · '));
    ok(q.length >= 2 && new Set(q.map(x => x.label)).size === q.length, '[390] no two rings share a label');
    const L = q.map(x => x.label), i = L.indexOf('Break'), j = L.indexOf('Briefing'); ok((i === -1 || i === 0) && j === (i === 0 ? 1 : 0), '[390] order: Breaking (when there is any), Briefing, then the rest');
    ok(q.every(x => x.glyph && x.size === 12 && x.h >= 44 && x.w >= 44 && !x.cut), '[390] glyph + whole 12 px label, 44 px targets');
    const last = await p.locator('.today-ring').count() - 1; const name = await p.locator('.today-ring').nth(last).getAttribute('aria-label'); await p.locator('.today-ring').nth(last).tap(); await p.waitForSelector('.tv');
    const title = name.split(': ').slice(1).join(': ').replace(/ \(unread\)$/, ''); ok((await p.locator('.tv').innerText()).includes(title.slice(0, 30)), `[390] the last ring opens at its own card ("${title.slice(0, 40)}")`);
    if (process.env.SHOT) { await p.keyboard.press('Escape'); await p.waitForTimeout(500); await p.screenshot({ path: process.env.SHOT }); }
  }
  ok(!errs.length, `[${w}] no page errors ${errs[0] || ''}`); await ctx.close();
}
await b.close(); console.log(fail ? `\nFAIL (${fail})` : '\nRINGS + REPORT R80/R81/R82: ALL PASS'); process.exit(fail ? 1 : 0);
