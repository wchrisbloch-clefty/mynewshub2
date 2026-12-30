// R154 — an apostrophe (straight, curly, none) and a hyphen make no difference in "My feed". Pure.
import { NIGHT, NOREASTER, N, load } from './dec29night.mjs';
const { get, ok, end } = await load(), { rankMyFeed } = await get('search-v2/rank.js'), T = q => rankMyFeed(FEED, q, { now: NIGHT }).map(r => r.item.title);
const FEED = [N(NOREASTER, 'CBS News', 60), N('Nor’easter knocks out power in Maine', 'NPR News', 200), N("Trump's budget heads to the House", 'Politico', 90), N('Trump’s envoy lands in Kyiv', 'CNN', 95), N('Mid-Atlantic braces for ice', 'The Hill', 70), N('Snow in the mid Atlantic closes schools', 'ABC News', 72), N('Easter egg roll returns to the White House', 'BBC News', 400), N('Easter Sunday Mass draws thousands in Rome', 'AP News', 420), N('Rust-proof bridge opens', 'Axios', 50)];
for (const g of [["nor'easter", 'nor’easter', 'nor‘easter', 'noreaster', "Nor'Easter"], ["trump's", 'trump’s', 'trumps'], ['mid-atlantic', 'mid atlantic', 'mid‑atlantic']]) { const want = T(g[0]); ok(want.length === 2, `${g[0]}: ${want.length} found`); for (const q of g.slice(1)) ok(T(q).join() === want.join(), `${q}: the same list`); }
ok(T("nor'easter")[0] === NOREASTER, 'the CBS News story is found');
for (const q of ['"nor\'easter leaves several"', '"nor’easter leaves several"']) ok(T(q).join() === NOREASTER, `a quoted phrase works: ${q}`); ok(T('"trump’s budget"').length === 1 && T('"mid atlantic braces"').length === 1, 'a phrase with the curly one, and across a hyphen');
{ const e = T('easter'); ok(e.length >= 2 && e.slice(0, 2).every(t => /^Easter/.test(t)), `"easter": the Easter stories first (${e.length})`); }
{ const { fold = x => x.toLowerCase() } = await get('search-v2/fold.js'), hit = q => fold(NOREASTER).includes(fold(q)); ok(["nor'easter", 'Nor’easter', 'noreaster', 'nor‘easter leaves'].every(hit) && !hit('northeaster'), 'the search field of phone and iPad reads it the same way'); }
ok(!T("storm -nor'easter").includes(NOREASTER) && !T('storm -nor’easter').includes(NOREASTER), 'leaving a word out works with both'); ok(T('trump').length === 2 && T('u.s.').length === T('u.s.').length && !T('zebra').length, 'plain words as before');
end('SEARCH-R154');
