// R139 — a roundup headline ("U.S. launched strike on Cuba. And, Megaspeed charged …", NPR's daily newsletter) joins
// nothing, leads nothing and counts for nothing; one strike is one entry, led by the headline that says it happened.
// Six of the ten headlines are the booth's of Dec 28; four (Reuters, Bloomberg, The New York Times, NBC) fill in. Pure.
// ROOT=<checkout> runs the same checks against another build.
const root = process.env.ROOT ? `file://${process.env.ROOT}/src/modules/` : new URL('../../src/modules/', import.meta.url).href, get = p => import(root + p);
const { homeRowsGen, morningFive } = await get('briefing/home-news.js'), { drain } = await get('perf/sliced.js'), { clusterStories } = await get('clustering/index.js');
const { topicRows } = await get('threads/topics.js'), { buildThreads } = await get('threads/index.js'), { selectTopHeadlines } = await get('top-headlines/select.js'), { storiesAcross } = await get('top-stories/across.js'), { joinEntries } = await get('top-stories/entries.js'), { fiveThings } = await get('briefing/fiveThings.js');
const R = await get('importance/roundup.js').catch(() => null);
let fail = 0; const ok = (c, m) => { if (!c) fail++; console.log((c ? 'PASS ' : 'FAIL ') + m); };
const NOW = Date.parse('2026-12-28T14:02:00Z'); Date.now = () => NOW;
const NPR = 'U.S. launched strike on Cuba. And, Megaspeed charged for alleged illegal chip transfers', UP = 'https://www.npr.org/2026/12/28/nx-s1-5700001/up-first-newsletter-cuba-strikes-megaspeed';
const S = (title, source, min, link, cat = 'general') => ({ title, source, cat, link: link || 'https://x.test/' + encodeURIComponent(title), pubDate: new Date(NOW - min * 6e4).toISOString() });
const MEGA = [S('Megaspeed charged with alleged illegal transfers of Nvidia AI chips', 'CNBC Top News', 420), S('Singapore charges Megaspeed over illegal exports of Nvidia AI chips', 'Bloomberg', 400), S('Megaspeed, Nvidia chip buyer, charged with illegal transfers to China', 'The New York Times', 390)];
const CUBA = [S('U.S. launches military strikes on Cuba after months of threats', 'AP News', 200), S("Trump's Cuba strikes draw Republican cheers and rebukes", 'Politico', 150), S("UK 'concerned' after US military strike on Cuba", 'BBC News', 130), S('U.S. Strikes on Cuba', 'CBS News', 190), S('US strikes Cuba, Trump says, targeting military sites near Havana', 'Reuters', 185), S('Cuba says at least 12 killed in U.S. military strikes', 'NBC News', 100)];
const ROUND = S(NPR, 'NPR News', 80, UP), TEN = [...MEGA, ...CUBA, ROUND];
let seed = 139; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const home = xs => drain(homeRowsGen({ general: xs }, { now: NOW, mkt: {} })), has = (r, xs) => r.members.some(m => xs.some(x => x.title === m.title));
let cuba = 0, mega = 0, glued = 0, lead = 0, counted = 0, round = 0; const N = 600, leads = new Set();
for (let i = 0; i < N; i++) { const rows = home(shuffle(TEN)), c = rows.filter(r => has(r, CUBA)), m = rows.filter(r => has(r, MEGA));
  if (c.length !== 1) cuba++; if (m.length !== 1) mega++; if (c.some(r => m.includes(r))) glued++; leads.add(c[0].item.title);
  if (!/^(?:U\.S\. launches military strikes on Cuba|US strikes Cuba|U\.S\. Strikes on Cuba)/.test(c[0].item.title) || rows[0] !== c[0]) lead++;
  if (c[0].outlets !== 6 || !m[0] || m[0].outlets !== 3) counted++; if (rows.some(r => has(r, [ROUND]))) round++; }
ok(!cuba, `${N} orders: the strike is one entry in every one (${cuba} not)`); ok(!mega, `the Megaspeed case is one entry (${mega} not)`); ok(!glued, `never together (${glued} glued)`);
ok(!lead, `the strike leads, with a headline that says the U.S. struck (${lead} not): ${[...leads].join(' / ')}`); ok(!counted, `6 and 3 outlets, the newsletter in neither (${counted} off)`); ok(!round, `the newsletter is in no entry of Top Stories (${round})`);
// everywhere stories are grouped
let cl = 0, kept = 0; for (let i = 0; i < 300; i++) { const cs = clusterStories(shuffle([CUBA[0], MEGA[0], ROUND])); if (cs.length !== 3) cl++; if (cs.some(c => c.title === NPR && c._clusterMembers.length === 1)) kept++; }
ok(!cl, `clusterStories: strike, case and newsletter stay three (${cl} glued)`); ok(kept === 300, 'and the newsletter is still there for Latest');
const row = m => ({ title: m[0].title, cat: 'general', source: m[0].source, pubDate: m[0].pubDate, members: m });
let j = 0; for (let i = 0; i < 100; i++) if (joinEntries(shuffle([row([CUBA[0]]), row([MEGA[0]]), row([ROUND])])).length !== 3) j++; ok(!j, `joinEntries: it links nothing (${j})`);
const tr = topicRows(clusterStories(TEN), { now: NOW, rejected: [] }), said = JSON.stringify(tr.map(r => [r.lead, r.items])); ok(tr.length >= 1 && !said.includes('up-first-newsletter'), `Trending: ${tr.length} rows, none holds the newsletter`);
const th = buildThreads([], [...TEN, ROUND], { keyOf: a => a.link }); ok(!JSON.stringify(th).includes('up-first-newsletter'), 'Trending\'s threads: not there');
const heads = selectTopHeadlines(clusterStories([ROUND, S('Senate passes farm bill after long night of votes', 'AP News', 60)]), { lane: 'general', isCore: () => true, isKnown: () => true, keyOf: a => a.title, exclude: new Set(), max: 8, now: NOW }); ok(!heads.some(h => h.title === NPR), 'Top Headlines: no place');
ok(!fiveThings({ general: TEN }, { now: NOW }).some(r => r.item.title === NPR) && !morningFive(home([ROUND])).five.length, 'the Briefing: no place');
{ const it = storiesAcross({ items: [{ ...MEGA[0], cat: 'tech' }], arts: { general: [MEGA[1], ROUND] }, now: NOW }); let x; do x = it.next(); while (!x.done); ok(!JSON.stringify(x.value, (k, v) => v instanceof Map || v instanceof Set ? [...v] : v).includes('up-first-newsletter'), 'AI & Tech across sections: not there'); }
// one place and one action, never the place alone
const OUT = [S('Cuba beats U.S. in baseball classic', 'ESPN', 120), S('Travel to Cuba: what the U.S. strikes mean for flights', 'CNN', 110), S('U.S. and Cuba reopen talks on migration', 'The Guardian', 100)];
let leak = 0; for (let i = 0; i < 200; i++) if (home(shuffle([...TEN, ...OUT])).some(r => has(r, CUBA) && has(r, OUT))) leak++; ok(!leak, `Cuba baseball, travel and migration stories stay out in 200 orders (${leak})`);
const other = [S('Israeli strike on Gaza kills 20', 'AP News', 100), S('Russian strikes on Ukraine kill 5', 'Reuters', 90)]; ok(!home([...CUBA, ...other]).some(r => has(r, CUBA) && has(r, other)), 'other strikes elsewhere stay their own');
// a lone reaction may stand: it is a preference, not a bar
ok(home([CUBA[1]]).length <= 1 && home([CUBA[0], CUBA[1]])[0].item.title === CUBA[0].title, 'with a straight headline there, the reaction piece does not lead');
if (!R) ok(false, 'the shared rule exists (importance/roundup.js)'); else {
  const T = (xs, want, f, what) => { const bad = xs.filter(t => !!f(t) !== want); ok(!bad.length, `${what} (${xs.length})${bad.length ? ': ' + bad.join(' | ') : ''}`); }, r = title => R.isRoundup({ title });
  T([NPR, 'U.S. strikes Cuba; plus, Megaspeed charged over chips', 'U.S. strikes Cuba, Megaspeed charged and more', 'U.S. strikes Cuba - and other news', 'U.S. strikes Cuba, and more news', 'Morning newsletter: Cuba', 'CNBC Daily Open: Stocks fall', 'U.S. strikes Cuba. Plus Megaspeed charged with chip smuggling', 'Morning Brief'], true, r, 'roundups');
  T(['Quake hits Chile. Dozens hurt', 'Quake hits Chile. And dozens are hurt', 'Fed cuts rates. And, what the rate cut means for you', "Cuba strikes: What we know. And what we don't", 'Trump sues AP and other news outlets', 'Bayer settles Roundup lawsuit for $7 billion', 'Newsletter platform Substack raises $100 million', 'Storm brings snow, ice and more misery to Midwest', 'Apple, plus Google, fined by EU', 'Man charged. Police say he acted alone', 'Golden Globes winners: Timothée Chalamet, Emma Stone and more', 'Border patrol rounds up more than 200'], false, r, 'one story, not a roundup');
  T([UP, 'https://www.cnn.com/newsletters/5things/x', 'https://www.nytimes.com/2026/12/28/briefing/cuba.html'], true, link => R.isRoundup({ title: 'Cuba struck', link }), 'newsletter addresses');
  T(['https://x.com/a?utm_source=morning-newsletter-', 'https://ex.com/bayer-roundup-verdict', 'https://ex.com/substack-newsletter-raises-money', 'https://www.whitehouse.gov/briefing-room/x'], false, link => R.isRoundup({ title: 'Cuba struck', link }), 'addresses that only sound like one');
  T(['U.S. strikes military sites in Cuba', 'US military strikes Cuba', 'U.S. forces strike Cuba', 'US attack on Cuba sparks outrage', 'World leaders react to US strikes on Cuba', 'Cuba says U.S. airstrikes killed 12', CUBA[0].title, CUBA[1].title, CUBA[2].title, CUBA[5].title], true, t => R.strikeOf(t) === 'us>cuba', 'one strike, ten wordings');
  T(['Hurricane strikes Cuba', 'U.S. sites in Cuba reopen', 'Trump attacks Mexico', 'Workers strike in France', 'U.S. strikes deal with Cuba on migration', 'Iran attacks U.S. base in Iraq', 'Trump attacks Cuba policy of Biden', 'Oil jumps after U.S. strikes on Cuba', 'Heart attack kills Russian star in India', 'Trump Is Weighing Military Strikes in Cuba as Top Advisers Urge Caution'], false, R.strikeOf, 'not this kind of strike');
}
console.log(`\nROUNDUP-R139 — ${fail} failure(s)`); process.exit(fail ? 1 : 0);
