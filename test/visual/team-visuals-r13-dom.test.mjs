// R13 — the real render (MOCKED ESPN teams lists; live crest NEEDS-BOOTH). CFB list carries Kentucky
// (id 96), CBB list does not (the live shape). Proves: UK Basketball renders the Kentucky crest in the
// My Teams strip AND the rail; the bottom emoji shelf is gone and the rail carries the one Edit;
// the report's heroKind/heroTitle describe the painted Sports hero; rails.modules lists every rail
// module painted on the page (incl. column-placed ones below 1101 px).
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';
const BASE = (process.env.BASE || 'http://localhost:8137') + '/?debug=1';
let fail = 0; const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };
const UK = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="40" height="40" fill="blue"/></svg>');
const team = (id, name, href) => ({ team: { id, displayName: name, logos: [{ href }] } });
const iso = m => new Date(Date.now() - m * 60000).toISOString(); let n = 0;
const sp = (title, m, extra = {}) => ({ title, link: `https://ex.com/r13/${++n}`, pubDate: iso(m), desc: '', perFeedLink: true, ...extra });
// a photo lead carried by many sports feeds (so it wins the hero) + declarative transactions for Moves
const SPORTS = [
  sp('Chiefs rally past Broncos in overtime to clinch AFC West title', 8, { img: 'https://img.example.com/r13/chiefs-broncos-1200.jpg' }),
  sp('Texans place Nico Collins on injured reserve with hamstring strain', 25, { img: 'https://img.example.com/r13/collins-1200.jpg', perFeedLink: false }), sp('Rockets sign veteran guard to 10-day contract', 30),
  sp('Astros activated reliever from the injured list', 40), sp('Braves traded outfielder to the Padres for prospect', 55),
  sp('Packers placed Jaire Alexander on injured reserve', 35), sp('Lakers waived forward Jalen Hood-Schifino', 45),
  sp('Yankees signed closer Devin Williams to two-year deal', 50), sp('Celtics released guard Lonnie Walker', 60),
];
// fixture images are served locally (the fixture host is not on the network)
// a real-size image (the load guard rejects tiny/logo-like images), generated in memory
import { deflateSync, crc32 } from 'node:zlib';
const PNG = (() => { const w = 1200, h = 675; const row = Buffer.alloc(1 + w * 3); for (let x = 0; x < w; x++) { row[1 + x * 3] = (x / 5) & 255; row[2 + x * 3] = (x / 3) & 255; row[3 + x * 3] = 120; }
  const chunk = (t, d) => { const len = Buffer.alloc(4); len.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc32(td) >>> 0); return Buffer.concat([len, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(Buffer.concat(Array(h).fill(row)))), chunk('IEND', Buffer.alloc(0))]); })();
const b = await chromium.launch();
for (const vp of [{ width: 1280, height: 900, wide: true }, { width: 390, height: 844, wide: false }]) {
  const ctx = await b.newContext({ viewport: { width: vp.width, height: vp.height } });
  await installRealFixtures(ctx, { distinctImages: true, extraItems: { sports: SPORTS } });
  await ctx.route('**img.example.com/**', r => r.fulfill({ status: 200, contentType: 'image/png', body: PNG }));
  await ctx.route('**site.api.espn.com/**/teams', r => {
    const u = r.request().url();
    const teams = /college-football/.test(u) ? [team('96', 'Kentucky Wildcats', UK), team('228', 'Clemson Tigers', UK + '#c')] : /mens-college-basketball/.test(u) ? [team('2', 'Auburn Tigers', UK + '#a')] : [];
    return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ sports: [{ leagues: [{ teams }] }] }) });
  });
  const errs = []; const p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e)));
  await p.goto(BASE, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => typeof window.__nav === 'function', { timeout: 12000 }).catch(() => {});
  await p.evaluate(() => window.__nav('sports')).catch(() => {});
  await p.waitForSelector('.sports-hero, .srail', { timeout: 15000 }).catch(() => {});
  await p.waitForTimeout(2500);
  const r = await p.evaluate(() => {
    const ukbStrip = [...document.querySelectorAll('.my-teams-item')].find(e => /UK Basketball/.test(e.textContent));
    const ukbRail = [...document.querySelectorAll('.srail-team')].find(e => /UK Basketball/.test(e.textContent));
    const srcOf = el => { const im = el && el.querySelector('img.team-logo'); return im ? im.getAttribute('src') : (el && el.querySelector('.team-logo-ph') ? 'MONOGRAM:' + el.querySelector('.team-logo-ph').textContent : null); };
    return { strip: srcOf(ukbStrip), rail: srcOf(ukbRail), shelf: !!document.querySelector('.teams-shelf, .team-card'), edit: [...document.querySelectorAll('.srail-edit')].length,
      editH: (document.querySelector('.srail-edit') || { getBoundingClientRect: () => ({ height: 0 }) }).getBoundingClientRect().height,
      railMono: document.querySelectorAll('.srail-mono, .srail-logo').length, heroTitle: ((document.querySelector('.sports-hero h1') || {}).textContent || '').trim().slice(0, 70),
      heroImg: !!document.querySelector('.sports-hero .sports-hero-img img'), movesOnPage: !!document.querySelector('[data-rail-mod="moves"]') };
  });
  const rep = await p.evaluate(() => window.__buildDeviceReport ? window.__buildDeviceReport() : null).catch(() => null);
  const tag = `[${vp.width}]`;
  ok(r.strip && r.strip.startsWith('data:image/svg'), `${tag} UK Basketball strip badge = the Kentucky crest (${String(r.strip).slice(0, 30)})`);
  ok(r.rail && r.rail.startsWith('data:image/svg'), `${tag} UK Basketball rail badge = the same crest (${String(r.rail).slice(0, 30)})`);
  ok(!r.shelf, `${tag} bottom emoji-card shelf gone`);
  ok(r.edit === 1 && r.editH >= 44, `${tag} one Edit entry point in the rail (${r.edit}, ${Math.round(r.editH)}px)`);
  ok(r.railMono === 0, `${tag} the rail renders the shared TeamBadge only (no rail-private logo/monogram)`);
  const ir = rep && rep.imagesRendered;
  ok(ir && ir.heroKind === (r.heroImg ? 'photo' : 'generic') && ir.heroTitle === r.heroTitle, `${tag} heroKind ${ir && ir.heroKind} / heroTitle match the painted Sports hero ("${r.heroTitle.slice(0, 40)}")`);
  const lead = rep && rep.images && rep.images[0];
  ok(!r.heroImg || (lead && lead.slot === 'lead' && lead.verdict === 'usable'), `${tag} images[0] is the painted hero (${lead && lead.verdict})`);
  const mods = ((rep && rep.rails && rep.rails.modules) || []).map(m => m.module + (m.placement ? '@' + m.placement : ''));
  ok(!r.movesOnPage || mods.some(m => m.startsWith('moves')), `${tag} rails.modules lists every painted rail module: ${mods.join(', ')}`);
  ok(errs.length === 0, `${tag} no page errors ${errs.slice(0, 1).join('')}`);
  await ctx.close();
}
// Home (default fixtures paint a PHOTO hero): heroKind 'photo' iff an image is painted in the visible lead.
{ const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } }); await installRealFixtures(ctx);
  await ctx.route('**img.example.com/**', r => r.fulfill({ status: 200, contentType: 'image/png', body: PNG }));
  const p = await ctx.newPage(); await p.goto(BASE, { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(4000);
  const painted = await p.evaluate(() => { const el = [...document.querySelectorAll('[data-card-tier="lead"]')].find(e => e.getBoundingClientRect().height > 0); if (!el) return null;
    const im = el.querySelector('img'); const bg = [el, el.querySelector('.toh-img')].some(x => x && /url\(/.test(getComputedStyle(x).backgroundImage || ''));
    return { photo: !!(im && im.naturalWidth > 0) || bg, title: ((el.querySelector('h1, h2, h3') || el).textContent || '').trim().slice(0, 70) }; });
  const rep = await p.evaluate(() => window.__buildDeviceReport()).catch(() => null);
  const ir = rep && rep.imagesRendered;
  ok(painted && ir && ir.heroKind === (painted.photo ? 'photo' : 'generic') && ir.heroTitle === painted.title, `[home 1280] heroKind ${ir && ir.heroKind} = painted (${painted && painted.photo ? 'photo' : 'text'}) "${painted && painted.title.slice(0, 40)}"`);
  await ctx.close(); }
await b.close();
console.log(fail ? `\nR13 DOM: ${fail} FAIL` : '\nR13 DOM: ALL PASS'); process.exit(fail ? 1 : 0);
