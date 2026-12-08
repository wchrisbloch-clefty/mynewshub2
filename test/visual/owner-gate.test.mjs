// AP1 — owner gate for the SmartBrief read path (/api/discover mode=newsletters).
// Security-critical: the endpoint must only ever answer with the correct owner token.
// Covers: no header → [], wrong header → [], right header → admitted (items), env unset → [].
import { ownerOk } from '../../lib/owner-gate.js';
import { readNewsletters } from '../../lib/newsletters-read.js';

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL:', m); } };

const TOKEN = 'super-long-random-owner-token-abc123';

// ── 1) ownerOk gate logic (constant-time compare against env) ───────────────────
ok(ownerOk({}, { NEWSHUB_OWNER_TOKEN: TOKEN }) === false, 'no header → false');
ok(ownerOk({ 'x-newshub-owner': 'wrong' }, { NEWSHUB_OWNER_TOKEN: TOKEN }) === false, 'wrong header → false');
ok(ownerOk({ 'x-newshub-owner': TOKEN }, { NEWSHUB_OWNER_TOKEN: TOKEN }) === true, 'right header → true');
ok(ownerOk({ 'x-newshub-owner': TOKEN }, {}) === false, 'env unset → false even with a right-looking header');
ok(ownerOk({ 'x-newshub-owner': TOKEN }, { NEWSHUB_OWNER_TOKEN: '' }) === false, 'empty env token → false');
ok(ownerOk({ 'x-newshub-owner': TOKEN + 'x' }, { NEWSHUB_OWNER_TOKEN: TOKEN }) === false, 'longer header (prefix match) → false');
ok(ownerOk({ 'x-newshub-owner': TOKEN.slice(0, -1) }, { NEWSHUB_OWNER_TOKEN: TOKEN }) === false, 'shorter header → false');

// ── 2) a mock req/res harness over the REAL /api/discover handler ───────────────
const mkReq = (headers) => ({ method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: { mode: 'newsletters' } });
const mkRes = () => { const r = { code: 0, payload: null, headers: {} }; r.setHeader = (k, v) => { r.headers[k] = v; }; r.status = (c) => { r.code = c; return r; }; r.json = (o) => { r.payload = o; return r; }; r.end = () => r; return r; };

const run = async () => {
  const { default: handler } = await import('../../api/discover.js');

  // env SET, no owner header → [] (no leak), 200
  process.env.NEWSHUB_OWNER_TOKEN = TOKEN;
  let res = mkRes();
  await handler(mkReq({}), res);
  ok(res.code === 200 && Array.isArray(res.payload.newsletters) && res.payload.newsletters.length === 0, 'handler: no header → {newsletters:[]} 200');
  ok(!('cached' in res.payload), 'handler: no header → no cached owner data served');

  // env SET, WRONG header → []
  res = mkRes();
  await handler(mkReq({ 'x-newshub-owner': 'nope' }), res);
  ok(res.code === 200 && res.payload.newsletters.length === 0, 'handler: wrong header → {newsletters:[]}');

  // env UNSET, right-looking header → [] (gate closed because env missing)
  delete process.env.NEWSHUB_OWNER_TOKEN;
  res = mkRes();
  await handler(mkReq({ 'x-newshub-owner': TOKEN }), res);
  ok(res.code === 200 && res.payload.newsletters.length === 0, 'handler: env unset → [] even with a header');

  // env SET, RIGHT header → gate ADMITS. (Live Supabase is unreachable in-sandbox, so the reader
  // returns [] here; we prove the gate itself admits the owner, and that the reader DOES surface
  // items when the table has rows — via an injected config+fetch, the real compose path.)
  process.env.NEWSHUB_OWNER_TOKEN = TOKEN;
  ok(ownerOk(mkReq({ 'x-newshub-owner': TOKEN }).headers) === true, 'handler path: right header admitted by the gate');
  const rows = [{ publisher: 'API SmartBrief', received_at: '2026-12-08T12:00:00Z', items: [{ headline: 'LNG exports hit a record', url: 'https://x/1', blurb: 'b', section: 'Energy' }] }];
  const items = await readNewsletters({ config: { url: 'https://p', key: 'K' }, fetchImpl: async () => ({ ok: true, json: async () => rows }) });
  ok(items.length === 1 && items[0].items[0].headline === 'LNG exports hit a record', 'right header → items flow through when the table has rows');
  delete process.env.NEWSHUB_OWNER_TOKEN;

  console.log(`\nOWNER-GATE — ${fail} failures, ${pass} passed`);
  console.log(fail ? 'FAIL' : 'ALL PASS');
  process.exit(fail ? 1 : 0);
};
run();
