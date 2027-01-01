// R179 — "terminated": a site answers and then breaks off while its page is read. It costs that one feed, never the batch. Pure. Fails on e7bd8b0.
import { load } from './jan1.mjs';
const { get, ok, end } = await load(), { fetchTextGuarded } = await get('lib/guarded-fetch.js');
const body = (chunks, err) => ({ getReader: () => { let i = 0; return { read: async () => { if (i < chunks.length) return { done: false, value: new TextEncoder().encode(chunks[i++]) }; if (err) throw err; return { done: true }; }, cancel: async () => {} }; } });
const site = u => ({ ok: true, status: 200, headers: new Headers(), body: /broken/.test(u) ? body(['<rss><item>'], new TypeError('terminated')) : /slow/.test(u) ? body(['<rss>'], Object.assign(new Error('The operation was aborted'), { name: 'TimeoutError' })) : body(['<rss>', 'fine</rss>']) });
const urls = ['https://a.example.com/rss', 'https://broken.example.com/rss', 'https://b.example.com/rss', 'https://slow.example.com/rss', 'https://c.example.com/rss'], all = await Promise.all(urls.map(u => fetchTextGuarded(u, { fetchImpl: async x => site(x) }))).catch(e => { console.log('     the whole batch is lost:', e.message); return []; });
ok(all.length === 5, 'the batch answers'); ok(all.filter(r => r.ok && /fine/.test(r.text)).length === 3, 'the three good feeds are there'); ok(all[1] && !all[1].ok && all[1].err === 'cut-off', 'the broken one says so'); ok(all[3] && !all[3].ok && all[3].err === 'timeout', 'a body that never ends is a timeout');
end('CUTOFF-R179');
