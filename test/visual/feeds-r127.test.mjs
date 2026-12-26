// R127 — no request to an address known to be dead: saved lists move to the address that works, a site that refuses us is
// not asked, and an address that is gone three loads in a row rests for a week. Node only.
import { readFileSync } from 'node:fs';
import { migrateFeedsR127 } from '../../src/modules/feeds-migrate/r127.js';
import { loadCategory, makeBatchFetch, gnewsFallback, blockedReason, blockedFallbackUrl, __newLoad, __resetResilience, cooldownLeft } from '../../src/modules/feed-fetch/index.js';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const src = readFileSync(new URL('../../src/App.jsx', import.meta.url), 'utf8'), grab = n => ({ name: n, url: (src.match(new RegExp(`name: *'${n.replace(/[()]/g, '\\$&')}', *url: *'([^']+)'`)) || [])[1], on: true });
const D = { general: [grab('Reuters (Google News)')], business: [grab('Reuters Business (Google News)')], sports: ['ESPN', 'ESPN NFL', 'ESPN NBA', 'ESPN MLB', 'ESPN CFB', 'ESPN CBB', 'ESPN Golf', 'Bleacher Report'].map(grab) };
ok(Object.values(D).flat().every(f => /^https/.test(f.url)) && /news\.google\.com.*espn\.com/.test(D.sports[0].url), 'the default list has every working address, and ESPN reads through Google News');
// a list like the one on the phone: first addresses that stopped working (hosts real, paths made up for the test)
const old = (name, host) => ({ name, url: `https://${host}/old-feed`, on: true });
const SAVED = { general: [old('Reuters Top News', 'feeds.reuters.com'), D.general[0], old('Click2Houston', 'www.click2houston.com')], business: [old('Reuters Business', 'feeds.reuters.com'), D.business[0]], finance: [old('Kiplinger', 'www.kiplinger.com'), old('Investopedia', 'www.investopedia.com')], popculture: [old('Entertainment Weekly', 'ew.com'), old('Vulture', 'www.vulture.com')],
  sports: [...['ESPN', 'ESPN NFL', 'ESPN NBA', 'ESPN MLB', 'ESPN CFB', 'ESPN CBB'].map(n => old(n, 'www.espn.com')), old('Bleacher Report', 'bleacherreport.com'), old('Kentucky Sports Radio', 'kentuckysportsradio.com')], bloom: [old('EIA Today in Energy', 'www.eia.gov')], tech: [{ ...old('Vulture', 'my.example'), custom: true }] };
const M = migrateFeedsR127(SAVED, D), all = Object.values(M.feeds).flat(), by = n => all.find(f => f.name === n);
ok(M.changed && !by('Reuters Top News') && !by('Reuters Business') && by('Reuters (Google News)').replaces === 'Reuters Top News', 'the two dead Reuters entries go, and the entry that stands in for them says so');
ok(['Click2Houston', 'Kiplinger', 'Investopedia', 'Entertainment Weekly'].every(n => /^https:\/\/news\.google\.com\/rss\/search/.test(by(n).url)) && by('ESPN NFL').url === D.sports[1].url && by('Bleacher Report').url === D.sports[7].url, 'the second address is now the first');
ok(M.feeds.tech[0].url === SAVED.tech[0].url && !migrateFeedsR127(M.feeds, D).changed && migrateFeedsR127({ general: [SAVED.general[0]] }, D).feeds.general.length === 1, 'a source the reader added is left alone, a second run changes nothing, and Reuters stays when nothing stands in for it');
ok(blockedReason({ name: 'Kentucky Sports Radio' }) && blockedFallbackUrl(old('Kentucky Sports Radio', 'kentuckysportsradio.com'), gnewsFallback) === '' && blockedFallbackUrl(old('EIA Today in Energy', 'www.eia.gov'), gnewsFallback), 'a site that refuses us is not asked; EIA still reads through Google News');
// requests on one full load, before and after
const run = async feeds => { __resetResilience(); let urls = [], posts = 0, gets = 0; const alive = u => /news\.google\.com|site\.api\.espn\.com|feeds\.bleacherreport/.test(u), items = u => (alive(u) ? [{ title: 't ' + u, link: u, pubDate: new Date().toISOString() }] : []), res = {};
  const batch = makeBatchFetch(async (u, ms, o) => { posts++; const us = JSON.parse(o.body).urls; urls.push(...us); return new Response(JSON.stringify({ results: us.map(x => ({ url: x, items: items(x), status: alive(x) ? 200 : 404 })) })); }), doFetch = async u => { gets++; urls.push(u); return { items: items(u), status: alive(u) ? 200 : 404 }; };
  for (const [c, l] of Object.entries(feeds)) for (const [f, r] of await loadCategory(l, { doFetch, batch, gnews: gnewsFallback, section: c })) res[f.name] = r.items.length; return { urls, reqs: posts + gets, dead: urls.filter(u => !alive(u)).length, res }; };
const clean = o => ({ ...o, tech: [] }), a = await run(clean(SAVED)), b = await run(clean(M.feeds));
ok(b.dead === 0 && a.dead > 10, `addresses asked for: ${a.urls.length} before (${a.dead} dead), ${b.urls.length} after (${b.dead} dead); requests ${a.reqs} → ${b.reqs}`);
ok(Object.keys(b.res).every(n => (b.res[n] || 0) >= (a.res[n] || 0)) && Object.keys(a.res).filter(n => a.res[n] && !b.res[n]).every(n => /^Reuters (Top News|Business)$/.test(n)), 'no source with stories is lost');
// learned: gone on three loads → rests seven days; one good answer forgets it
__resetResilience(); const G = [old('Old Paper', 'paper.example')], net = st => makeBatchFetch(async (u, ms, o) => new Response(JSON.stringify({ results: JSON.parse(o.body).urls.map(x => ({ url: x, items: /google/.test(x) || st === 200 ? [{ title: 'a', link: x, pubDate: new Date().toISOString() }] : [], status: /google/.test(x) ? 200 : st })) })));
const go = async (n, st) => { __newLoad(n); await loadCategory(G, { batch: net(st), doFetch: async u => ({ items: [{ title: 'a', link: u, pubDate: new Date().toISOString() }], status: 200 }), gnews: gnewsFallback }); return cooldownLeft(G[0].url); };
const l1 = await go('1', 404), l2 = await go('2', 404), l3 = await go('3', 404); ok(!l1 && !l2 && l3 > 6 * 1440, `404 on three loads: rests ${Math.round(l3 / 1440)} days`);
__resetResilience(); await go('4', 404); await go('5', 404); await go('6', 200); ok(!(await go('7', 404)), 'one good answer in between starts the count again');
const cp = readFileSync(new URL('../../src/modules/customize/CustomizePanel.jsx', import.meta.url), 'utf8'); ok(/This site blocks us/.test(cp) && /'Remove'/.test(cp), 'Sources says "This site blocks us", with Remove');
console.log(`\nFEEDS-R127 — ${fail} failure(s)`); process.exit(fail ? 1 : 0);
