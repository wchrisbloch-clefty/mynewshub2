// R151 — the biggest story never vanishes for lack of a picture. Pure. ROOT=<checkout> runs it on another build.
import { N, NIGHT, CUBA, COURT, cuba, court, night, load } from './dec29night.mjs';
const { get, ok, end } = await load(), H = await get('top-stories/home.js'), { drain } = await get('perf/sliced.js'), { homeRowsGen, newsRowsGen, morningFive } = await get('briefing/home-news.js');
const v = H.leadVerdictFor({ lane: 'general', teams: [], celebNames: new Set(), now: NIGHT });
const rank = (list, lead) => drain(H.rankHomeGen({ arts: { general: list }, catLead: lead, kw: {}, teams: [], mkt: {}, leadVerdict: v, now: NIGHT })).top.map(a => a.title), PIC = 'https://img.example.com/cuba.jpg';
const orders = xs => [xs, [...xs].reverse(), [...xs.slice(3), ...xs.slice(0, 3)], [...xs].sort((a, b) => a.link < b.link ? 1 : -1)];
const want = rank([...cuba(6, { img: PIC }), ...court()], cuba(6, { img: PIC })[0]); console.log('    with a picture:', want.join(' | '));
ok(want.length === 2 && want.includes(CUBA) && want.includes(COURT), 'with a picture: both stories');
for (const pic of ['', undefined, null]) for (const [i, o] of orders([...cuba(6, { img: pic }), ...court()]).entries()) { const got = rank(o, o.find(a => a.title === CUBA)); ok(got.join() === want.join(), `without (${JSON.stringify(pic)}), arrival order ${i + 1}: the same stories in the same order (${got.length})`); }
{ const some = [...cuba(6), ...court().map(a => ({ ...a, img: 'https://img.example.com/court.jpg' }))], top = drain(H.rankHomeGen({ arts: { general: some }, catLead: some[0], kw: {}, teams: [], mkt: {}, leadVerdict: v, now: NIGHT })).top; ok(!(top.find(a => a.title === CUBA) || { img: 'x' }).img, "it takes no other story's picture"); }
const all = pic => { const arts = {}; for (const a of night({ pic })) (arts[a.cat] ??= []).push(a); return { home: drain(homeRowsGen(arts, { now: NIGHT, mkt: {} })).slice(0, 6), five: morningFive(drain(newsRowsGen(arts, { now: NIGHT, mkt: {} }))).five }; };
const a = all(PIC), b = all(''); ok(a.home.map(r => r.item.title).join() === b.home.map(r => r.item.title).join() && b.home[0].item.title === CUBA, `the whole evening: the same six, Cuba first (${b.home.length})`); ok(a.five.map(r => r.item.title).join() === b.five.map(r => r.item.title).join(), 'and the same Morning five');
ok(!b.home.some(r => r.item.img), 'no made-up picture address is needed for it any more');
// the lead is on the page now, so a second headline about its own event must not stand under it (hero-once-r53 shows it on the page)
{ const L = N('US Congress passes AI chip export restrictions in wake of Nvidia scandal', 'NPR News', 14), other = N('US House unanimously passes export-control bill in emphatic rebuke to Trump', 'CBS News', 18), far = N('Senate passes spending bill, averting a government shutdown', 'ABC News', 20);
  for (const img of ['', PIC]) for (const o of orders([{ ...L, img }, other, far])) { const top = drain(H.rankHomeGen({ arts: { general: o }, catLead: o.find(a => a.title === L.title), kw: {}, teams: [], mkt: {}, leadVerdict: v, now: NIGHT })).top; if (top.length !== 2 || top[0]._impParts.outlets !== 2 || !top.some(a => a.title === far.title)) { ok(false, `one event, one place: ${top.map(a => a.title).join(' | ')}`); } }
  ok(true, 'a second headline about the lead\'s own event goes into the lead, and its outlet counts; another vote stays apart'); }
end('HOME-LEAD-R151');
