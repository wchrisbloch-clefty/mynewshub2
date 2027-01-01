// R47 — Listen engine (pure + server action with a MOCKED provider + coverage contract).
import { chunkText, buildDigest, speakNumbers, splitSentences, CHUNK_MAX, DIGEST_MAX_CHARS, ITEM_MAX_WORDS } from '../../src/modules/listen/text.js';
import { queueReducer, initialQueue, QUEUE_MAX } from '../../src/modules/listen/queue.js';
import { PAGE_COVERAGE, MODULE_COVERAGE, NOT_APPLICABLE } from '../../src/modules/listen/coverage.js';
import { __resetTtsBudget } from '../../lib/tts-budget.js';
import { readFileSync } from 'node:fs';
let fail = 0;
const ok = (c, m) => { if (c) console.log('PASS', m); else { fail++; console.log('FAIL', m); } };

// ── chunker ──
const long = 'The U.S. Senate met at 9 a.m. on Tuesday. Mr. Rivera, a Texas economist, said ERCOT reserves were thin, prices could spike, and that the grid operator, which manages most of the state, would ask large customers to curtail load during the evening peak if temperatures fell below the forecast. Dr. Lee agreed. Done!';
const ch = chunkText(long);
ok(ch.every(c => c.length <= CHUNK_MAX), `no chunk > ${CHUNK_MAX} chars (max ${Math.max(...ch.map(c => c.length))})`);
ok(ch.join(' ').replace(/\s+/g, ' ') === long.replace(/\s+/g, ' '), 'no text lost across chunks');
const ss = splitSentences(long);
ok(ss[0] === 'The U.S. Senate met at 9 a.m. on Tuesday.', `"U.S." and "a.m." do not split (${JSON.stringify(ss[0])})`);
ok(ss.some(x => x.startsWith('Mr. Rivera')) && ss.some(x => x === 'Dr. Lee agreed.'), '"Mr." / "Dr." do not split');
// ── numbers ──
ok(speakNumbers('WTI $71.4') === 'WTI seventy-one point four dollars', `numbers with units: ${speakNumbers('WTI $71.4')}`);
ok(/three point one two dollars per million B T U/.test(speakNumbers('Henry Hub $3.12/MMBtu')), 'Henry Hub per MMBtu spoken');
ok(/up one point two percent/.test(speakNumbers('S&P 500 +1.2%')) && !/[%$]/.test(speakNumbers('S&P 500 +1.2% $5')), 'percent spoken, no raw symbols');
// ── digest ──
const items = Array.from({ length: 8 }, (_, i) => ({ id: 's' + i, kind: 'story', text: `Story number ${i + 1} is a long headline about the grid and markets and many other things that keep going well past twenty five words so it must be clamped by the builder right here now.` }));
const d = buildDigest({ title: 'Energy', items }, { label: 'Energy' });
ok(d.items.length === 5, `digest = top 5 (${d.items.length})`);
ok(d.text.length <= DIGEST_MAX_CHARS, `digest <= ${DIGEST_MAX_CHARS} chars (${d.text.length})`);
ok(d.items.every(x => x.text.split(/\s+/).length <= ITEM_MAX_WORDS + 4), 'each item <= 25 words (numbers expanded after clamp)');
ok(d.text.endsWith("That's the top five on Energy."), 'closing line present');
ok(!/\d/.test(d.text.replace(/top five/, '')), 'numbers are spoken as words');
const m = buildDigest({ items: [{ id: 'a', text: 'S&P 500 5,800 +0.4%.' }, { id: 'b', text: 'Nvidia +3.1%.' }] }, { label: 'Markets', max: 4, nfa: true });
ok(m.text.endsWith('Not financial advice.') && (m.text.match(/Not financial advice/g) || []).length === 1, 'Markets: ONE "Not financial advice" at the end');
const huge = buildDigest({ items: Array.from({ length: 20 }, (_, i) => ({ id: 'h' + i, text: 'word '.repeat(24) + i })) }, { label: 'Saved', max: 20 });
ok(huge.text.length <= DIGEST_MAX_CHARS, `hard cap holds with 20 items (${huge.text.length})`);
// ── queue state machine ──
const T = (id) => ({ id, title: id, chunks: ['a.'] });
let q = queueReducer(initialQueue(), { type: 'load', tracks: [T('1'), T('2')] });
ok(q.state === 'playing' && q.index === 0, 'load → playing');
q = queueReducer(q, { type: 'pause' }); ok(q.state === 'paused', 'pause');
q = queueReducer(q, { type: 'play' }); ok(q.state === 'playing', 'play');
q = queueReducer(q, { type: 'next' }); ok(q.index === 1, 'next');
q = queueReducer(q, { type: 'playNext', track: T('3') }); ok(q.queue[2].id === '3', 'play next inserts after current');
q = queueReducer(q, { type: 'error', error: 'synth' }); ok(q.index === 2 && q.state === 'playing' && q.lastError === 'synth', 'error → skip to next');
q = queueReducer(q, { type: 'trackEnd' }); ok(q.state === 'ended', 'end of queue → ended');
let big = initialQueue(); for (let i = 0; i < 25; i++) big = queueReducer(big, { type: 'add', track: T('q' + i) });
ok(big.queue.length === QUEUE_MAX, `queue capped at ${QUEUE_MAX}`);
q = queueReducer(q, { type: 'close' }); ok(q.state === 'idle' && q.queue.length === 0, 'close → idle, empty');

// ── neural server action (MOCKED provider; fake key — never a real one) ──
const L = await import('../../api/listen.js');
const mkRes = () => { const r = { code: 0, headers: {}, body: null, setHeader(k, v) { this.headers[k.toLowerCase()] = v; }, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; }, send(b) { this.body = b; return this; }, end() { return this; } }; return r; };
let calls = 0; const realFetch = globalThis.fetch;
globalThis.fetch = async (url, opts) => { calls++; if (globalThis.__provErr) return new Response('no', { status: 500 }); return new Response(new Uint8Array([73, 68, 51]), { status: 200, headers: { 'content-type': 'audio/mpeg' } }); };
delete process.env.XAI_API_KEY;
let r = mkRes(); await L.__ttsAction({ text: 'Hello digest.' }, r);
ok(r.body && r.body.why === 'needs-key' && r.body.needsKey === 'XAI_API_KEY' && calls === 0, 'no key → device voice, names XAI_API_KEY, no provider call');
process.env.XAI_API_KEY = 'test-not-a-real-key'; __resetTtsBudget();
r = mkRes(); await L.__ttsAction({ text: 'x'.repeat(1601) }, r); ok(r.code === 413 && calls === 0, 'input > 1,600 chars rejected (not a free-text proxy)');
r = mkRes(); await L.__ttsAction({ text: 'Top five on Energy.' }, r);
ok(r.code === 200 && r.headers['content-type'] === 'audio/mpeg' && r.headers['x-tts-chars'] === '19' && calls === 1, 'miss → ONE mp3, 19 chars counted');
r = mkRes(); await L.__ttsAction({ text: 'Top five on Energy.' }, r);
ok(r.headers['x-tts-cache'] === 'hit' && r.headers['x-tts-chars'] === '0' && calls === 1, 'cache hit = 0 characters, no provider call');
__resetTtsBudget(); L.__ttsCache.clear();
r = mkRes(); await L.__ttsAction({ text: 'y'.repeat(1500) }, r);
for (let i = 0; i < 39; i++) { const rr = mkRes(); await L.__ttsAction({ text: String(i).padEnd(1500, 'z') }, rr); }
r = mkRes(); await L.__ttsAction({ text: 'one more digest' }, r);
ok(r.body && r.body.why === 'daily-cap' && r.body.fallback === 'device', `cap 60,000 reached → device voice (${r.body && r.body.charsToday} chars)`);
__resetTtsBudget(); L.__ttsCache.clear(); globalThis.__provErr = true;
r = mkRes(); await L.__ttsAction({ text: 'Provider will fail.' }, r);
ok(r.body && r.body.fallback === 'device' && /provider-http-500/.test(r.body.why), 'provider error → device voice, reason recorded');
globalThis.fetch = realFetch; delete process.env.XAI_API_KEY;

// ── coverage contract ──
const src = (f) => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const app = src('src/App.jsx');
const feedCats = ['general', 'business', 'finance', 'bloom', 'tech', 'popculture', 'comedy', 'health'];
const wired = new Set();
if (/registerSpeakable\('page:' \+ cat/.test(app)) feedCats.forEach(c => wired.add('page:' + c));
for (const f of ['src/App.jsx', 'src/modules/briefing/BriefingPage.jsx', 'src/modules/sports/SportsPage.jsx', 'src/modules/energy-prices/EnergyPrices.jsx', 'src/modules/trending-v2/TrendingV2Section.jsx', 'src/modules/top-headlines/TopHeadlines.jsx', 'src/modules/radar/RadarPage.jsx', 'src/modules/voices-page/VoicesPage.jsx', 'src/modules/glance/Today.jsx', 'src/modules/glance/FullPage.jsx'])
  for (const mm of src(f).matchAll(/registerSpeakable\('([a-z:-]+)'/g)) wired.add(mm[1]);
const naSet = new Set(NOT_APPLICABLE.map(x => x.what));
for (const c of [...PAGE_COVERAGE, ...MODULE_COVERAGE]) {
  const itemOk = c.key === 'item:story' ? /listen\(\{ type: 'item'/.test(src('src/modules/snapshot-card/SnapshotCard.jsx')) : c.key === 'item:article' ? /listenArticle/.test(src('src/modules/reader/ArticleReader.jsx')) : false;
  ok(wired.has(c.key) || itemOk || naSet.has(c.what), `coverage: ${c.what} → ${wired.has(c.key) || itemOk ? 'toSpeech' : 'notApplicable'}`);
}
ok(NOT_APPLICABLE.every(x => x.why && x.why.length > 10), `every notApplicable has a reason (${NOT_APPLICABLE.length})`);
console.log(`\nLISTEN-R47 — ${fail} failure(s)`);
console.log(fail ? 'FAIL' : 'ALL PASS');
process.exit(fail ? 1 : 0);
