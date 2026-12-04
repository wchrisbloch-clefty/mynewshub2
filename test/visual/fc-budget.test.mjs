// ADD-9: persistent Firecrawl budget — proves cross-instance enforcement via a shared store and
// graceful in-memory fallback. Uses injected mock read/write/config so no real Supabase is touched.
import { makePersistentBudget } from '../../lib/fc-budget.js';

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };

// A fake Supabase: one shared row, so two "instances" sharing it see the same counters.
function fakeStore() {
  let row = null;
  return {
    config: () => ({ url: 'https://x', key: 'k' }),
    read: async () => row,
    write: async (_cfg, r) => { row = { ...r }; },
    _row: () => row,
  };
}

const NOW = () => Date.parse('2026-12-02T12:00:00Z');

// 1) Cross-instance: two budgets sharing a store enforce ONE daily cap, not one-per-instance.
{
  const s = fakeStore();
  const mk = () => makePersistentBudget(3, 600, NOW, { config: s.config, read: s.read, write: s.write });
  const A = mk(), B = mk();
  ok((await A.check('u1')).allowed, 'instance A: 1st allowed');
  ok((await B.check('u2')).allowed, 'instance B sees A\'s count: 2nd allowed');
  ok((await A.check('u3')).allowed, '3rd allowed (cap 3)');
  const r = await B.check('u4');
  ok(!r.allowed && r.reason === 'budget-day', 'cap shared across instances → 4th blocked budget-day');
  ok((await A.state()).dayUsed === 3, 'state() reads shared dayUsed=3');
}

// 2) Per-URL dedup across instances (same URL never double-charged).
{
  const s = fakeStore();
  const mk = () => makePersistentBudget(25, 600, NOW, { config: s.config, read: s.read, write: s.write });
  ok((await mk().check('same')).allowed, 'first hit on URL allowed');
  const r = await mk().check('same');
  ok(!r.allowed && r.reason === 'dup', 'same URL on another instance → dup, not charged');
  ok(s._row().day_count === 1, 'only one credit spent for the duplicate URL');
}

// 3) Monthly soft cap.
{
  const s = fakeStore();
  const mk = () => makePersistentBudget(25, 2, NOW, { config: s.config, read: s.read, write: s.write });
  ok((await mk().check('a')).allowed && (await mk().check('b')).allowed, 'first two within month cap 2');
  const r = await mk().check('c');
  ok(!r.allowed && r.reason === 'budget-month', 'month cap reached → budget-month');
}

// 4) Fallback: unconfigured Supabase → in-memory, never blocks extraction.
{
  const b = makePersistentBudget(2, 600, NOW, { config: () => null });
  ok((await b.check('u1')).allowed, 'no Supabase config → in-memory allows');
  const st = await b.state();
  ok(st.persistent === false && st.dayUsed === 1, 'state marks persistent:false, counts in-memory');
}

// 5) Fallback: a store that throws on read → in-memory, extraction still proceeds.
{
  const b = makePersistentBudget(5, 600, NOW, { config: () => ({ url: 'https://x', key: 'k' }), read: async () => { throw new Error('down'); }, write: async () => {} });
  ok((await b.check('u1')).allowed, 'store error → falls back to in-memory allow (never blocks)');
}

// 6) New day resets the shared counter.
{
  const s = fakeStore();
  const d1 = () => Date.parse('2026-12-02T23:00:00Z');
  const d2 = () => Date.parse('2026-12-03T01:00:00Z');
  ok((await makePersistentBudget(1, 600, d1, { config: s.config, read: s.read, write: s.write }).check('u1')).allowed, 'day1: 1/1 used');
  const r = await makePersistentBudget(1, 600, d2, { config: s.config, read: s.read, write: s.write }).check('u2');
  ok(r.allowed && r.dayUsed === 1, 'day2: counter reset, allowed again');
}

console.log(`\nFC-BUDGET — ${fail} failures, ${pass} passed`);
console.log(fail === 0 ? 'ALL PASS' : 'FAILURES ABOVE');
process.exit(fail ? 1 : 0);
