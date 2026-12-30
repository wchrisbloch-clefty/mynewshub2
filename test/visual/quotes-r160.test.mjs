// R160 — curly double quotes work like straight ones, in the full search and in the small field. Pure. Fails on 205e45d.
import { MORNING, NOREASTER } from './dec30.mjs';
import { N, load } from './dec29night.mjs';
const { get, ok, end } = await load(); const { rankMyFeed } = await get('search-v2/rank.js'), { matcher, straight } = await get('search-v2/fold.js'), { parseQuery } = await get('search-v2/parse.js');
const FEED = [N('Oil on Wall Street falls', 'CNBC', 60), N('A street with a wall', 'Time', 70), N(NOREASTER, 'CBS News', 60), N('Nor’easter knocks out power in Maine', 'NPR News', 200), N("Trump's budget heads to the House", 'Politico', 90), N('Trump’s envoy lands in Kyiv', 'CNN', 95), N('Easter egg roll returns to the White House', 'BBC News', 400), N('Easter Sunday Mass draws thousands in Rome', 'AP News', 420), N('The "quiet quitting" era ends', 'Axios', 50)];
const full = q => rankMyFeed(FEED, q, { now: MORNING }).map(r => r.item.title), small = q => (matcher ? FEED.filter(matcher(q) || (() => true)).map(a => a.title) : []);
const CURLY = [['“', '”'], ['„', '“'], ['«', '»'], ['＂', '＂'], ['‟', '”']], want = ['Oil on Wall Street falls'];
ok(full('"wall street"').join() === want.join(), 'straight quotes in the full search: only the story with the phrase'); for (const [a, z] of CURLY.slice(0, 2)) ok(full(`${a}wall street${z}`).join() === want.join(), `${a}wall street${z} in the full search: the same list — ${full(`${a}wall street${z}`).join(' | ')}`);
for (const q of ['"wall street"', '“wall street”', '“wall street', 'wall street”', '„wall street“']) ok(small(q).join() === want.join(), `${q} in the small field: the same list — ${small(q).join(' | ')}`);
ok(small('“quiet quitting”').length === 1 && small('"quiet quitting"').length === 1 && small('the quiet').length === 1, 'the quotes themselves are never searched for, not in the story either');
ok(matcher && matcher('“”') === null | small('“”').length === FEED.length, 'quotes with nothing in them: no filter');
// today's lists stay (recorded on 205e45d)
const WAS = { 'nor’easter': 2, "nor'easter": 2, 'trump’s': 2, "trump's": 2 }; for (const [q, n] of Object.entries(WAS)) ok(full(q).length === n, `${q} in the full search: ${n} stories, as before`); ok(full('nor’easter')[0] === NOREASTER && full('easter').slice(0, 2).every(t => /^Easter/.test(t)), 'easter: the Easter stories first, as before');
ok(typeof straight === 'function' && straight('trump’s “plan”') === 'trump’s "plan"', 'an apostrophe is not a quote'); ok(full('street -“wall street”').join() === full('street -"wall street"').join() && parseQuery('“a b” c').phrases.join() === 'a b', 'curly and straight give the same list with other words around them');
end('QUOTES-R160');
