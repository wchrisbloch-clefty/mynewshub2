// AO5 — SmartBrief read path: shaping, ≤3 per publisher, empty/missing-key, never a secret.
import { readNewsletters, shapeNewsletters } from '../../lib/newsletters-read.js';

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL:', m); } };
const iso = (h) => new Date(Date.parse('2026-12-08T12:00:00Z') - h * 3600e3).toISOString();

const rows = [
  { publisher: 'API SmartBrief', subject: 'Energy brief — Dec 8', received_at: iso(1), items: [{ headline: 'LNG exports hit a record', url: 'https://x/1', blurb: 'b', section: 'Energy' }, { headline: 'No url item', blurb: 'c' }, { headline: '', url: 'https://x/2' }] },
  { publisher: 'API SmartBrief', subject: 'Dec 7', received_at: iso(25), items: [] },
  { publisher: 'API SmartBrief', subject: 'Dec 6', received_at: iso(49), items: [] },
  { publisher: 'API SmartBrief', subject: 'Dec 5', received_at: iso(73), items: [] }, // 4th → dropped (≤3)
  { publisher: 'Morning Brew', subject: 'Brew', received_at: iso(2), items: [{ headline: 'Markets open higher', url: 'https://y/1', blurb: 'd', section: 'Markets' }] },
];

// shaping
const shaped = shapeNewsletters(rows);
ok(shaped.filter((n) => n.publisher === 'API SmartBrief').length === 3, '≤3 per publisher (4th dropped)');
ok(shaped.some((n) => n.publisher === 'Morning Brew'), 'other publishers kept');
const sb0 = shaped.find((n) => n.publisher === 'API SmartBrief');
ok(sb0.items.length === 1 && sb0.items[0].headline === 'LNG exports hit a record', 'items shaped; url-less + headline-less items dropped');
ok(sb0.items[0].blurb.length <= 240 && 'section' in sb0.items[0], 'blurb capped + section present');
ok(shapeNewsletters([]).length === 0, 'no rows → empty');
ok(shapeNewsletters(null).length === 0, 'null rows → empty');

const run = async () => {
  // missing key → empty, no fetch attempted
  let fetched = false;
  let r = await readNewsletters({ config: null, fetchImpl: async () => { fetched = true; return { ok: true, json: async () => rows }; } });
  ok(r.length === 0 && fetched === false, 'no server key → [] without any REST call (no secret path)');

  // with a (fake) server config → reads + shapes; header carries the key, never returned
  let sentHeaders = null, sentUrl = null;
  r = await readNewsletters({ config: { url: 'https://proj.supabase.co', key: 'SRV' }, fetchImpl: async (u, opts) => { sentUrl = u; sentHeaders = opts.headers; return { ok: true, json: async () => rows }; } });
  ok(r.length === 4, 'reads + shapes (3 SmartBrief + 1 Brew)');
  ok(/newshub_newsletters/.test(sentUrl) && /order=received_at\.desc/.test(sentUrl), 'queries the table, newest-first');
  ok(sentHeaders.apikey === 'SRV' && /Bearer SRV/.test(sentHeaders.Authorization), 'server key sent in the REST headers');
  ok(!JSON.stringify(r).includes('SRV'), 'the key never appears in the returned data');

  // REST error / non-ok → empty
  r = await readNewsletters({ config: { url: 'https://p', key: 'K' }, fetchImpl: async () => ({ ok: false }) });
  ok(r.length === 0, 'REST non-ok → []');
  r = await readNewsletters({ config: { url: 'https://p', key: 'K' }, fetchImpl: async () => { throw new Error('net'); } });
  ok(r.length === 0, 'fetch throw → []');

  console.log(`\nNEWSLETTERS-READ — ${fail} failures, ${pass} passed`);
  console.log(fail ? 'FAIL' : 'ALL PASS');
  process.exit(fail ? 1 : 0);
};
run();
