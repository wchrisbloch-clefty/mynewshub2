// R48 — Voices page in the browser (Playwright, MOCKED: invented voices, posts and people). Live YouTube
// and X rendering is NEEDS-DEVICE.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { installRealFixtures } from './realfix.mjs';
import { EXTRA } from './dec12fix.mjs';
const BASE = (process.env.BASE || 'http://localhost:8137') + '/?debug=1';
let fail = 0; const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };
const ago = h => new Date(Date.now() - h * 3600e3).toISOString();
const V = (name, category, handles, status = 'confirmed', type = 'person') => ({ id: `${type}:${name.toLowerCase().replace(/\W+/g, '-')}`, type, name, category, handles, status });
const VOICES = [V('Ada Example', 'bloom', { youtube: '@ada-test' }), V('Ben Sample', 'bloom', { youtube: '@ben-test' }), V('Cy Placeholder', 'business', { x: '@cy_test' }), V('Lin Mock', 'tech', { linkedin: 'lin-test', instagram: 'lin.test' }), V('Gone Channel', 'tech', { youtube: '@gone-test' }), V('Slow Voice', 'bloom', { youtube: '@slow-test' }), V('Weekly Voice', 'bloom', { youtube: '@week-test' }), V('Una Unconfirmed', 'general', {}, 'unconfirmed')];
const P = (id, title, h) => ({ id, title, link: `https://www.youtube.com/watch?v=${id}`, published: ago(h), desc: '' });
const YT = { voices: { 'ada-test': { ok: true, channelId: 'x', posts: [P('a1', 'What Zephyrline means for ERCOT this winter', 1), P('a2', 'A long talk about the wires and the poles and the people who climb them in a storm', 30)] }, 'ben-test': { ok: true, channelId: 'y', posts: [P('b1', 'A quiet change at Zephyrline this week', 3)] }, 'slow-test': { ok: true, channelId: 'z', posts: [P('s1', 'My last upload for a while', 24 * 45)] }, 'week-test': { ok: true, channelId: 'w', posts: [P('w1', 'The weekly episode about nothing in particular', 24 * 5)] }, 'gone-test': { ok: false, posts: [], reason: 'channel page 404', code: 'not-found' } } };
const story = (i, source) => ({ title: ['Power prices to climb, economist warns', 'Grid costs land on households', 'Utilities brace for a hot summer', 'Who pays for the new wires?'][i], link: `https://ex.com/r48/${i}`, pubDate: ago(1 + i), img: '', desc: ['Dana Rivera, an energy economist at Example Institute, said demand is outrunning supply.', 'According to Dana Rivera, the bill arrives in spring.', 'Dana Rivera said it is a math problem.', 'Dana Rivera told reporters the answer is ratepayers.'][i], feeds: [i] });
const extra = { ...EXTRA, general: [...(EXTRA.general || []), ...[0, 1, 2, 3].map(i => story(i))] };
const b = await chromium.launch();
async function open(w, h, { dark = false, voices = VOICES, yt = YT, quiet = false } = {}) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: w < 700, hasTouch: w < 1400, colorScheme: dark ? 'dark' : 'light' });
  const p = await ctx.newPage(); p.setDefaultTimeout(20000); p.errs = []; p.reqs = []; p.on('pageerror', e => p.errs.push(String(e))); p.on('request', r => p.reqs.push(r.url()));
  await installRealFixtures(p, { distinctImages: true, extraItems: extra, emptyCats: quiet ? ['general', 'sports', 'business', 'finance', 'tech', 'popculture', 'bloom', 'health'] : [] });
  await p.route(/kind=voice-youtube/, r => (yt ? r.fulfill({ json: yt }) : r.fulfill({ status: 503, body: 'x' })));
  await p.route(/kind=voice-resolve/, r => r.fulfill({ json: { enabled: false, note: 'No search key in this test.', platforms: {} } }));
  await p.route(/platform\.twitter\.com/, r => r.fulfill({ contentType: 'text/javascript', body: 'window.twttr={ready:f=>f(window.twttr),widgets:{load:async el=>{const a=el.querySelector("a.twitter-timeline");const i=document.createElement("iframe");i.title="timeline";i.dataset.for=a.href;a.replaceWith(i);}}};' }));
  await p.addInitScript(([v, d]) => { if (!localStorage.getItem('v26_voices')) localStorage.setItem('v26_voices', JSON.stringify(v)); if (d) localStorage.setItem('dark', 'true'); if (!localStorage.getItem('v26_lastVisit')) localStorage.setItem('v26_lastVisit', String(Date.now() - 2 * 3600e3));
    window.__cls = 0; window.__sh = []; new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) { window.__cls += e.value; window.__sh.push([Math.round(e.startTime), +e.value.toFixed(4), ...e.sources.slice(0, 3).map(s => `${s.node && (s.node.className || s.node.nodeName)} ${Math.round(s.previousRect.y)}→${Math.round(s.currentRect.y)} h${Math.round(s.previousRect.height)}→${Math.round(s.currentRect.height)}`)]); } }).observe({ type: 'layout-shift', buffered: true }); }, [voices, dark]);
  await p.goto(BASE, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => typeof window.__nav === 'function', { timeout: 15000 });
  return p;
}
// the ?debug panel floats over the page, so controls are clicked directly
const tap = (p, text, scope = '.voices-page') => p.evaluate(([t, sc]) => { const e = [...document.querySelectorAll(sc + ' button')].find(x => t.startsWith('=') ? x.textContent.trim() === t.slice(1) : x.textContent.includes(t)); if (!e) throw new Error('no button: ' + t); e.click(); }, [text, scope]);
const rep = p => p.evaluate(() => window.__dbg.voicesReport);

{ // ── phone
  const p = await open(390, 844);
  await p.waitForFunction(() => (window.__dbg.voicesReport || {}).status === 'ready', { timeout: 25000 });
  ok(p.reqs.filter(u => /kind=voice-youtube/.test(u)).length === 1, 'Home: ONE YouTube request for all voices, after the feeds');
  ok(!/VoicesPage|voices-page/.test(await (await p.request.get(BASE)).text()) && p.reqs.findIndex(u => /kind=voice-youtube/.test(u)) > p.reqs.findIndex(u => /api\/feed/.test(u)), 'the Voices page is not in the initial bundle, and its data comes after the news feeds');
  await p.waitForFunction(() => ((window.__dbg.trendingRendered || {}).rows || []).some(r => r.via === 'voices'), { timeout: 8000 }).catch(() => {});
  // R100: Home always keeps one of its 8 rows for Voices — on this busy pool the topic two voices earned ranks below 8
  // news topics, so it takes row 5 instead of being logged as over-cap.
  const read = q => q.evaluate(() => ({ t: window.__dbg.trendingRendered.rows.filter(r => r.via), chip: [...document.querySelectorAll('.tv2-voices')].map(e => e.closest('.tv2-row').textContent.replace(/\s+/g, ' ')), n: window.__dbg.trendingRendered.rows.length, over: (window.__dbg.trendingRejected || []).filter(r => /over-cap/.test(r.reason) && /zephyrline/i.test(r.term)).length }));
  const home = await read(p); ok(home.n === 8 && home.t.length === 1 && /zephyrline/i.test(home.t[0].term) && !home.over, `Home Trending, busy: ${home.n} rows (cap 8), one of them the voices topic`);
  { const q = await open(390, 844, { quiet: true }); await q.waitForFunction(() => ((window.__dbg.trendingRendered || {}).rows || []).some(r => r.via === 'voices'), { timeout: 20000 }).catch(() => {}); const h = await read(q);
    ok(h.t.some(r => /zephyrline/i.test(r.term) && r.voices.length === 2) && h.chip.length === h.t.length && h.n <= 8, `Home Trending, quiet: "${h.chip.join(' | ')}" · ${h.n} rows (cap 8)`); await q.context().close(); }
  await p.click('.chip-more'); await p.click('.more-sheet-item:has-text("Voices")'); await p.waitForSelector('.voices-page [data-post]');
  await p.waitForTimeout(900);
  const v = await p.evaluate(() => { const q = s => [...document.querySelectorAll('.voices-page ' + s)]; const lines = e => Math.round(e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight));
    return { heads: q('h2').map(e => e.textContent), img: q('img').length, iframe: q('iframe').length, small: q('button,a').filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.height < 44 || (e.matches('.vp-filter,.vp-btn') && r.width < 44)); }).map(e => e.textContent.slice(0, 40)), wide: document.documentElement.scrollWidth > innerWidth, max: Math.max(...q('[data-post] .vp-text').map(lines)), txt: document.querySelector('.voices-page').innerText, dots: q('.vp-dot').length }; });
  console.log('    sections:', v.heads.join(' · '));
  ok(['Top now', 'Latest', 'Also moving'].every(h => v.heads.includes(h)), 'same anatomy as a category page: Top now / Latest / Also moving');
  ok(v.img === 0 && v.iframe === 0 && !v.wide && v.small.length === 0, `no pictures, no embeds, no overflow, 0 targets under 44 px ${v.small}`);
  ok(v.max <= 3, `post text ≤3 lines (${v.max})`); ok(v.dots >= 1, 'a post newer than the last visit has the New dot');
  ok(/X not read this load|X, LinkedIn, Instagram not read this load/.test(v.txt) && /Zephyrline/.test(v.txt), '"Not on your radar" lists the topic and says which platforms were not read');
  ok(/Dana Rivera/.test(v.txt) && /Quoted in 4 stories by \d outlets this week/.test(v.txt), 'Voices worth following: the person, with evidence');
  const qv = await p.evaluate(() => { const d = document.querySelector('[data-vp="quiet"]'); return d && { open: d.open, head: d.querySelector('summary').textContent, h: d.querySelector('summary').getBoundingClientRect().height, txt: d.textContent, posts: [...document.querySelectorAll('.voices-page [data-post]')].map(e => e.textContent).join(' '), rep: window.__dbg.voicesReport.quiet, split: window.__dbg.voicesReport.needsHandleSplit }; });
  ok(qv && !qv.open && qv.head === 'Quiet voices (1)' && qv.h >= 44 && /Slow Voice\s*last post 45d ago/.test(qv.txt) && !/Gone Channel/.test(qv.txt), `R85 Quiet: a closed list, only the voice whose last post date is known ("${qv && qv.head}", ${qv && qv.txt.slice(0, 160)})`);
  ok(!/My last upload/.test(qv.posts) && /weekly episode/.test(qv.posts), 'R85: a 45-day post is not on the page, a 5-day one is');
  ok(JSON.stringify(qv.rep) === '[{"voice":"Slow Voice","ageD":45}]' && qv.split.people.includes('Una Unconfirmed') && Array.isArray(qv.split.organizations), `R85 report: quiet ${JSON.stringify(qv.rep)}, split ${qv.split.people.length} people / ${qv.split.organizations.length} organizations`);
  ok(v.heads.some(h => /^Needs a handle: People \(\d+\)/.test(h)) && !/Una Unconfirmed\s*Person\s*YT/.test(v.txt), 'unconfirmed voices sit under "Needs a handle", never as posts');
  if (await p.evaluate(() => window.__cls) >= 0.01) console.log('    shifts:', JSON.stringify(await p.evaluate(() => window.__sh)));
  ok(await p.evaluate(() => window.__cls) < 0.01, `CLS ${(await p.evaluate(() => window.__cls)).toFixed(4)}`);
  // Watcher Guru: listed, Alt view, no handle guessed
  await tap(p, 'Show all');
  const wg = await p.evaluate(() => { const r = [...document.querySelectorAll('[data-vp="needs"] .vp-voice')].find(e => /Watcher Guru/.test(e.textContent)); return r && r.innerText.replace(/\s+/g, ' '); });
  ok(wg && /Alt view/.test(wg) && !/@/.test(wg), `Watcher Guru: "${wg}"`);
  // X loads nothing until tapped
  ok(!p.reqs.some(u => /twitter\.com|x\.com\//.test(u) && !/ex\.com/.test(u)), 'nothing was requested from X before the tap');
  await tap(p, 'Recent posts'); await p.waitForSelector('.vp-embed iframe');
  ok(p.reqs.some(u => /platform\.twitter\.com\/widgets\.js/.test(u)) && await p.evaluate(() => /twitter\.com\/cy_test/.test(document.querySelector('.vp-embed iframe').dataset.for)), 'the tap loads X’s official widget for that voice');
  const link = await p.evaluate(() => [...document.querySelectorAll('.voices-page a.vp-btn')].map(a => [a.textContent, a.href]));
  ok(link.some(([t, h]) => t === 'Open on LinkedIn' && h.includes('linkedin.com/in/lin-test')) && link.some(([t]) => t === 'Open on Instagram') && !p.reqs.some(u => /linkedin\.com|instagram\.com/.test(u)), 'LinkedIn and Instagram: link only, nothing fetched');
  // filters
  await tap(p, '=Sports'); ok(await p.evaluate(() => document.querySelectorAll('[data-post]').length) === 0, 'category chip filters posts');
  await tap(p, '=All'); await tap(p, '=X');
  ok(await p.evaluate(() => document.querySelectorAll('[data-post]').length === 0 && /On X \(1\)/i.test(document.querySelector('.voices-page').innerText) && !/On LinkedIn/i.test(document.querySelector('.voices-page').innerText)), 'platform chip filters');
  await tap(p, '=X');
  // recommendation actions
  await tap(p, 'Add as voice', '[data-vp="suggest"]'); await p.waitForSelector('.vr-panel'); await p.click('.vr-x');
  const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('v26_voices')).find(x => x.name === 'Dana Rivera'));
  ok(saved && saved.status !== 'confirmed' && !Object.keys(saved.handles || {}).length && /saved by name only/.test(await p.innerText('.voices-page')), '"Add as voice" with no handle found → saved by NAME only, and says so');
  const r = await rep(p); console.log('    report:', JSON.stringify({ ...r, radar: { ...r.radar, gaps: r.radar.gaps.length } }));
  ok(r.xApiReads === 0 && r.failed.some(f => f.voice === 'Gone Channel' && f.reason === 'not-found' && /404/.test(f.detail)) && r.fetched === 4 && r.postsRendered > 0 && r.radar.blind.includes('x') && r.radar.excludedOfficeHolders >= 0 && r.qualifiedToTrending.length > 0, 'voicesReport is filled; the failed voice is named, the others still loaded');
  ok(p.errs.length === 0, `no page errors ${p.errs[0] || ''}`);
  await p.context().close();
}
{ // ── "Not interested" is remembered · Keep · Drop
  const p = await open(820, 1180, { dark: true }); await p.evaluate(() => { window.__cls = 0; window.__sh = []; window.__nav('voices'); }); await p.waitForSelector('[data-vp="suggest"] .vp-sug'); await p.waitForTimeout(800);
  const sh = await p.evaluate(() => [window.__cls, window.__sh]); ok(sh[0] < 0.01, `opened before its data: CLS ${sh[0].toFixed(4)} ${sh[0] < 0.01 ? '' : JSON.stringify(sh[1])}`);
  await tap(p, 'Not interested', '[data-vp="suggest"]'); await p.waitForTimeout(300); ok(!/Dana Rivera/.test(await p.innerText('.voices-page')), '"Not interested" removes the suggestion');
  await tap(p, '=Drop'); await p.waitForTimeout(300); ok(!/Slow Voice/.test(await p.textContent('.voices-page')) && await p.evaluate(() => !JSON.parse(localStorage.getItem('v26_voices')).some(v => v.name === 'Slow Voice')), 'Drop unfollows a quiet voice');
  await p.goto(BASE, { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => typeof window.__nav === 'function'); await p.evaluate(() => window.__nav('voices')); await p.waitForSelector('.voices-page [data-post]'); await p.waitForTimeout(3500);
  ok(!/Dana Rivera/.test(await p.innerText('.voices-page')), 'and it stays gone after a reload');
  await tap(p, 'Sources you may be missing'); await p.waitForSelector('.radar'); ok(/Rival check/i.test(await p.innerText('.radar')), 'outlets: links to the existing Rival check');
  ok(!p.errs.length, `no page errors ${p.errs[0] || ''}`); await p.context().close();
}
{ // ── YouTube down: honest, not empty-looks-clear
  const p = await open(1280, 900, { yt: null }); await p.evaluate(() => window.__nav('voices')); await p.waitForFunction(() => (window.__dbg.voicesReport || {}).status === 'error', { timeout: 20000 }); await p.waitForTimeout(4000);
  ok(p.reqs.filter(u => /kind=voice-youtube/.test(u)).length === 1, 'a failed load is not retried in a loop');
  const t = await p.innerText('.voices-page'); const r = await rep(p);
  ok(/YouTube could not be read/.test(t) && /YouTube not read this load|YouTube/.test(t) && !/is covered/.test(t) && r.radar.blind.includes('youtube') && r.failed.length === 5, 'YouTube down → says so, listed as blind, every voice named');
  ok(!p.errs.length, 'no page errors'); await p.context().close();
}
await b.close();
// ── no X API code anywhere (X_API_POLLING_APPROVED: no), and no IG/LinkedIn fetch route
const files = []; const walk = d => { for (const f of readdirSync(d)) { const q = `${d}/${f}`; if (statSync(q).isDirectory()) walk(q); else if (/\.(js|jsx|mjs)$/.test(f)) files.push(q); } }; ['api', 'lib', 'src'].forEach(walk);
const src = files.map(f => [f, readFileSync(f, 'utf8')]);
ok(!src.some(([, s]) => /api\.(twitter|x)\.com|X_BEARER|TWITTER_BEARER/.test(s)), 'grep: no X API call in api/, lib/ or src/');
ok(!src.some(([, s]) => /\/instagram\/user\/|\/linkedin\/company\/\$/.test(s)), 'grep: no Instagram/LinkedIn scraping route left');
console.log(`\nVOICES-PAGE-R48 — ${fail} failure(s)`); process.exit(fail ? 1 : 0);
