// R120 — X Pulse on the biggest story: plain search words, one read, every refusal named, and "came back empty" when a wide
// story finds nothing. Node only, recorded-shape answers, invented names.
import { readFileSync } from 'node:fs';
import signals from '../../api/signals.js';
import { searchWords, takeProblem, mainWords } from '../../lib/x-search.js';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const TABLE = [
  ["Storms leave over 200,000 without power and travel disrupted on Christmas Day", "Christmas storm power"],
  ["Potent US Christmas storm knocks out power and disrupts travel", "Christmas storm power"],
  ["Marlowe Says He'll Sign Bipartisan Bill Curbing Exports of AI Chips", "Marlowe chip bill"],
  ["Marlowe says he will sign chip export bill", "Marlowe chip bill"],
  ["Dutch court bans sale of Orvane ‘pervert glasses,’ citing public privacy risks", "Orvane glasses ban"],
  ["Orvane ordered to stop selling smart glasses in the Netherlands", "Orvane glasses Netherlands"],
  ["King Aldric says tech must not eclipse humanity, compassion", "King Aldric tech"],
  ["King Aldric Warns of A.I. Dangers in Christmas Address", "King Aldric address"],
  ["Norvania says downed object was likely a Kelland cruise missile", "Norvania missile cruise"],
  ["Pope Aurelio calls for peace in first Christmas blessing", "Pope Aurelio peace"],
  ["Pope Aurelio Urges Peace in First Christmas Blessing", "Pope Aurelio peace"],
  ["Heavy snow storm slams Midwest ahead of holiday travel", "Midwest storm snow"],
  ["Supreme Court strikes down tariffs", "Supreme Court tariffs"],
  ["House panel opens discussion on Medicaid cuts", "House medicaid discussion"],
  ["Oil jumps after Norvania seizes tanker", "Norvania tanker oil"],
  ["Norvania and Kelland agree Christmas truce", "Norvania Kelland truce"],
  ["Eleven killed in Brimwell explosion", "Brimwell explosion killing"],
  ["Orvane recalls 200,000 cars over brake fault", "Orvane fault recall"],
  ["Magnitude 6.1 earthquake hits Kelland", "Kelland earthquake"],
  ["Orvane buys Brimwell Studios in $80bn deal", "Orvane Studios deal"]];
for (const [h, w] of TABLE) { const g = searchWords(h).join(' '); ok(g === w && !/\b(?:US|Day|says|signs?)\b/i.test(g), `"${h}" → ${g}`); }
const words = mainWords('Pope Aurelio calls for peace in first Christmas blessing'), T = (text, x = {}) => takeProblem({ text, ...x }, words), good = 'Pope Aurelio just gave the blessing from the balcony and the square went silent';
ok(!T(good, { known: true }) && !T(good, { verified: true }) && !T(good, { likes: 40 }) && !T(good, { likes: null, replies: 9 }), 'about the story + known, verified or real reactions → shown');
ok(/no likes/.test(T(good)) && /few reactions/.test(T(good, { likes: 2 })) && /not about/.test(T('What a lovely day to walk along the river with my dog', { likes: 900 })) && /hashtags/.test(T('#Pope #Aurelio #Christmas #peace', { known: true })) && /slogan/.test(T('PEACE ON EARTH NOW FOR POPE AURELIO AND ALL', { likes: 900 })), 'refused, with the reason');
const env = process.env.XAI_API_KEY, real = globalThis.fetch; process.env.XAI_API_KEY = 'test-secret-key'; let sent = [];
const id = n => `https://x.com/user${n}/status/19000000000000000${n}`, go = async (topic, takes, { outlets, cites } = {}) => { globalThis.fetch = async (u, o) => { sent.push(JSON.parse(o.body)); return new Response(JSON.stringify({ output: [{ type: 'message', content: [{ type: 'output_text', text: JSON.stringify({ sentiment: 'mixed', takes }), annotations: [] }] }], citations: cites || takes.map(t => t.url.replace(/x\.com\/\w+/, 'x.com/i')) }), { status: 200 }); };
  const r = { h: {}, setHeader(k, v) { this.h[k] = v; }, status(c) { this.c = c; return this; }, json(d) { this.out = d; return this; }, end() {} }; await signals({ method: 'GET', headers: { 'x-forwarded-for': topic + sent.length }, query: { kind: 'xpulse', about: 'story', topic, outlets: outlets && String(outlets) } }, r); return r; };
try {
  const H = 'Pope Aurelio calls for peace in first Christmas blessing', mk = (n, x) => ({ text: `${good} ${n}`, handle: `@user${n}`, url: id(n), likes: 50, ...x });
  const a = (await go(H, [mk(1), mk(2, { likes: null, verified: true }), mk(3, { likes: 1 }), { text: '#Pope #Aurelio', handle: '@tags', url: id(4), likes: 99 }], { outlets: 9 })).out;
  ok(a.takes.length === 2 && a.refused.length === 2 && a.refused.every(r => r.handle && r.why) && a.searched === 'Pope Aurelio peace', `two shown, two refused by name (${a.refused.map(r => `${r.handle}: ${r.why}`).join('; ')})`);
  const p = sent[0].input[0].content; ok(sent.length === 1 && /Search X for these words, not for the headline: "Pope Aurelio peace"/.test(p), 'one paid read, asked for in plain words');
  const e1 = await go(H + ' again', [mk(5, { likes: 0 })], { outlets: 9 }); ok(e1.out.error === 'X search came back empty' && e1.out.reason === 'blank' && e1.h['Cache-Control'] === 'no-store' && e1.out.refused.length === 1, 'nine outlets, nothing useful → "X search came back empty", not kept');
  const n = sent.length; const e2 = await go(H + ' again', [mk(6), mk(7)], { outlets: 9 }); ok(sent.length === n + 1 && e2.out.takes.length === 2, 'and Try again really asks again');
  const small = await go('Tolland library opens new reading room', [], { outlets: 2 }); ok(small.out.reason === 'thin' && /Nothing useful/.test(small.out.error), 'a small story keeps the old line');
  const nc = (await go(H + ' third', [mk(8), mk(9)], { outlets: 9, cites: [id(8)] })).out; ok(nc.refused.some(r => /did not confirm/.test(r.why)), 'a post X never cited is refused, and says so');
  ok(![a, e1.out, nc].some(x => JSON.stringify(x).includes('test-secret-key')), 'no secret in the answer');
} finally { globalThis.fetch = real; if (env === undefined) delete process.env.XAI_API_KEY; else process.env.XAI_API_KEY = env; }
const s = readFileSync(new URL('../../src/modules/x-pulse/XPulse.jsx', import.meta.url), 'utf8'), app = readFileSync(new URL('../../src/App.jsx', import.meta.url), 'utf8');
ok(/registeredCount\(story\)/.test(s) && /__dbg\.xPulse/.test(s) && !/\^X search came back/.test(s) && /Try again/.test(s) && /story=\{topStoryItems\[0\] \|\| a\}/.test(app), 'the page sends its own outlet number, reports the refusals, and shows Try again');
console.log(`\nX-PULSE-R120 — ${fail} failure(s)`); process.exit(fail ? 1 : 0);
