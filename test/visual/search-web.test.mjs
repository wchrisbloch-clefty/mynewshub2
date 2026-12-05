// R1 + R2: web-search budget (shared Firecrawl cap + 5/day web sub-cap, persistent across instances)
// and the mode=search guards (query cache, per-IP throttle, same-site origin). Injected deps throughout.
import { runWebSearch } from '../../lib/search-web.js';
import { makeQueryCache, makeThrottle, originAllowed, clientIp, normQuery } from '../../lib/search-guard.js';

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };

// A fake persistent budget backed by a SHARED store, so two runWebSearch "instances" see one counter.
function fakeBudget(store, key, dayCap, monthCap = 1e9) {
  return {
    async check() {
      const d = store[key] || (store[key] = { day: 0, month: 0 });
      if (d.day >= dayCap) return { allowed: false, reason: 'budget-day', persistent: true };
      if (d.month >= monthCap) return { allowed: false, reason: 'budget-month', persistent: true };
      d.day++; d.month++; return { allowed: true, persistent: true };
    },
    async state() { const d = store[key] || { day: 0, month: 0 }; return { dayUsed: d.day, dayCap, monthUsed: d.month, monthCap, persistent: true }; },
  };
}
const fc = async () => ({ data: [{ title: 'FC', url: 'https://ex.com/a', description: 's' }] });

// R1: the web sub-cap (5/day) holds across two instances sharing the store.
await (async () => {
  const store = {};
  const mk = () => ({ shared: fakeBudget(store, 'firecrawl', 25, 600), webSub: fakeBudget(store, 'web', 5), fcKey: true, braveKey: false, firecrawl: fc });
  let provider = '';
  for (let i = 0; i < 5; i++) { const r = await runWebSearch('q' + i, mk()); provider = r.provider; } // 5 allowed (across fresh instances)
  ok(provider === 'firecrawl', 'first 5 web searches use Firecrawl (shared store, separate instances)');
  const sixth = await runWebSearch('q6', mk());
  ok(sixth.provider === 'handoff' && sixth.results.length === 0, '6th web search over the 5/day sub-cap → handoff only');
  ok(sixth.capLeft === 0, 'capLeft reports 0');
  ok(/limit reached/i.test(sixth.note), 'honest note at the web cap');
})();

// R1: at the shared MONTHLY cap, web search returns handoff only even if the web sub-cap has room.
await (async () => {
  const store = { firecrawl: { day: 0, month: 600 } }; // month already at 600
  const r = await runWebSearch('q', { shared: fakeBudget(store, 'firecrawl', 25, 600), webSub: fakeBudget(store, 'web', 5), fcKey: true, braveKey: false, firecrawl: fc });
  ok(r.provider === 'handoff' && !r.results.length, 'shared monthly cap (600) reached → handoff only');
  ok(/budget reached/i.test(r.note), 'note names the shared budget');
})();

// R1: Brave is independent of the Firecrawl budget (used even when fc caps are exhausted).
await (async () => {
  const store = { firecrawl: { day: 25, month: 600 }, web: { day: 5, month: 0 } };
  const brave = async () => ({ web: { results: [{ title: 'B', url: 'https://ex.com/b', description: 's' }] } });
  const r = await runWebSearch('q', { shared: fakeBudget(store, 'firecrawl', 25, 600), webSub: fakeBudget(store, 'web', 5), fcKey: true, braveKey: true, brave, firecrawl: fc });
  ok(r.provider === 'brave', 'Brave used even when Firecrawl caps are exhausted');
})();

// R2: query cache — 10-min TTL, LRU eviction at cap.
{
  const T = 1e12; const c = makeQueryCache(3, 600e3);
  c.set('a', { r: 1 }, T); ok(c.get('a', T).r === 1, 'cache hit');
  ok(c.get('a', T + 601e3) === null, 'cache expires after TTL');
  c.set('x', 1, T); c.set('y', 2, T); c.set('z', 3, T); c.set('w', 4, T); // over cap 3
  ok(c.size() === 3 && c.get('x', T) === null, 'cache evicts oldest beyond cap');
}
// R2: throttle — 20 / 10 min per IP.
{
  const T = 1e12; const th = makeThrottle(20, 600e3);
  let allowed = 0; for (let i = 0; i < 25; i++) if (th.allow('1.2.3.4', T)) allowed++;
  ok(allowed === 20, 'throttle allows exactly 20 in the window');
  ok(th.allow('1.2.3.4', T + 601e3) === true, 'throttle resets after the window');
  ok(th.allow('9.9.9.9', T) === true, 'a different IP is independent');
}
// R2: clientIp from x-forwarded-for.
ok(clientIp({ 'x-forwarded-for': '203.0.113.7, 10.0.0.1' }) === '203.0.113.7', 'first XFF ip');
ok(clientIp({}) === 'noip', 'missing XFF → one bucket (not unlimited)');
// R2: origin same-site guard.
ok(originAllowed({ origin: 'https://mynewshub2.vercel.app' }) === true, '*.vercel.app allowed');
ok(originAllowed({ origin: 'http://localhost:3000' }) === true, 'localhost allowed');
ok(originAllowed({ origin: 'https://evil.com', host: 'mynewshub2.vercel.app' }) === false, 'cross-site origin blocked');
ok(originAllowed({ referer: 'https://app.example.com/x', 'x-forwarded-host': 'app.example.com' }) === true, 'same forwarded-host referer allowed');
ok(originAllowed({}) === true, 'no origin/referer → allowed (throttle guards)');
ok(normQuery('  Hello   World ') === 'hello world', 'normQuery lowercases + collapses spaces');

console.log(`\nSEARCH-WEB — ${fail} failures, ${pass} passed`);
console.log(fail === 0 ? 'ALL PASS' : 'FAILURES ABOVE');
process.exit(fail ? 1 : 0);
