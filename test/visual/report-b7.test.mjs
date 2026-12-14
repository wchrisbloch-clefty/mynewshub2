// AV.2 B7 (D12) — report truth in the real render (?debug=1, 1366 iPad-landscape):
//   • More-menu picks carry contentMs (content painted) next to the shell `ms`;
//   • `rails` lists the active page's rail modules IN ORDER with row counts + dedupe drops;
//   • imagesRendered splits thumbs into expected (had an image candidate) / rendered / rejected /
//     textByDesign, so a deliberate text row never reads as a missing image;
//   • the More-menu view chunks are prefetched on idle (Trending / Radar load before the tap).
// MOCKED fixtures; device timings are NEEDS-DEVICE.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';
import { EXTRA } from './dec12fix.mjs';

const BASE = (process.env.BASE || 'http://localhost:8137') + '/?debug=1';
let fail = 0; const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1366, height: 892 }, hasTouch: true });
await installRealFixtures(ctx, { batchStub: true, extraItems: EXTRA });
const p = await ctx.newPage();
const chunks = [];
p.on('request', r => { const u = r.url(); if (/\/assets\/(TrendingV2Section|RadarPage)[-.]/.test(u)) chunks.push({ u: u.split('/').pop(), t: Date.now() }); });
const t0 = Date.now();
await p.goto(BASE, { waitUntil: 'domcontentloaded' });
await p.waitForFunction(() => typeof window.__nav === 'function', { timeout: 12000 }).catch(() => {});
await p.waitForTimeout(5500);
ok(chunks.some(c => /RadarPage/.test(c.u)), `Radar view chunk prefetched on idle, before any tap (${chunks.map(c => c.u.split('-')[0] + '@' + (c.t - t0) + 'ms').join(', ') || 'none'})`);
// rails + images from the report
const rep1 = await p.evaluate(() => window.__buildDeviceReport());
const mods = (rep1.rails && rep1.rails.modules) || [];
console.log('   rails:', JSON.stringify(rep1.rails));
const ORDER = ['topHeadlines', 'moves', 'forMe', 'alsoMoving', 'trending', 'connections', 'myTeams'];
ok(mods.length >= 2 && mods[0].module === 'topHeadlines' && mods.every((m, i) => i === 0 || ORDER.indexOf(mods[i - 1].module) <= ORDER.indexOf(m.module)), `rails: ordered modules with row counts (${mods.map(m => m.module + ':' + m.rows).join(' → ')})`);
ok(rep1.rails && 'dedupeDrops' in rep1.rails, `rails carries the composer's dedupe drops (${rep1.rails && rep1.rails.dedupeDrops})`);
const im = rep1.imagesRendered || {};
console.log('   imagesRendered:', JSON.stringify(im));
ok(['thumbsExpected', 'thumbsRendered', 'thumbsRejected', 'thumbsTextByDesign'].every(k => typeof im[k] === 'number'), 'imagesRendered splits expected / rendered / rejected / textByDesign');
ok(im.thumbsRendered + im.thumbsRejected === im.thumbsExpected, `expected = rendered + rejected (${im.thumbsExpected} = ${im.thumbsRendered} + ${im.thumbsRejected}); text rows by design: ${im.thumbsTextByDesign}`);
// More-menu contentMs
const clicked = await p.evaluate(() => { const x = [...document.querySelectorAll('.dbg-overlay button')].find(e => /Run interaction test/.test(e.textContent || '')); if (x) { x.click(); return true; } return false; });
ok(clicked, 'the "Run interaction test" button exists');
await p.waitForTimeout(9000);
const rep = await p.evaluate(() => window.__buildDeviceReport());
const picks = (rep.interaction && rep.interaction.more && rep.interaction.more.picks) || [];
console.log('   picks:', JSON.stringify(picks));
ok(picks.length > 0 && picks.every(x => typeof x.ms === 'number' && typeof x.contentMs === 'number' && x.contentMs >= x.ms), `every More pick reports contentMs ≥ shell ms (${picks.map(x => `${x.label}:${x.ms}/${x.contentMs}`).join(', ')})`);
await b.close();
console.log(fail ? `\nREPORT-B7: ${fail} FAIL` : '\nREPORT-B7: ALL PASS');
process.exit(fail ? 1 : 0);
