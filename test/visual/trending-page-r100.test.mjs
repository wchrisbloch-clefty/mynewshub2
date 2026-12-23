// R100 — the Trending page shows Home's topics (it was empty), split by what CB follows, and Home always keeps one row
// for Voices. Real browser, phone and desktop, on the live-shaped pool; voices and posts are invented (MOCKED).
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';
import { installLivePool } from './livepool.mjs';
import { keepVoice, pageLanes } from '../../src/modules/trending-v2/index.js';
import { topPost } from '../../src/modules/voices-page/model.js';
let fail = 0; const ok = (c, m) => { if (!c) fail++; console.log((c ? 'PASS ' : 'FAIL ') + m); };
const BASE = process.env.BASE || 'http://localhost:8137', ago = h => new Date(Date.now() - h * 3600e3).toISOString();
// ── the rules, without a browser
{ const T = n => Array.from({ length: n }, (_, i) => ({ term: `topic ${i}`, why: '' })), post = { term: 'a post', via: 'voices', post: true };
  let r = keepVoice(T(12), post); ok(r.length === 8 && r.findIndex(x => x.via) === 4, '12 topics + a post: 8 rows, the post is row 5 (the last a phone shows)');
  r = keepVoice([...T(6), { term: 'earned', via: 'voices' }, ...T(3)], post); ok(r.length === 8 && r[4].term === 'earned' && !r.includes(post), 'a topic a voice earned is used first and moves up to row 5');
  r = keepVoice([{ term: 'earned', via: 'voices' }, ...T(9)], post); ok(r[0].term === 'earned' && r.length === 8, 'an earned topic that already ranks high keeps its place');
  ok(keepVoice(T(3), null).length === 3 && keepVoice([], post).length === 1 && keepVoice(T(2), post)[2] === post, 'no post: nothing invented; short lists work');
  const L = pageLanes({ home: T(8), topics: [...T(8), { term: 'Chiefs trade', cat: 'sports', lead: 'x', why: '' }], post, laneOf: t => (t.term === 'topic 2' ? 'in' : 'beyond') });
  ok(L.in.length === 2 && L.beyond.length === 7 && L.beyond.every(t => !L.in.includes(t)), `lanes split: ${L.in.map(t => t.term)} | ${L.beyond.length}`);
  const P = (h, o) => ({ id: 'p' + h, voice: 'Ada', voiceId: 'a' + h, title: `post ${h}`, link: 'x', pubDate: ago(h), cat: 'general', ...o });
  ok(topPost([P(30)]) === null && topPost([P(3)]).term === 'post 3' && topPost([P(3, { alt: true })]).alt === true && topPost([P(3)]).outlets === 0, 'a 30 h post never stands in; a 3 h one does; Alt view stays; it counts as no outlet');
}
const b = await chromium.launch();
const VOICE = n => [{ id: 'person:v', type: 'person', name: n, category: 'general', handles: { youtube: '@v-test' }, status: 'confirmed' }];
async function open(w, { h = 3, voice = 'Ada Example', follow = ['nvidia', 'ercot'] } = {}) {
  const ctx = await b.newContext({ viewport: { width: w, height: 852 }, isMobile: w < 768, hasTouch: w < 768 }); const p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(String(e)));
  await installRealFixtures(ctx, {}); await installLivePool(ctx);
  await p.route(/wikimedia|firebaseio/, r => r.fulfill({ json: {} })); // no outside signals at all
  await p.route(/kind=voice-youtube/, r => r.fulfill({ json: { voices: { 'v-test': { ok: true, channelId: 'x', posts: [{ id: 'q1', title: 'Seven quiet habits of a careful gardener', link: 'https://www.youtube.com/watch?v=q1', published: ago(h), desc: '' }] } } } }));
  await p.addInitScript(([v, f]) => { localStorage.setItem('v26_voices', JSON.stringify(v)); localStorage.setItem('v26_myTopics', JSON.stringify(f)); }, [VOICE(voice), follow]);
  await p.goto(BASE + '/?debug=1', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => document.querySelectorAll('.tv2-strip-rows > .tv2-row').length >= 8 && (window.__dbg.voicesReport || {}).status === 'ready', null, { timeout: 45000 }).catch(() => {}); await p.waitForTimeout(1500); return p;
}
const strip = p => p.evaluate(() => ({ n: document.querySelectorAll('.tv2-strip-rows > .tv2-row').length, voice: [...document.querySelectorAll('.tv2-strip-rows > .tv2-row')].map((e, i) => ({ i, chip: (e.querySelector('.tv2-voices') || {}).textContent, text: e.textContent, seen: e.offsetParent !== null })).filter(x => x.chip) }));
for (const w of [393, 1366]) {
  const p = await open(w); const s = await strip(p);
  ok(s.n === 8, `[${w}] Home: ${s.n} rows, never more than 8`);
  ok(s.voice.length === 1 && s.voice[0].i < 5 && s.voice[0].seen && /Ada Example/.test(s.voice[0].text), `[${w}] Home: one Voices row, row ${s.voice[0] && s.voice[0].i + 1}: ${s.voice[0] && s.voice[0].text.slice(0, 90)}`);
  await p.evaluate(() => { window.__cls = 0; new PerformanceObserver(l => l.getEntries().forEach(e => { if (!e.hadRecentInput) window.__cls += e.value; })).observe({ type: 'layout-shift' }); window.__nav('trending'); }); await p.waitForSelector('.tv2-page .tv2-row:not(.tv2-sk-row)', { timeout: 20000 }).catch(() => {}); await p.waitForTimeout(2500);
  const r = await p.evaluate(() => ({ lanes: [...document.querySelectorAll('.tv2-page .tv2-lane')].map(l => ({ name: (l.querySelector('.tv2-lane-label') || {}).textContent, rows: [...l.querySelectorAll('.tv2-row-term')].map(e => e.textContent), chip: l.querySelectorAll('.tv2-voices').length })), empty: document.querySelectorAll('.tv2-page .tv2-empty').length, small: [...document.querySelectorAll('.tv2-page .tv2-row button')].filter(e => e.getBoundingClientRect().height < 44).length, img: document.querySelectorAll('.tv2-page img').length, cls: Math.round(window.__cls * 1e4) / 1e4, over: document.documentElement.scrollWidth - innerWidth }));
  const all = r.lanes.flatMap(l => l.rows); console.log('   ', JSON.stringify(r.lanes));
  ok(all.length >= 8 && !r.empty, `[${w}] Trending page, no outside signals: ${all.length} rows, no empty line`);
  ok(r.lanes.length === 2 && r.lanes[0].name === 'In your world' && r.lanes.every(l => l.rows.length && l.rows.length <= 8), `[${w}] two lanes, up to 8 each`);
  ok(new Set(all).size === all.length, `[${w}] no topic twice`);
  ok(r.lanes[0].chip === 1 && r.lanes[1].chip === 0 && /nvidia|ercot/i.test(r.lanes[0].rows.join()), `[${w}] In your world holds the followed topics and the Voices row`);
  ok((w > 767 || !r.small) && !r.img && r.over <= 0 && r.cls === 0, `[${w}] 44 px targets, no pictures, no overflow, CLS ${r.cls}`);
  await p.evaluate(() => [...document.querySelectorAll('.tv2-page .tv2-row-main')].find(e => !e.querySelector('.tv2-voices')).click()); await p.waitForTimeout(1200);
  ok(await p.evaluate(() => !document.querySelector('.tv2-page')), `[${w}] a tap on a topic opens its stories`); ok(!p.errs.length, `[${w}] no page errors ${p.errs[0] || ''}`); await p.context().close();
}
{ const p = await open(393, { h: 30 }), s = await strip(p); ok(s.n === 8 && !s.voice.length, `a 30-hour-old post: no Voices row (${s.n} rows)`); await p.context().close(); }
{ const p = await open(393, { voice: 'Watcher Guru' }), s = await strip(p); ok(s.voice.length === 1 && /Alt view/.test(s.voice[0].chip), `an Alt-view voice says so: "${s.voice[0] && s.voice[0].chip}"`); await p.context().close(); }
{ const ctx = await b.newContext({ viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true }), p = await ctx.newPage(); await installRealFixtures(p, { emptyCats: ['general', 'sports', 'business', 'finance', 'tech', 'popculture', 'bloom', 'health', 'comedy'] }); await p.route(/wikimedia|firebaseio/, r => r.fulfill({ json: {} }));
  await p.goto(BASE + '/?debug=1', { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__nav); await p.evaluate(() => window.__nav('trending')); await p.waitForSelector('.tv2-page .tv2-setint', { timeout: 20000 }).catch(() => {});
  const r = await p.evaluate(() => ({ e: [...document.querySelectorAll('.tv2-page .tv2-empty')].map(x => x.textContent), btn: (document.querySelector('.tv2-page .tv2-setint') || {}).textContent, h: (document.querySelector('.tv2-page .tv2-setint') || document.body).getBoundingClientRect().height })); ok(r.e.length === 1 && r.btn === 'Choose topics' && r.h >= 44, `nothing at all: one line "${r.e}" and the button (${r.h}px)`);
  await p.evaluate(() => (document.querySelector('.tv2-page .tv2-setint') || document.body).click()); await p.waitForTimeout(1500); ok(await p.evaluate(() => /Interests/.test(document.body.innerText)), 'the button opens Interests'); await ctx.close(); }
await b.close(); console.log(fail ? `\nFAIL (${fail})` : '\nTRENDING PAGE R100: ALL PASS'); process.exit(fail ? 1 : 0);
