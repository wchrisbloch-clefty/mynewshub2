// R71 + R72 + R74 + R75 — old stories stay out of every pool; small report fields. Node part + browser (MOCKED).
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';
import { gateAncient, ancientReport, isAncient, ARCHIVE_SOURCES } from '../../src/modules/freshness-gate.js';
import { makeLastRun } from '../../src/modules/briefing/last-run.js';
const BASE = (process.env.BASE || 'http://localhost:8137') + '/?debug=1';
let fail = 0; const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };
const ago = h => new Date(Date.now() - h * 3600e3).toISOString(), log = {};
const kept = gateAncient([{ title: 'new', link: '1', source: 'Fox News', pubDate: ago(2) }, { title: 'six days', link: '2', source: 'Fox News', pubDate: ago(6 * 24) }, { title: 'Dominion', link: '3', source: 'Fox News', pubDate: ago(32255) }, { title: 'eight days', link: '4', source: 'CNN', pubDate: ago(8 * 24) }, { title: 'pod', link: '5', source: 'Huberman Lab', pubDate: ago(9000) }, { title: 'no date', link: '6', source: 'X', pubDate: '' }], { log });
gateAncient([{ title: 'Dominion', link: '3', source: 'Fox News', pubDate: ago(32255) }], { log }); // the same story on a reload is counted once
const R = ancientReport(log); ok(kept.map(k => k.link).join('') === '1256', 'older than 7 days is dropped; podcasts and undated items are kept');
ok(R.total === 2 && R.bySource[0].source === 'Fox News' && R.bySource[0].count === 1 && R.bySource[0].oldestAgeH === 32255, `ancientItems ${JSON.stringify(R)}`);
ok(isAncient({ pubDate: ago(9000) }) && ARCHIVE_SOURCES.size === 3, 'podcast back catalogue counts as ancient outside its own page');
const lr = makeLastRun({ timing: { prepMs: 1617, prep: { chunkMs: 20, sortMs: 1500, promptMs: 97, stories: 2348 }, requestMs: 5 } }); ok(lr.timing.prep.chunkMs === 20 && lr.timing.prep.sortMs === 1500 && lr.timing.prep.promptMs === 97, 'R74: lastRun.timing.prep splits chunk / sort / prompt');

const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1366, height: 1000 } }); const p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(String(e)));
const old = [0, 1, 2].map(i => ({ title: `Dominion voting settlement shakes network ${['', 'again', 'today'][i]}`, link: `https://ex.com/old/${i}`, pubDate: ago(32255), img: '', desc: 'Old.', feeds: [i] }));
await installRealFixtures(p, { distinctImages: true, extraItems: { general: old } });
let asked = null; await p.route(/api\/summarize/, r => { asked = r.request().postData() || ''; r.fulfill({ json: { summary: 'The day in brief. Markets were calm. Congress left town.\n- One thing happened.\n- Another thing happened.\n- A third thing happened.', provider: 'mock', model: 'mock-1', attempts: [] } }); });
await p.goto(BASE, { waitUntil: 'domcontentloaded' }); await p.waitForSelector('.toh-strip, .toh-card-lead', { timeout: 20000 }); await p.waitForFunction(() => window.__dbg && window.__dbg.trendingRendered && window.__dbg.breakingRendered, null, { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(2500);
const q = await p.evaluate(() => ({ anc: Object.keys(window.__dbg.ancient || {}), txt: /Dominion voting/.test(document.querySelector('#root').innerText), br: window.__dbg.breakingRendered }));
ok(q.anc.length > 0 && !q.txt, `a 3.7-year-old story from ${q.anc.join(', ')} is on no part of Home`);
ok(q.br && (q.br.rows.length > 0) === (q.br.hiddenReason === null), `R72: breakingRendered rows ${q.br.rows.length}, candidates ${q.br.candidates}, hiddenReason ${q.br.hiddenReason}`);
// R74: a manual Generate records the split
await p.evaluate(() => window.__nav('briefing')); await p.waitForTimeout(2000); await p.evaluate(() => { const g = [...document.querySelectorAll('button')].find(e => /generate|refresh briefing|regenerate/i.test(e.textContent)); if (g) g.click(); });
await p.waitForFunction(() => ((window.__dbg.briefingAi || {}).lastRun || {}).timing, null, { timeout: 12000 }).catch(() => {}); const t = await p.evaluate(() => ((window.__dbg.briefingAi || {}).lastRun || {}).timing);
ok(t && t.prep && ['chunkMs', 'sortMs', 'promptMs', 'stories'].every(k => Number.isFinite(t.prep[k])) && Math.abs(t.prep.chunkMs + t.prep.sortMs + t.prep.promptMs - t.prepMs) <= 3, `R74: live split ${JSON.stringify(t)}`);
// R72, since R165: the way to the Briefing stands in the last line of Today ("View all →" in the old box was 61×16)
await p.evaluate(() => window.__nav('general')); await p.waitForSelector('.gl-foot button', { timeout: 10000 }).catch(() => {});
const act = await p.evaluate(() => [...document.querySelectorAll('.gl-foot button')].map(e => { const r = e.getBoundingClientRect(), h = e.closest('.gl-foot').getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height), Math.round(h.height)]; }).filter(x => x[0]));
ok(act.length > 0 && act.every(([w, h]) => w >= 44 && h >= 44), `R72: sidebar action target ≥44×44 (w, h, header h) ${JSON.stringify(act)}`);
ok(asked != null && !/Dominion/.test(asked), 'the AI briefing prompt never sees the old story');
ok(!p.errs.length, `no page errors ${p.errs[0] || ''}`); await b.close();
console.log(`\nFRESHNESS-GATE-R71 — ${fail ? fail + ' FAIL' : 'ALL PASS'}`); process.exit(fail ? 1 : 0);
