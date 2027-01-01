// AV.2 A3 — RAIL ASSEMBLY + MAIN-COLUMN SIMPLIFICATION in the real render path (Dec-12 fixtures,
// followed topics seeded so For Me has rows). On Home + Energy + Business + AI & Tech:
//   • main column = header → (sub-tabs) → Top Stories → Latest; NO Breaking / Developing / For Me /
//     Also Moving / Trending in the wide main column, and no boxed Source Directory anywhere;
//   • wide (1366): rail reads Top Headlines → For Me → Also Moving → Trending → Connections (present
//     modules in that order, Top Headlines first);
//   • narrow (820 iPad portrait, 390 phone — phone Home now uses the SAME FeedPage structure):
//     Top Stories → Top Headlines → Latest → For Me → Also Moving → Trending → Connections;
//   • one story, one place: 0 duplicate stories across main column + rail;
//   • For Me: ≤5 rows, each with a "because you follow X" line.
// Sandbox = MOCKED (fixtures); live composition NEEDS-DEVICE.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';
import { EXTRA } from './dec12fix.mjs';
// A followed-topic story that no higher surface claims (single outlet → not a Top Headline), so For Me
// has a row on Home.
const iso = m => new Date(Date.now() - m * 60000).toISOString();
const EXTRA3 = { ...EXTRA, general: [...EXTRA.general,
  { title: 'School board weighs four-day week to ease teacher shortage', feeds: [4], link: 'https://ex.com/a3/ts', pubDate: iso(95), img: '', desc: 'A3 fixture' },
  { title: 'Volunteers clear trails as wildfire season looms in the hills', feeds: [5], link: 'https://ex.com/a3/wf', pubDate: iso(130), img: '', desc: 'A3 fixture' }] };

const BASE = (process.env.BASE || 'http://localhost:8137') + '/?debug=1';
const TOPICS = ['nato', 'supreme court', 'wildfire', 'flood', 'teacher shortage', 'oil', 'ai', 'energy'];
const browser = await chromium.launch();
let fail = 0; const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };

async function visit(route, w, h) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: w <= 640, hasTouch: w <= 1366 });
  const p = await ctx.newPage();
  await p.addInitScript(t => { try { localStorage.setItem('v26_myTopics', JSON.stringify(t)); } catch {} }, TOPICS);
  await installRealFixtures(p, { distinctImages: true, extraItems: EXTRA3 });
  await p.goto(BASE, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => typeof window.__nav === 'function', { timeout: 12000 }).catch(() => {});
  if (route !== 'general') await p.evaluate(r => window.__nav(r), route).catch(() => {});
  await p.waitForTimeout(4500);
  const r = await p.evaluate(() => {
    const vis = e => !!e && e.getBoundingClientRect().height > 0;
    const main = document.querySelector('.feed-col');
    const rail = document.querySelector('.sidebar');
    const stack = main && main.querySelector('.rail-stack');
    const inMainProper = sel => main ? [...main.querySelectorAll(sel)].filter(e => vis(e) && !(stack && stack.contains(e))).length : 0;
    const pos = (root, sel) => { const e = root && [...root.querySelectorAll(sel)].find(vis); return e || null; };
    const before = (a, b) => !!(a && b && (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING));
    const seq = (els) => { const present = els.filter(x => x.el); for (let i = 1; i < present.length; i++) if (!before(present[i - 1].el, present[i].el)) return { ok: false, order: present.map(x => x.id) }; return { ok: true, order: present.map(x => x.id) }; };
    const doc = document;
    const wideRail = seq([
      { id: 'topHeadlines', el: pos(rail, '.th-mod') }, { id: 'forMe', el: pos(rail, '.foryou') },
      { id: 'alsoMoving', el: pos(rail, '.almv') }, { id: 'trending', el: pos(rail, '.tv2') }, { id: 'connections', el: pos(rail, '.conn-section') },
    ]);
    const railFirst = rail ? [...rail.children].filter(e => !e.matches('.gl-mod')).find(vis) : null;
    const narrow = seq([
      { id: 'topStories', el: pos(doc, '.toh-strip') }, { id: 'topHeadlines', el: pos(doc, '.th-mod') },
      { id: 'latest', el: pos(main, '.snap-feed') }, { id: 'forMe', el: pos(doc, '.foryou') }, { id: 'alsoMoving', el: pos(doc, '.almv') },
      { id: 'trending', el: pos(doc, '.tv2') }, { id: 'connections', el: pos(doc, '.conn-section') },
    ]);
    const norm = t => (t || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(' ').slice(0, 7).join(' ');
    const titles = [...doc.querySelectorAll('.th-title, .toh-lead-title, .toh-compact-title, .toh-text-title, .toh-title, .snap-title, .foryou-title, .almv-title, .conn-title')].filter(vis).map(e => norm(e.textContent)).filter(Boolean);
    const labels = [...doc.querySelectorAll('.tv2-row-term')].filter(vis).map(e => norm(e.textContent)); // R110: a Trending label is its topic's own headline: it may match a story row, never another label
    const seen = {}; titles.forEach(t => { seen[t] = (seen[t] || 0) + 1; });
    const dupes = [...Object.entries(seen).filter(([, c]) => c > 1).map(([t, c]) => `${t} ×${c}`), ...labels.filter((t, i) => labels.indexOf(t) !== i)];
    const fm = [...doc.querySelectorAll('.foryou-row')].filter(vis);
    return {
      mainWideBad: inMainProper('.th-mod, .foryou, .almv, .tv2, .brk-strip, .dev-rail'),
      legacy: doc.querySelectorAll('.brk-strip, .dev-rail, .sd-row, .mh-topstories').length,
      wideRail, railFirstIsTH: !!(railFirst && (railFirst.matches('.th-mod') || railFirst.querySelector('.th-mod'))),
      narrow, dupes, forMeRows: fm.length, forMeBecause: fm.every(e => /because you follow /.test(e.textContent)),
      forMeInRail: !!(rail && pos(rail, '.foryou')), layout: (window.__dbg || {}).layout || null,
    };
  });
  await ctx.close();
  return r;
}

for (const route of ['general', 'bloom', 'business', 'tech']) {
  const wv = await visit(route, 1366, 892);
  console.log(`${route} 1366 rail:`, wv.wideRail.order.join(' → '), '| layout', JSON.stringify(wv.layout));
  ok(wv.legacy === 0, `${route} 1366: no Breaking / Developing / Source Directory / sectioned phone Home`);
  ok(wv.mainWideBad === 0, `${route} 1366: main column has no Top Headlines / For Me / Also Moving / Trending (${wv.mainWideBad})`);
  ok(wv.wideRail.ok && (wv.railFirstIsTH || !wv.wideRail.order.includes('topHeadlines')), `${route} 1366: rail order ${wv.wideRail.order.join(' → ')} (Top Headlines first after Today, R165, when present)`);
  ok(wv.dupes.length === 0, `${route} 1366: 0 duplicate stories across main + rail ${wv.dupes.length ? JSON.stringify(wv.dupes) : ''}`);
  ok(wv.forMeRows <= 5 && wv.forMeBecause, `${route} 1366: For Me ≤5 rows with "because you follow" (${wv.forMeRows})`);
  if (route === 'general') ok(wv.forMeRows > 0 && wv.forMeInRail, `general 1366: For Me renders in the rail (${wv.forMeRows} rows)`);
  for (const [w, h] of [[820, 1180], [390, 844]]) {
    const nv = await visit(route, w, h);
    console.log(`${route} ${w} order:`, nv.narrow.order.join(' → '));
    ok(nv.legacy === 0, `${route} ${w}: no Breaking / Developing / Source Directory / sectioned phone Home`);
    ok(nv.narrow.ok && nv.narrow.order[0] === 'topStories' && (nv.narrow.order.includes('latest') || !(nv.layout && nv.layout.latest)), `${route} ${w}: stacked order ${nv.narrow.order.join(' → ')}`);
    ok(nv.dupes.length === 0, `${route} ${w}: 0 duplicate stories ${nv.dupes.length ? JSON.stringify(nv.dupes) : ''}`);
  }
}
// Sports — rail order + one story, one place across main + rail.
async function sports(w, h) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: w <= 640, hasTouch: w <= 1366 });
  const p = await ctx.newPage();
  await p.addInitScript(t => { try { localStorage.setItem('v26_myTopics', JSON.stringify(t)); } catch {} }, ['collins', 'trade', 'injured reserve']);
  await installRealFixtures(p, { distinctImages: true, extraItems: EXTRA3 });
  await p.goto(BASE, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => typeof window.__nav === 'function', { timeout: 12000 }).catch(() => {});
  await p.evaluate(() => window.__nav('sports')).catch(() => {});
  await p.waitForTimeout(4500);
  const r = await p.evaluate(() => {
    const vis = e => !!e && e.getBoundingClientRect().height > 0;
    const rail = document.querySelector('.srail');
    const mods = rail ? [...rail.children].filter(vis).map(e => e.matches('.th-mod') ? 'topHeadlines' : e.matches('[data-rail-mod=moves]') ? 'moves' : e.matches('.foryou') ? 'forMe' : e.matches('.almv') ? 'alsoMoving' : (e.querySelector('.trend-ent') || /^\s*trending/i.test(e.textContent)) ? 'trending' : /^connections/i.test(e.textContent.trim()) ? 'connections' : /^my teams/i.test(e.textContent.trim()) ? 'myTeams' : 'other') : [];
    const norm = t => (t || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(' ').slice(0, 7).join(' ');
    const titles = [...document.querySelectorAll('.th-title, .foryou-title, .almv-title, .srail-move-title, .srail-conn-title, .fc-title, .gn-card-title, .sports-hero-title')].filter(vis).map(e => norm(e.textContent)).filter(Boolean);
    const seen = {}; titles.forEach(t => { seen[t] = (seen[t] || 0) + 1; });
    return { mods, dupes: Object.entries(seen).filter(([, c]) => c > 1).map(([t, c]) => `${t} ×${c}`), layout: (window.__dbg || {}).layout || null,
      jag: titles.filter(t => /parker washington/.test(t)).length, sewell: titles.filter(t => /penei sewell/.test(t)).length };
  });
  await ctx.close();
  return r;
}
const SPEC = ['topHeadlines', 'moves', 'forMe', 'alsoMoving', 'trending', 'connections', 'myTeams'];
for (const [w, h] of [[1366, 892], [820, 1180], [390, 844]]) {
  const r = await sports(w, h);
  const known = r.mods.filter(m => m !== 'other');
  const inOrder = known.every((m, i) => i === 0 || SPEC.indexOf(known[i - 1]) < SPEC.indexOf(m));
  console.log(`sports ${w} rail:`, r.mods.join(' → '), '| layout', JSON.stringify(r.layout));
  ok(inOrder && (w < 1101 || known[0] === 'topHeadlines'), `sports ${w}: rail order ${known.join(' → ')}`);
  ok(r.dupes.length === 0, `sports ${w}: 0 duplicate stories across main + rail ${r.dupes.length ? JSON.stringify(r.dupes) : ''}`);
  ok(r.jag <= 1 && r.sewell <= 1, `sports ${w}: Jaguars/Parker Washington (${r.jag}) and Sewell (${r.sewell}) appear at most once`);
}
await browser.close();
console.log(fail ? `\nRAIL-ASSEMBLY-A3: ${fail} FAIL` : '\nRAIL-ASSEMBLY-A3: ALL PASS');
process.exit(fail ? 1 : 0);
