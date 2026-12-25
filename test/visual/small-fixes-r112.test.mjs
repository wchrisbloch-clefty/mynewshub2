// R112 + R114, one test each. Node only; invented names.
import assert from 'node:assert/strict';
import { parseRoute, ROUTE_CATS } from '../../src/modules/routing/index.js';
import { parseCard, RULES } from '../../lib/link-read.js';
import { mainWords, usefulTake } from '../../lib/x-search.js';
import { calendarOnly } from '../../src/modules/search-chips/index.js';
import signals from '../../api/signals.js';
import { readFileSync } from 'node:fs';
let fail = 0; const ok = async (m, f) => { try { await f(); console.log('PASS ' + m); } catch (e) { fail++; console.log('FAIL ' + m + ' — ' + String(e.message).slice(0, 300)); } };
await ok('/trending and /radar are pages of their own', () => { assert.equal(parseRoute('/trending').category, 'trending'); assert.equal(parseRoute('/radar').category, 'radar'); assert.equal(parseRoute('/nope').category, 'general'); assert(ROUTE_CATS.includes('voices')); });
await ok('no bullet says "a key point:"', () => { const c = parseCard('GIST: Kelland and Norvania agreed on a truce for a week.\n- a key point: the truce starts on Friday\n- **A key point:** 40 trucks may cross\n- Key fact 2: Velmar signed it\n- Point: talks resume in May\n- The point guard scored 40');
  assert.deepEqual(c.points, ['The truce starts on Friday', '40 trucks may cross', 'Velmar signed it', 'Talks resume in May', 'The point guard scored 40']); assert(!/a key point/i.test(RULES)); });
await ok('a date or a holiday alone is no search chip', () => { for (const t of ['dec', 'december', 'christmas', 'Christmas Eve', 'friday', "new year's", 'holiday season', 'dec 24', 'thanksgiving day']) assert(calendarOnly(t), t); for (const t of ['christmas truce', 'may resign', 'black friday sales', 'winter storm', 'march madness']) assert(!calendarOnly(t), t); });
await ok('X Pulse: the story\'s names and words', () => { const w = mainWords("Dutch court orders Metrona to halt smart glasses sales after privacy case"); assert(w.includes('Dutch') && w.includes('Metrona') && w.includes('glasses') && !w.includes('after')); });
await ok('X Pulse: junk is dropped', () => { const w = mainWords('Dutch court orders Metrona to halt smart glasses sales'), T = (text, x = {}) => usefulTake({ text, likes: 50, ...x }, w);
  assert(T('Metrona glasses banned in the Netherlands, my shop just sent them all back')); assert(!T('AI AND HUMAN INTELLIGENCE: WILL TECHNOLOGY STRENGTHEN OUR THINKING OR WEAKEN IT? METRONA')); assert(!T('#Metrona #glasses #ban #tech')); assert(!T('What a lovely day to walk along the river with my dog')); assert(!T('Metrona glasses are gone from the shops here today', { likes: 1 })); assert(T('Metrona glasses are gone from the shops here today', { likes: 1, known: true })); });
await ok('X Pulse: asks about the headline, fewer than 2 useful posts → one honest line', async () => {
  const real = globalThis.fetch, had = process.env.XAI_API_KEY; process.env.XAI_API_KEY = 'x'; const url = n => `https://x.com/jane/status/19000000000000000${n}`, sent = [];
  const go = async (topic, takes) => { globalThis.fetch = async (u, o) => { sent.push(JSON.parse(o.body).input[0].content); return new Response(JSON.stringify({ output: [{ type: 'message', content: [{ type: 'output_text', text: JSON.stringify({ sentiment: 'mixed', takes }), annotations: takes.map(t => ({ url: t.url })) }] }] }), { status: 200 }); };
    const r = { h: {}, setHeader(k, v) { this.h[k] = v; }, status() { return this; }, json(d) { this.out = d; return this; }, end() {} }; await signals({ method: 'GET', headers: { 'x-forwarded-for': topic }, query: { kind: 'xpulse', about: 'story', topic } }, r); return r.out; };
  try { const h = 'Dutch court orders Metrona to halt smart glasses sales', good = i => ({ text: `Metrona glasses are being pulled from shop number ${i} right now`, handle: '@jane', url: url(i), likes: 90 });
    const a = await go(h, [good(1), good(2)]); assert.equal(a.takes.length, 2); assert(sent[0].includes(h) && /Metrona/.test(sent[0]) && /real engagement/.test(sent[0]));
    const b = await go(h + ' today', [good(3), { text: '#ai #glasses', handle: '@z', url: url(4) }]); assert.equal(b.takes.length, 0); assert.equal(b.error, 'Nothing useful on X about this yet');
  } finally { globalThis.fetch = real; if (had === undefined) delete process.env.XAI_API_KEY; else process.env.XAI_API_KEY = had; } });
await ok('X Pulse asks only from a tap', () => { const s = readFileSync(new URL('../../src/modules/x-pulse/XPulse.jsx', import.meta.url), 'utf8'); assert.equal((s.match(/fetch\(/g) || []).length, 1); assert(/onClick=\{load\}/.test(s) && !/useEffect\([^]{0,80}load\(/.test(s) && /What X says about: \{topic\}/.test(s) && /alternative perspective/.test(s)); });
await ok('image addresses are decoded once', async () => {
  const xml = `<rss><channel>${[['Guardian shape', 'https://i.guim.example/img/media/a.jpg?width=460&amp;quality=85&amp;auto=format&amp;s=0f1e'], ['Fox shape', 'https://a57.foxnews.example/static/694/940/x.jpg?ve=1&amp;tl=1'], ['Twice', 'https://i.example/x.jpg?q=a%26amp%3Bb&amp;amp;c=1']].map(([t, u]) => `<item><title>${t} story</title><link>https://x.example/${t.length}</link><media:content url="${u}"/></item>`).join('')}<item><title>In the text</title><link>https://x.example/t</link><description><![CDATA[<img src="https://i.example/p.jpg?a=1&amp;b=2">]]></description></item></channel></rss>`;
  const { parseFeed } = await import('../../api/feed.js'); const g = parseFeed(xml).map(x => x.img);
  assert.deepEqual(g, ['https://i.guim.example/img/media/a.jpg?width=460&quality=85&auto=format&s=0f1e', 'https://a57.foxnews.example/static/694/940/x.jpg?ve=1&tl=1', 'https://i.example/x.jpg?q=a%26amp%3Bb&amp;c=1', 'https://i.example/p.jpg?a=1&b=2']);
  assert.equal(parseFeed(JSON.stringify({ items: [{ title: 'A json story', url: 'https://x.example/j', image: 'https://i.example/j.jpg?a=1&amp;b=2' }] }))[0].img, 'https://i.example/j.jpg?a=1&b=2'); });
console.log(fail ? `\nFAIL (${fail})` : '\nSMALL FIXES R112: ALL PASS'); process.exit(fail ? 1 : 0);
