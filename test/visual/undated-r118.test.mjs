// R118 — stories without a date: read from the address on the server, never first, and an old feed's undated items go. Node only, invented names.
process.env.TZ = 'America/Chicago';
import { readFileSync } from 'node:fs';
import { parseFeed } from '../../api/feed.js';
import { dateFromUrl } from '../../lib/url-date.js';
import { gateAncient, newest, whenMs } from '../../src/modules/freshness-gate.js';
import { markDead } from '../../src/modules/feed-fetch/index.js';
import { splitTopNowLatest } from '../../src/modules/ranking/index.js';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const now = Date.now(), ago = h => new Date(now - h * 36e5).toISOString(), D = new Date(now - 864e5), y = D.getUTCFullYear(), mm = String(D.getUTCMonth() + 1).padStart(2, '0'), dd = String(D.getUTCDate()).padStart(2, '0');
ok(dateFromUrl('https://news.ex.test/2023/04/19/media/marlowe-lawsuits/index.html').startsWith('2023-04-19') && dateFromUrl('https://ex.test/news/2023-04-19-storm').startsWith('2023-04-19') && dateFromUrl(`https://ex.test/${y}/${mm}/${dd}/a`).startsWith(`${y}-${mm}-${dd}`), 'date in the address: /2023/04/19/, /2023-04-19-, yesterday');
ok(['https://ex.test/2023/13/40/x', 'https://ex.test/2023/02/30/x', 'https://ex.test/p/20230419', 'https://ex.test/top-2026/12', 'https://ex.test/2099/01/01/x', 'not a url', ''].every(u => dateFromUrl(u) === ''), 'no guess from anything else, and nothing in the future');
const item = (t, l, d = '') => `<item><title>${t}</title><link>${l}</link>${d ? `<pubDate>${d}</pubDate>` : ''}</item>`;
const feed = parseFeed(`<rss>${item('Marlowe still has pending lawsuits against rivals', 'https://news.ex.test/2023/04/19/media/a.html')}${item('Kelland is going backwards in equipment', 'https://news.ex.test/2023/04/18/world/b.html')}${item('Dated story keeps its date', 'https://news.ex.test/2023/04/18/c.html', ago(2))}${item('Tolland field adds two wells', 'https://oil.ex.test/news/tolland-field')}</rss>`);
ok(feed[0].pubDate.startsWith('2023-04-19') && feed[0].dateFrom === 'address' && feed[2].pubDate === ago(2) && !feed[2].dateFrom && !feed[3].pubDate, 'the server fills in only what is missing');
const kept = gateAncient(feed, { now }); ok(kept.length === 2 && !kept.some(a => /Marlowe|Kelland/.test(a.title)), 'both 2023 stories are gone before anything counts or lists them; the undated one without a dated address stays');
const pool = [{ title: 'u', link: 'u' }, { title: 'y', link: 'y', pubDate: ago(30) }, { title: 'n', link: 'n', pubDate: ago(0.2) }, { title: 'l', link: 'l', pubDate: ago(0.9) }], order = newest([...pool]).map(a => a.title).join('');
ok(order === 'nluy', `newest first, then no date, then yesterday (${order})`);
const ms = whenMs({}, new Date(2026, 11, 25, 0, 20).getTime()); ok(ms < new Date(2026, 11, 24, 23, 20).getTime(), 'at 12:20 am a story without a date is still below "Last hour"'); ok(whenMs({}, new Date(2026, 11, 25, 15).getTime()) < new Date(2026, 11, 25).getTime(), 'in the afternoon it is below everything of today');
// Latest: undated never up, dated ones exactly as without it
const mk = (i, h, s) => ({ title: `Story ${i} on harbor ${i}`, link: `s${i}`, source: s, pubDate: h == null ? '' : ago(h) }), dated = [mk(1, 0.1, 'A'), mk(2, 0.2, 'A'), mk(3, 0.3, 'A'), mk(4, 0.4, 'A'), mk(5, 0.5, 'A'), mk(6, 28, 'B'), mk(7, 29, 'A'), mk(8, 30, 'C')];
const split = list => { const r = splitTopNowLatest(list, { now, cat: 'general', topN: 2 }); return [r.topNow.map(a => a.link), r.latest.map(a => a.link)]; };
const [t1, l1] = split(dated), [t2, l2] = split([mk(9, null, 'World Oilfield'), ...dated, mk(10, null, 'Z')]);
ok(!t2.includes('s9') && !t2.includes('s10') && t1.join() === t2.join(), 'a story without a date is never in Top now'); ok(l2.indexOf('s9') > l2.indexOf('s5') && l2.includes('s9'), `Latest: it shows, below today's (${l2.join(' ')})`);
const noU = l2.filter(x => !/^s(9|10)$/.test(x)); ok(noU.slice(0, 4).join() === l1.slice(0, 4).join() && noU.length === l1.length, 'no dated story of today moved');
// an old feed
const F = { name: 'old' }, G = { name: 'fine' }, res = markDead(new Map([[F, { items: [{ title: 'a', pubDate: ago(24 * 400) }, { title: 'b', pubDate: ago(24 * 900) }, { title: 'c', pubDate: ago(24 * 60) }, { title: 'd', pubDate: '' }, { title: 'e', pubDate: ago(3) }] }], [G, { items: [{ title: 'a', pubDate: ago(24 * 400) }, { title: 'd', pubDate: '' }, { title: 'e', pubDate: ago(3) }] }]]), now);
ok(res.get(F).mostlyOld && res.get(F).items.map(i => i.title).join('') === 'abce' && !res.get(G).mostlyOld && res.get(G).items.length === 3, 'most of the feed older than 30 days → its undated items are dropped; a feed with one old item keeps them');
const app = readFileSync(new URL('../../src/App.jsx', import.meta.url), 'utf8'), src = readFileSync(new URL('../../src/modules/sources/SourcesPage.jsx', import.meta.url), 'utf8'), card = readFileSync(new URL('../../src/modules/snapshot-card/SnapshotCard.jsx', import.meta.url), 'utf8');
ok(/old:!!\(byFeed\.get\(f\)\|\|\{\}\)\.mostlyOld/.test(app) && /mostly old stories/.test(src) && /date not given/.test(card), 'Sources says "mostly old stories"; the card says "date not given"');
console.log(`\nUNDATED-R118 — ${fail} failure(s)`); process.exit(fail ? 1 : 0);
