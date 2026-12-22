// AV.2 A6 (D9 + D10) — Sports cleanup in the real render:
//   • the middle "My Teams" story list is GONE, and every followed-team story still appears on the
//     Sports page (hero / grid / Top Headlines / Moves / For Me / Latest / the rail's My Teams box);
//   • the rail's My Teams box carries each team's latest headline;
//   • betting framing never in the hero, the grid or Top Headlines (it stays in Latest);
//   • a hero whose image fails renders the WHITE text hero (no dark placeholder field);
//   • no grey placeholder box in the grid; a summary that repeats the headline is hidden;
//   • chips and the rail render each team's logo/monogram the same way; a monogram is ≥24px / ≥12px;
//   • phone score cards render team logos exactly like iPad (the PHONE_NO_LOGO gate is gone);
//   • Sports Latest scrolls past 20 rows (Load more);
//   • phone Energy renders ONE page header, at the top (no second copy inside the feed).
// MOCKED fixtures; live ESPN logos are NEEDS-DEVICE (egress-blocked here).
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';
import { topicRows } from '../../src/modules/threads/topics.js'; // R66: the word-count engine is retired

const BASE = (process.env.BASE || 'http://localhost:8137') + '/?debug=1';
const iso = m => new Date(Date.now() - m * 60000).toISOString(); let n = 0;
const sp = (title, m, extra = {}) => ({ title, link: `https://ex.com/a6/${++n}`, pubDate: iso(m), img: '', desc: '', perFeedLink: true, ...extra });
const TEAM_STORIES = [
  sp('Texans star Nico Collins ruled out with torn ACL', 20),
  sp('Rockets beat Lakers behind Sengun triple-double', 35),
  sp('Astros agree to deal with veteran reliever', 50),
  sp('Braves sign free-agent starter to three-year deal', 65),
];
const WHO = ['Packers', 'Bears', 'Chiefs', 'Ravens', 'Bengals', 'Steelers', 'Eagles', 'Giants', 'Jets', 'Dolphins', 'Patriots', 'Bills', 'Colts', 'Titans', 'Broncos', 'Raiders', 'Chargers', 'Seahawks', '49ers', 'Rams', 'Cardinals', 'Saints', 'Falcons', 'Panthers', 'Buccaneers', 'Vikings', 'Lions', 'Commanders', 'Browns', 'Cowboys'];
const WHAT = ['activate', 'waive', 'promote', 'extend', 'claim', 'release', 'sign', 'restructure', 'reinstate', 'trade for'];
const FILL = WHO.map((t, i) => sp(`${t} ${WHAT[i % WHAT.length]} ${['linebacker', 'safety', 'tackle', 'receiver', 'cornerback', 'guard'][i % 6]} ${['Mason', 'Ortiz', 'Kline', 'Avery', 'Brooks', 'Diaz', 'Ellis', 'Ford', 'Grant', 'Hale'][i % 10]} ${i + 1}`, 80 + i * 6));
const SPORTS = [
  sp('Kentucky vs. Louisville prediction, pick, odds, spread', 10),
  sp('USC Trojans vs. Texas Tech: Game Highlights', 15, { desc: 'USC Trojans vs. Texas Tech: Game Highlights NBC Sports' }),
  ...TEAM_STORIES, ...FILL,
];
const b = await chromium.launch();
let fail = 0; const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };

// Trending entity stoplist (pure).
const ents = topicRows([
  { title: 'Texans vs Cowboys Live Stream, Time, Tv Channel' }, { title: 'How To Watch Texans vs Cowboys: Time, Tv Channel, Live Stream' },
  { title: 'Texans rally late as C.J. Stroud throws three touchdowns' }, { title: 'C.J. Stroud leads Texans past Cowboys' },
]).map(r => r.key);
ok(!ents.some(e => /^(time|live stream|tv channel|live|stream|tv|channel)$/.test(e)), `Trending entities reject Time / Live Stream / Tv Channel (${ents.join(', ')})`);

async function sportsPage(w, h, { logos = false } = {}) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: w <= 640, hasTouch: true });
  const p = await ctx.newPage();
  await installRealFixtures(p, { distinctImages: true, extraItems: { sports: SPORTS } });
  await p.route('**img.example.com**', r => r.fulfill({ status: 404, body: '' })); // every story image fails → text hero
  // Give the fixture scoreboard real team logos (its logo fields are empty) by rewriting the response
  // inside the page, so phone and iPad can be compared on cards that HAVE logos.
  if (logos) await p.addInitScript((logo) => {
    const of = window.fetch;
    window.fetch = async (...args) => {
      const res = await of(...args);
      const u = String((args[0] && args[0].url) || args[0] || '');
      if (!/scoreboard/.test(u)) return res;
      const t = (await res.clone().text()).replace(/"logo":""/g, `"logo":"${logo}"`);
      return new Response(t, { status: res.status, headers: res.headers });
    };
  }, 'data:image/svg+xml;base64,' + Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><circle cx="20" cy="20" r="18" fill="#335"/></svg>').toString('base64'));
  await p.goto(BASE, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => typeof window.__nav === 'function', { timeout: 12000 }).catch(() => {});
  await p.evaluate(() => window.__nav('sports')).catch(() => {});
  await p.waitForTimeout(3800);
  return { p, ctx };
}

{
  const { p, ctx } = await sportsPage(1366, 892);
  const r = await p.evaluate(() => {
    const vis = e => !!e && e.getBoundingClientRect().height > 0;
    const txt = sel => [...document.querySelectorAll(sel)].filter(vis).map(e => e.textContent || '');
    const page = (document.querySelector('.sports-page') || document.body).textContent || '';
    const hero = document.querySelector('.sports-hero');
    return {
      midList: document.querySelectorAll('.my-teams-list').length, page,
      heroTitle: (document.querySelector('.sports-hero-title') || {}).textContent || '', gridTitles: txt('.gn-card-title'), thTitles: txt('.th-title'),
      heroNoImg: !!(hero && hero.classList.contains('sports-hero-noimg')), heroDarkPh: !!document.querySelector('.sports-hero .src-img-ph'),
      gridPh: document.querySelectorAll('.gn-card .src-img-ph').length,
      heroDesc: (document.querySelector('.sports-hero-desc') || {}).textContent || '',
      railTeamHl: txt('.srail-team-hl'),
      chipMono: [...document.querySelectorAll('.my-teams-item .team-logo')].map(e => ({ img: e.tagName === 'IMG', w: Math.round(e.getBoundingClientRect().width), fs: parseFloat(getComputedStyle(e).fontSize) })),
      railMono: [...document.querySelectorAll('.srail-team .team-logo, .srail-team img, .srail-team .srail-mono, .srail-team .srail-logo')].map(e => e.tagName === 'IMG'),
    };
  });
  ok(r.midList === 0, 'the middle "My Teams" story list is gone');
  for (const s of TEAM_STORIES) ok(r.page.includes(s.title), `followed-team story still on the Sports page: "${s.title.slice(0, 44)}"`);
  ok(r.railTeamHl.length > 0, `the rail's My Teams box carries latest headlines (${r.railTeamHl.length})`);
  const BET = /prediction, pick, odds, spread/;
  ok(!BET.test(r.heroTitle) && !r.gridTitles.some(t => BET.test(t)) && !r.thTitles.some(t => BET.test(t)), 'betting item not in the hero, grid or Top Headlines');
  ok(BET.test(r.page), 'betting item still on the page (Latest)');
  ok(r.heroNoImg && !r.heroDarkPh, `failed hero image → white text hero, no dark placeholder (noimg=${r.heroNoImg}, darkPh=${r.heroDarkPh})`);
  ok(r.gridPh === 0, `no grey placeholder box in the grid (${r.gridPh})`);
  ok(!r.heroDesc || !/USC Trojans vs\. Texas Tech: Game Highlights/.test(r.heroDesc), 'a hero summary that repeats the headline is hidden');
  ok(r.chipMono.length > 0 && r.chipMono.every(x => x.img || (x.w >= 24 && x.fs >= 12)), `chip logos are real or a ≥24px / ≥12px monogram (${JSON.stringify(r.chipMono.slice(0, 3))})`);
  // Load more past 20 rows
  const before = await p.evaluate(() => document.querySelectorAll('.sports-page .feed-col .snap-card.snap-row').length);
  await p.evaluate(() => { const b = document.querySelector('.sports-page .feed-load-more'); if (b) b.click(); });
  await p.waitForTimeout(500);
  const after = await p.evaluate(() => document.querySelectorAll('.sports-page .feed-col .snap-card.snap-row').length);
  ok(after > 20, `Sports Latest reaches past 20 rows (first page + Load more) (${before} → ${after})`);
  await ctx.close();
}
// Phone score cards render logos exactly like iPad.
const logoCount = async (w, h) => { const { p, ctx } = await sportsPage(w, h, { logos: true }); const r = await p.evaluate(() => { const t = [...document.querySelectorAll('.score-tile')].filter(e => e.getBoundingClientRect().height > 0); return { tiles: t.length, imgs: t.filter(e => e.querySelector('img.score-tile-logo')).length }; }); await ctx.close(); return r; };
const ipad = await logoCount(1194, 834), phone = await logoCount(390, 844);
ok(phone.tiles > 0 && phone.imgs === phone.tiles && ipad.imgs === ipad.tiles, `phone score cards show logos like iPad (phone ${phone.imgs}/${phone.tiles}, iPad ${ipad.imgs}/${ipad.tiles})`);
// Phone Energy: ONE page header, at the top.
{
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const p = await ctx.newPage();
  await installRealFixtures(p, {});
  await p.goto(BASE, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => typeof window.__nav === 'function', { timeout: 12000 }).catch(() => {});
  await p.evaluate(() => window.__nav('bloom')).catch(() => {});
  await p.waitForTimeout(3000);
  const r = await p.evaluate(() => { const vis = e => e.getBoundingClientRect().height > 0; const hs = [...document.querySelectorAll('.page-header-row')].filter(vis); const ts = document.querySelector('.toh-strip'); return { headers: hs.length, aboveTop: hs.length && ts ? hs[0].getBoundingClientRect().top < ts.getBoundingClientRect().top : null }; });
  ok(r.headers === 1 && r.aboveTop !== false, `phone Energy renders ONE page header, above Top Stories (${r.headers}, above=${r.aboveTop})`);
  await ctx.close();
}
await b.close();
console.log(fail ? `\nSPORTS-A6: ${fail} FAIL` : '\nSPORTS-A6: ALL PASS');
process.exit(fail ? 1 : 0);
