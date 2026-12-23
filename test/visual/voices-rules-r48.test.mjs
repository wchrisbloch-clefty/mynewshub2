// R48 — Voices rules (pure). SYNTHETIC fixtures: every person, outlet page and channel here is invented.
import { buildPosts, newsFor, qualifyTrending, postEntities, layoutPosts, profileUrl, isConfirmed } from '../../src/modules/voices-page/model.js';
import { topicGaps, blindPlatforms, suggestVoices, quietVoices } from '../../src/modules/voices-page/radar.js';
import { finalStripRows, trendDropReason } from '../../src/modules/trending-v2/index.js';
import { parseAtom, channelIdFromPage, cleanHandle, loadVoice, __reset } from '../../lib/voices/handler-youtube.js';
let fail = 0; const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };
const now = Date.now(), ago = h => new Date(now - h * 3600e3).toISOString();
const V = (name, handles, o = {}) => ({ id: 'person:' + name.toLowerCase().replace(/\W+/g, '-'), type: 'person', name, category: 'bloom', status: 'confirmed', handles, ...o });
const post = (title, h, o = {}) => ({ id: title + h, title, desc: '', published: ago(h), link: 'https://www.youtube.com/watch?v=' + encodeURIComponent(title).slice(0, 11), ...o });
const A = V('Ada Example', { youtube: '@ada' }), Bn = V('Ben Sample', { youtube: '@ben' }), X1 = V('Cy Placeholder', { x: '@cy' }), U = V('Una Unconfirmed', { youtube: '@una' }, { status: 'unconfirmed' });
const P = (voices, byHandle) => buildPosts(voices, Object.fromEntries(Object.entries(byHandle).map(([h, posts]) => [h, { ok: true, posts }])));
const withNews = (ps, arts) => ps.map(p => ({ ...p, news: newsFor(p, arts, { now }) }));

// ── qualify into Trending ──
let q = qualifyTrending(P([A, Bn], { ada: [post('What ERCOT gets wrong about winter', 2)], ben: [post('A quiet change at ERCOT this week', 5)] }), { now });
ok(q.length === 1 && q[0].term === 'ERCOT' && q[0].via === 'voices' && q[0].voices.length === 2, `2 confirmed voices on ERCOT within 6 h → qualifies (${q.map(r => r.term + ': ' + r.rule)})`);
ok(trendDropReason(q[0], { laneCat: 'bloom' }) === null && trendDropReason(q[0], {}) === null && finalStripRows(q).length === 1, 'the row passes the existing Trending gates (Home and Energy)');
ok(/^off-lane/.test(trendDropReason(q[0], { laneCat: 'sports' }) || ''), 'and is off-lane on Sports');
q = qualifyTrending(P([A], { ada: [post('What ERCOT gets wrong about winter', 2)] }), { now }); ok(!q.length, 'one voice alone, no cluster → does not qualify');
q = qualifyTrending(P([A, Bn], { ada: [post('What ERCOT gets wrong about winter', 1)], ben: [post('A quiet change at ERCOT this week', 12)] }), { now }); ok(!q.length, 'two voices 11 h apart → does not qualify');
q = qualifyTrending(P([A], { ada: [post('What ERCOT gets wrong', 1), post('More about ERCOT and storage', 2)] }), { now }); ok(!q.length, 'the same voice twice is one voice');
const arts = ['BBC', 'NPR'].map((s, i) => ({ title: 'ERCOT approves record battery interconnection for Example County', source: s, link: 'https://n.test/' + i, pubDate: ago(3), cat: 'bloom', desc: '' }));
let ps = withNews(P([A], { ada: [post('ERCOT approves record battery interconnection: my read', 2)] }), arts);
q = qualifyTrending(ps, { now }); ok(ps[0].news && ps[0].news.outlets === 2 && q.length === 1 && /1 voice \+ a 2-outlet/.test(q[0].rule), `one voice + a 2-outlet story → qualifies (${q[0] && q[0].rule})`);
ps = withNews(P([A], { ada: [post('ERCOT approves record battery interconnection: my read', 2)] }), arts.slice(0, 1)); ok(!qualifyTrending(ps, { now }).length, 'one voice + a 1-outlet story → does not');
q = qualifyTrending(P([A, Bn], { ada: [post('Why Energy costs keep rising', 1)], ben: [post('The Energy question nobody asks', 2)] }), { now }); ok(!q.some(r => r.key === 'energy'), 'term "energy" → never');
ok(!isConfirmed(U) && !P([U], { una: [post('What ERCOT gets wrong', 1)] }).length, 'an unconfirmed voice never has posts, so it can never qualify');
// ── Title Case / shouting titles do not invent entities ──
ok(!postEntities({ title: 'Why The Whole System Will Fail In Three Years', desc: '' }).length, 'a Title Case title yields no fake names');
ok(postEntities({ title: 'Inside The Permian Basin Water Problem', desc: 'We drove across the Permian Basin to see it.' }).includes('permian basin'), 'a Title Case name counts when the description also writes it as a name');
ok(!postEntities({ title: 'THIS CHANGES EVERYTHING TODAY', desc: '' }).length, 'an all-caps title yields nothing');
// ── radar ──
const gapPosts = P([A], { ada: [post('What the Zephyrline project means for Texas', 5), post('What ERCOT gets wrong', 6)] });
const gaps = topicGaps(gapPosts, arts, { now });
ok(gaps.some(g => /Zephyrline/.test(g.topic)) && !gaps.some(g => g.key === 'ercot'), `topic with no story → "Not on your radar" (${gaps.map(g => g.topic)}); a covered one is not listed`);
ok(blindPlatforms([A, X1], { ada: { ok: true, posts: [] } }).join() === 'x,linkedin,instagram', 'R69: every platform that contributed nothing is blind, saved voices or not');
ok(!topicGaps(P([X1], {}), arts, { now }).length, 'and no rows are invented for X');
ok(blindPlatforms([A], { ada: { ok: false, posts: [] } }).join() === 'youtube,x,linkedin,instagram', 'a failed YouTube load is blind too, not "all clear"');
// ── recommendations ──
const S = (title, source, h = 5, desc = '', cat = 'bloom') => ({ title, source, desc, cat, link: 'https://s.test/' + encodeURIComponent(title).slice(0, 30), pubDate: ago(h) });
const news = [
  S('Power prices to climb, economist warns', 'BBC', 5, 'Dana Rivera, an energy economist at Example Institute, said demand is outrunning supply.'),
  S('Grid costs land on households', 'NPR', 9, 'According to Dana Rivera, the bill arrives in spring.'),
  S('Texas utilities brace for summer', 'CNN', 20, '"It is a math problem," Dana Rivera said.'),
  S('Who pays for new wires?', 'BBC', 30, 'Dana Rivera told BBC the answer is ratepayers.'),
  ...Array.from({ length: 10 }, (_, i) => S(`President Orlin Vask says measure number ${i} will pass`, ['BBC', 'NPR', 'CNN'][i % 3], i + 1, 'President Orlin Vask said so, an economist by training.', 'general')),
  ...[0, 1].map(i => S(`Storage outlook ${i}`, ['BBC', 'NPR'][i], 4, 'Theo Marlowe, an analyst at Sample Partners, said prices fell.')),
  ...[0, 1, 2, 3].map(i => S(`Market wrap ${i}`, ['BBC', 'NPR', 'CNN'][i % 3], 4, 'Bloomberg Markets said shares rose, an analyst note showed. According to Bloomberg Markets, volume was thin.', 'business')),
  ...[0, 1, 2, 3].map(i => S(`Followed voice story ${i}`, ['BBC', 'NPR', 'CNN'][i % 3], 4, 'Ada Example, an energy analyst at Sample Co, said output rose.')),
];
let sg = suggestVoices(news, { voices: [A], now });
console.log('   ', JSON.stringify(sg.suggested.map(({ links, ...r }) => r)), 'office:', sg.excludedOfficeHolders);
const d = sg.suggested.find(s => s.name === 'Dana Rivera');
ok(d && d.stories === 4 && d.outlets === 3 && /economist/.test(d.roleCue) && d.category === 'bloom' && d.links.length === 3, 'Dana Rivera, 4 stories / 3 outlets → suggested with role, category, 3 links');
ok(!sg.suggested.some(s => /Vask/.test(s.name)) && sg.excludedOfficeHolders >= 1, '"President … says" in 10 stories → never (counted as an excluded office-holder)');
ok(!sg.suggested.some(s => /Marlowe/.test(s.name)), 'a name in 2 stories → not yet');
ok(!sg.suggested.some(s => /Bloomberg/.test(s.name)), 'an outlet name → never');
ok(!sg.suggested.some(s => /Ada Example/.test(s.name)), 'an already-followed voice → never');
ok(!suggestVoices(news, { voices: [A], dismissed: ['Dana Rivera'], now }).suggested.length, '"Not interested" → never suggested again');
ok(suggestVoices(news.slice(0, 4).map(a => ({ ...a, source: 'BBC' })), { now }).suggested.length === 0, 'one outlet only → not suggested');
// ── quiet ──
const ans = { ada: { ok: true, posts: [{ published: ago(24 * 40) }] }, ben: { ok: true, posts: [{ published: ago(24 * 3) }] } };
ok(quietVoices([A, Bn, X1], ans, { now }).map(x => x.name).join() === 'Ada Example' && quietVoices([A], ans, { now })[0].ask, 'no post in 7+ days → Quiet (R85; Keep / Drop from 30); X voices are never labelled');
ok(quietVoices([A], ans, { now, kept: { [A.id]: now } })[0].ask === false, 'Keep: still listed as quiet, no longer asked about');
// ── layout + links ──
const L = layoutPosts(P([A, Bn], { ada: [post('One', 1), post('Two', 3)], ben: [post('Slow', 24 * 5)] }), { now });
ok(L.top.length === 1 && L.latest.length === 1 && L.also.length === 1, 'Top now one per voice · Latest ≤7 d · Also moving keeps a slow voice visible');
const L85 = layoutPosts(P([A, Bn, X1].map(v => ({ ...v, handles: { youtube: '@' + v.id } })), { [A.id]: [post('Old one', 24 * 182)], [Bn.id]: [post('Eleven days', 24 * 11)], [X1.id]: [post('This morning', 3)] }), { now }), shown85 = [...L85.top, ...L85.latest, ...L85.also].map(p => p.title);
ok(shown85.join() === 'This morning', `R85: 182-day and 11-day posts are nowhere on the page (${shown85})`);
const q85 = quietVoices([A, Bn], { ada: { ok: true, posts: [{ published: ago(24 * 182) }] }, ben: { ok: true, stale: true, posts: [{ published: ago(24 * 11) }] } }, { now });
ok(q85.map(q => `${q.name}:${q.days}:${q.cached}:${q.ask}`).join() === 'Ben Sample:11:true:false,Ada Example:182:false:true', `R85: both are Quiet voices (${JSON.stringify(q85)})`);
ok(profileUrl('linkedin', 'company/example') === 'https://www.linkedin.com/company/example' && profileUrl('x', '@cy') === 'https://x.com/cy' && profileUrl('youtube', '@ada') === 'https://www.youtube.com/@ada', 'profile links');
// ── YouTube Atom feed: the documented shape ──
const ID = 'UC' + 'a'.repeat(22);
const XML = `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns:yt="http://www.youtube.com/xml/schemas/2015" xmlns:media="http://search.yahoo.com/mrss/" xmlns="http://www.w3.org/2005/Atom">
 <link rel="self" href="http://www.youtube.com/feeds/videos.xml?channel_id=${ID}"/>
 <id>yt:channel:${ID.slice(2)}</id><yt:channelId>${ID.slice(2)}</yt:channelId><title>Example Channel</title>
 <author><name>Example Channel</name><uri>https://www.youtube.com/channel/${ID}</uri></author><published>2015-01-01T00:00:00+00:00</published>
 <entry><id>yt:video:abcDEF12345</id><yt:videoId>abcDEF12345</yt:videoId><yt:channelId>${ID}</yt:channelId><title>Grid &amp; gas: what&#39;s next</title>
  <link rel="alternate" href="https://www.youtube.com/watch?v=abcDEF12345"/><author><name>Example Channel</name></author>
  <published>2026-12-20T15:00:11+00:00</published><updated>2026-12-20T18:00:00+00:00</updated>
  <media:group><media:title>Grid &amp; gas</media:title><media:content url="https://www.youtube.com/v/abcDEF12345?version=3"/><media:description>Notes https://spam.test/x here</media:description></media:group></entry>
</feed>`;
const pa = parseAtom(XML); ok(pa.length === 1 && pa[0].id === 'abcDEF12345' && pa[0].title === "Grid & gas: what's next" && pa[0].published.startsWith('2026-12-20') && pa[0].link.endsWith('v=abcDEF12345') && pa[0].desc === 'Notes here', 'Atom entry → id, title, published, link, description');
ok(!parseAtom('<html>404</html>').length, 'an error page → no rows');
ok(channelIdFromPage(`{"channelId":"UC${'z'.repeat(22)}"} <link rel="canonical" href="https://www.youtube.com/channel/${ID}">`) === ID && channelIdFromPage(`{"channelId":"UC${'z'.repeat(22)}"}`) === null, 'channel id comes from the page’s own canonical link, never the first id on the page');
ok(cleanHandle('@ada') === 'ada' && cleanHandle('https://www.youtube.com/@ada/videos') === 'ada' && cleanHandle('../../x?y') === null, 'handles are cleaned; a path is refused');
// per-voice isolation + last good
const page = { ok: true, status: 200, text: async () => `<link rel="canonical" href="https://www.youtube.com/channel/${ID}">` };
let down = false; const f = async u => (/feeds\/videos/.test(u) ? (down ? { ok: false, status: 404 } : { ok: true, text: async () => XML }) : /@gone/.test(u) ? { ok: false, status: 404 } : page);
__reset(); let r = await loadVoice('ada', f, now); ok(r.ok && r.posts.length === 1 && r.idFrom === 'channel-page', 'a confirmed handle resolves and loads');
down = true; r = await loadVoice('ada', f, now + 31 * 60e3); ok(r.ok && r.stale && r.posts.length === 1 && /404/.test(r.reason), 'a transient 404 serves the last good copy, marked stale');
r = await loadVoice('gone', f, now); ok(!r.ok && !r.posts.length && r.channelId === null, `an unresolvable handle fails alone with a reason (${r.reason})`);
console.log(`\nVOICES-RULES-R48 — ${fail} failure(s)`); process.exit(fail ? 1 : 0);
