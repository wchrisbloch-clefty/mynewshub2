// R2 — Top Stories quality on live data (booth report Dec 20 19:27Z). The pool reproduces the live
// ranking: six Capitol Hill rows (titles verbatim where the report had them) scored above the 5-outlet
// Hezbollah story, which was omitted while a 1-outlet Reuters story ranked 6th.
import { rankHomeTop } from '../../src/modules/top-stories/select.js';
import { topicKeyOf } from '../../src/modules/top-stories/event.js';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const now = Date.parse('2026-12-20T19:27:00Z'); const iso = m => new Date(now - m * 60000).toISOString();
const row = (key, title, source, importance, clusterSize, ageMin) => ({ key, title, source, cat: 'general', importance, clusterSize, pubDate: iso(ageMin) });
const pool = [
  row('ont', 'Senators back Lake Ontario shoreline suit against Army Corps', 'Politico', 70, 2, 50),
  row('chip', 'Senate unanimously passes chip bills amid Nvidia fallout', 'Techmeme', 68, 2, 40),
  row('ken', 'Sen. Kennedy says Lutnick is good at dodging on Nvidia', 'Fox News', 66, 2, 45),
  row('cs', 'Senate passes college sports bill', 'The Hill', 64, 2, 60),
  row('sand', 'Sanders forces Senate vote on drug-price caps', 'NBC News', 62, 2, 70),
  row('def', 'Senate approves spy authority while defense bill falls short', 'CBS News', 60, 2, 30),
  row('rtr', 'Reuters exclusive: EU readies tariff list', 'Reuters', 58, 1, 25),
  row('hez', 'Tens of thousands of Hezbollah supporters stage mass protest in central Beirut', 'BBC News', 55, 5, 60),
];
// (b) topic key
ok(['ont', 'chip', 'ken', 'cs', 'sand', 'def'].every(k => topicKeyOf(pool.find(r => r.key === k).title) === 'us-congress'), 'all six Capitol Hill rows share the topic key us-congress');
ok(topicKeyOf(pool[7].title) !== 'us-congress', 'Hezbollah is not us-congress');
const omitted = [];
const keys = rankHomeTop(pool, { max: 6, now, omitted });
ok(keys.includes('hez'), `(a) the 5-family Hezbollah story is in Top Stories (got ${keys.join(',')})`);
ok(keys.filter(k => topicKeyOf(pool.find(r => r.key === k).title) === 'us-congress').length <= 2, '(b) ≤2 of 6 Top Stories from one topic key');
// (a) when an agreement story still cannot fit, it is reported with a reason, never silently dropped
const om2 = [];
const k2 = rankHomeTop([...pool.slice(0, 2), row('hez', pool[7].title, 'BBC News', 55, 5, 60)].map(r => ({ ...r })), { max: 1, now, omitted: om2 });
ok(k2.includes('hez') || om2.some(o => o.key === 'hez' && o.reason), '(a) an agreement story is shown or listed in importanceOmitted with a reason');
console.log(fail ? `\nFAIL (${fail})` : '\nR2 TOP STORIES: ALL PASS'); process.exit(fail ? 1 : 0);
