// R115 — the Briefing waits for the news: feeds arrive over ten seconds, one AI call, the same five the full set gives.
// Fails on 9733346 (it writes from the first category that lands). MOCKED (feeds, AI). Invented names.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { installRealFixtures } from './realfix.mjs';
import { FEEDS } from './livepool.mjs';
import { gather, relist, fiveMoved, withLate } from '../../src/modules/briefing/wait.js';
const BASE = (process.env.BASE || 'http://localhost:8137') + '/?debug=1', NODE_ONLY = process.env.NODE_ONLY === '1';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
// — the rules, without a browser
const cts = { general: { in: 9, of: 9 }, tech: { in: 3, of: 5 } }, cats = ['general', 'tech'];
ok(!gather({ cats, counts: cts, waitedMs: 5000 }).ready && gather({ cats, counts: cts, waitedMs: 12000 }).ready && !gather({ cats, counts: cts, waitedMs: 12000 }).all, 'a late category holds it, 12 s at most, and that run is partial');
ok(gather({ cats, counts: { ...cts, tech: { in: 5, of: 5 } } }).all && !gather({ cats, counts: { ...cts, tech: { in: 5, of: 5 } }, loading: { tech: true } }).ready, 'every feed answered AND its stories on the page');
const N7 = ['Copper mine floods in Tolland', 'Harbor ferries halt over strike', 'Wheat harvest falls to decade low', 'Museum returns looted statues', 'Rail tunnel opens under Pellham bay', 'Glacier lake bursts above village'], I = (n, x = '') => ({ title: N7[n], link: `l${n}${x}`, source: 'Reuters', rank: n });
const S = { type: 'morning', partial: true, body: 'A. B. C.', lines: [{ link: 'l0', text: 'A.' }, { link: 'l1', text: 'B.' }, { link: 'l2', text: 'C.' }], items: [I(0), I(1), I(2)] };
const R = relist(S, { items: [I(1, 'b'), I(3), I(0)], groups: [], watch: [], notes: [] }, 'morning'); ok(R.body === 'B. Museum returns looted statues. A.' && !R.partial && R.lines.map(l => l.link).join() === 'l1b,l3,l0', 'a re-chosen list keeps each story\'s own sentence, and a new story gets its headline (R134: no outlet in brackets)');
ok(fiveMoved(S.items, [I(1, 'b'), I(3), I(0)]) === 1 && fiveMoved(S.items, [I(3), I(4), I(0)]) === 2, 'moved = stories of the five that were not there before');
ok(withLate({ a: [I(0)] }, { a: [I(0), I(5)], b: [] }).a.length === 2, 'stories waiting behind "N new" count, once');
if (NODE_ONLY) { console.log(`\nBRIEFING-WAITS-R115 — ${fail} failure(s)`); process.exit(fail ? 1 : 0); }

// — the page
const now = Date.now(), early = new Date(); early.setHours(0, 0, 0, 0); const mins = Math.max(4, Math.min(60, (now - early) / 6e4 / 2));
const EV = [['Pope Aurelio urges peace in first Christmas blessing', 9], ['Marlowe says he will sign chip export bill', 8], ['Norvania says downed object was likely a Kelland cruise missile', 7], ['Tolland and Selby truce holds on first day as talks resume', 6], ['Snow storm snarls Christmas travel across Midwest', 5], ['Harbor bridge reopens after two-year repair in Pellham', 2]];
const G = FEEDS.general, pool = new Map(); const put = (u, title, m, i) => pool.set(u, [...(pool.get(u) || []), { title, link: `https://ex.test/${i}/${pool.size}`, pubDate: new Date(now - m * 6e4).toISOString(), desc: 'Crowds waited outside for several hours in cold rain, witnesses told local radio.' }]); // R134: a paragraph that only repeats headlines is not shown, so the stories have a fact and the AI uses it
EV.forEach(([t, n], e) => { for (let k = 0; k < n; k++) put(G[(e * 3 + k) % G.length].url, k % 2 ? `${t}, officials say` : t, 2 + (mins * (e + k / 9)) / 12, `${e}-${k}`); });
FEEDS.sports.slice(0, 3).forEach((f, i) => { put(f.url, 'Harwick Knicks sign Lund to four-year contract', 2, `s${i}`); put(f.url, 'Tate Renwick breaks franchise touchdown record', 3, `r${i}`); });
FEEDS.finance.slice(0, 2).forEach((f, i) => { put(f.url, 'Quantel shares jump after profit forecast', 3, `f${i}`); put(f.url, 'Copper price climbs to record high', 4, `c${i}`); });
const DEAD = 'dead', b = await chromium.launch();
async function open({ delay, w = 390, h = 844, moveOn = null }) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: w < 500, reducedMotion: 'reduce' }), calls = [], t0 = Date.now(); await installRealFixtures(ctx, {});
  await ctx.route('**/api/feed**', async r => { let urls; if (r.request().method() === 'POST') { try { urls = JSON.parse(r.request().postData() || '{}').urls || []; } catch { urls = []; } } else urls = [new URL(r.request().url()).searchParams.get('url') || ''];
    const d = Math.max(...urls.map(delay)); if (d === Infinity) return; /* never answers */ await new Promise(z => setTimeout(z, Math.max(0, d - (Date.now() - t0))));
    const one = u => ({ url: u, items: pool.get(u) || [], status: 200 }); return r.fulfill({ json: r.request().method() === 'POST' ? { results: urls.map(one) } : one(urls[0]) }).catch(() => {}); });
  await ctx.route('**/api/summarize**', r => { const d = r.request().postDataJSON() || {}; if (d.mode !== 'briefing-gen') return r.fulfill({ json: {} }); calls.push({ at: Date.now() - t0, content: String(d.content) });
    return setTimeout(() => r.fulfill({ json: { summary: [...String(d.content).matchAll(/^\[(\d+)\] (.+) \([^()]+\)$/gm)].map(m => `[${m[1]}] ${m[2]}, as crowds waited in cold rain.`).join('\n') } }).catch(() => {}), 1200); });
  await ctx.addInitScript(() => { try { localStorage.setItem('v26_hub', JSON.stringify({ briefing: { pin: 'morning' } })); } catch { /* */ } window.__cls = []; new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls.push({ v: e.value, t: Math.round(e.startTime), s: (e.sources || []).map(x => x.node && (x.node.className || x.node.nodeName)).join(',') }); }).observe({ type: 'layout-shift', buffered: true }); });
  const p = await ctx.newPage(); await p.goto(BASE, { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => typeof window.__nav === 'function'); await p.evaluate(() => window.__nav('briefing')); await p.waitForSelector('.tb-tabs', { timeout: 15000 }); await p.waitForTimeout(400); const clsFrom = await p.evaluate(() => performance.now());
  return { ctx, p, calls, t0, clsFrom, five: () => p.$$eval('.briefing-five li a', e => e.map(x => x.textContent)), cls: () => p.evaluate(f => window.__cls.filter(x => x.t > f), clsFrom) };
}
const GH = G.map(f => new URL(f.url).hostname.replace(/^(www|feeds|rss|api|moxie)\./, '').split('.').slice(-2).join('.'));
const catOf = u => Object.keys(FEEDS).find(c => FEEDS[c].some(f => f.url === u)), waitAI = async (o, ms) => { const end = Date.now() + ms; while (!o.calls.length && Date.now() < end) await o.p.waitForTimeout(100); await o.p.waitForTimeout(3500); };
const [ref, slow, dead, part] = await Promise.all([open({ delay: () => 100 }), open({ delay: u => ({ sports: 300, finance: 900, general: 9500, tech: 4000, bloom: 10000 })[catOf(u)] ?? 2500 }),
  open({ delay: u => (catOf(u) === 'popculture' ? Infinity : 200), w: 820, h: 1180 }), open({ delay: u => (catOf(u) === 'general' ? 9000 : GH.some(h => decodeURIComponent(u).includes('site:' + h)) ? 15500 : 300), w: 1366, h: 900 })]);
const gathering = await slow.p.textContent('.tb').catch(() => ''), early0 = slow.calls.length;
await waitAI(ref, 15000); const want = await ref.five();
await waitAI(slow, 16000); const got = await slow.five(), body = await slow.p.textContent('.briefing-inline-body').catch(() => ''), dbg = await slow.p.evaluate(() => (window.__dbg || {}).briefingGather || null);
ok(/Gathering the news\.\.\./.test(gathering) && !early0, 'while feeds arrive: the list, "Gathering the news...", no AI call');
ok(want.length === 5 && got.join('|') === want.join('|'), `the five are the five of the full set\n     full: ${want.join(' / ')}\n     got:  ${got.join(' / ')}`);
ok(slow.calls.length === 1 && slow.calls[0].at >= 9400, `one AI call, after the last feed (${slow.calls.map(c => (c.at / 1000).toFixed(1) + ' s').join(', ')})`);
ok(got.every(t => body.includes(t.replace(/, officials say$/, ''))), 'the paragraph and the list are the same stories');
ok(dbg && dbg.list && dbg.ai && dbg.list.in === dbg.list.of && dbg.ai.in === dbg.ai.of && dbg.list.of > 20, `debug report: sources in when the list was chosen and when the AI ran (${JSON.stringify(dbg && { list: dbg.list, ai: dbg.ai })})`);
for (const [n, o] of [['phone', slow], ['phone, quick feeds', ref]]) { const c = await o.cls(), v = c.reduce((s, x) => s + x.v, 0); ok(v < 0.001, `${n}: nothing moves while it fills and when the paragraph arrives (CLS ${v.toFixed(4)}${v ? ' ' + JSON.stringify(c.slice(0, 4)) : ''})`); }
await waitAI(dead, 15000); ok(dead.calls.length === 1 && dead.calls[0].at < 15500, `a feed that never answers: written after ${((dead.calls[0] || {}).at / 1000).toFixed(1)} s`);
// general whole only after 15.5 s (its empty feeds are asked for again through their fallback): written at 12 s from what was there, then the list is chosen again and written once more
await part.p.waitForTimeout(Math.max(0, 23000 - (Date.now() - part.t0))); const pf = await part.five(), saved = await part.p.evaluate(() => JSON.parse(localStorage.getItem('v26_briefing_morning') || 'null')), pd = await part.p.evaluate(() => (window.__dbg || {}).briefingGather || {});
ok(part.calls.length === 2 && part.calls[0].at < 16500 && part.calls[1].at > 15400, `partial at 12 s, then once more when the rest is in (${part.calls.map(c => (c.at / 1000).toFixed(1) + ' s').join(', ')})`);
ok(pf.join('|') === want.join('|') && saved && !saved.partial && saved.lines.length === 5 && saved.lines.every((l, i) => l.link === saved.items[i].link), 'and it ends with the full set\'s five, list and sentences saved together');
ok(pd.redo && pd.redo.moved >= 2, `debug report: ${JSON.stringify(pd.redo)}`);
await b.close(); console.log(`\nBRIEFING-WAITS-R115 — ${fail} failure(s)`); process.exit(fail ? 1 : 0);
