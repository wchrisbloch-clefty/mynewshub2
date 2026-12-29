// R141 — the most covered story leads: coverage counts past eight outlets, a military strike is hard news, and a hard news
// story three outlets wider than the one above it goes first whatever the keyword points say. Pure. ROOT=<checkout> runs
// the same checks against another build (it fails on 34af65b).
const root = process.env.ROOT ? `file://${process.env.ROOT}/src/modules/` : new URL('../../src/modules/', import.meta.url).href, get = p => import(root + p);
const I = await get('importance/index.js'), { homeRowsGen } = await get('briefing/home-news.js'), { drain } = await get('perf/sliced.js');
let fail = 0; const ok = (c, m) => { if (!c) fail++; console.log((c ? 'PASS ' : 'FAIL ') + m); };
const NOW = Date.parse('2026-12-28T14:02:00Z'); Date.now = () => NOW;
const O = ['AP News', 'Reuters', 'BBC News', 'NPR News', 'CBS News', 'ABC News', 'CNN', 'Fox News', 'The Guardian', 'Axios', 'USA Today', 'The Washington Post', 'The Hill', 'Politico', 'NBC News', 'Bloomberg', 'The New York Times', 'CNBC', 'The Wall Street Journal', 'Al Jazeera', 'Newsweek', 'Time', 'PBS NewsHour', 'Financial Times'];
const S = (title, n, from, step = 12, cat = 'general') => Array.from({ length: n }, (_, i) => ({ title, source: O[i % O.length], cat, link: `https://x.test/${encodeURIComponent(title)}/${i}`, pubDate: new Date(NOW - (from + i * step) * 6e4).toISOString() }));
const KW = ['energy', 'oil', 'nvidia', 'ai chips'], score = (ms, kw = KW) => I.importanceScore({ title: ms[0].title, cat: ms[0].cat, pubDate: ms[0].pubDate, _clusterMembers: ms }, { now: NOW, keywords: kw, followedTeams: [] });
const MEGA = 'Megaspeed charged with alleged illegal transfers of Nvidia AI chips', CUBA = 'U.S. launches military strikes on Cuba after months of threats';
const A = score(S(MEGA, 11, 400, 40)), B = score(S(CUBA, 14, 20, 15)); console.log('    2A', JSON.stringify([A, B].map(x => [x.score, x.parts])));
ok(B.score > A.score, `2A: Cuba (14 outlets) ${B.score} above Megaspeed (11) ${A.score}, the keyword points included`);
ok(A.parts.hub > 0 && !B.parts.hub, 'Megaspeed has the keyword points, Cuba has none');
// coverage: nothing changes up to eight outlets, then slower growth to about twenty
const br = n => score(S('Council approves the new harbor bridge', n, 30, 1), []).parts.breadth, seen = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 14, 16, 18, 20, 24].map(br); console.log('    coverage', seen.join(' '));
ok(seen.slice(0, 8).join() === '11,18,22,26,29,31,33,35', `eight outlets or fewer: the points of 34af65b (${seen.slice(0, 8).join(' ')})`);
ok(seen.every((v, i) => !i || v >= seen[i - 1]) && br(14) > br(10) && br(18) > br(14), '10, 14 and 18 outlets no longer count the same'); ok(Math.max(...seen) <= 45, 'and it stops ten points higher, at about twenty');
// what counts as military news
const cat = t => score(S(t, 3, 30), []).parts.category, HARD = cat('Senate passes the farm bill after a long night of votes');
const YES = [CUBA, 'US strikes Cuba in a major escalation leading to a diplomatic rupture', 'Israeli strikes in Lebanon kill 12', 'India bombs Pakistan', 'Ethiopia invades Eritrea', 'Rwandan troops enter Goma'], NO = ['Teachers strike in Chicago', 'Union strikes on Monday', 'Rail strikes in Italian cities', 'Apple strikes a deal with OpenAI', 'Lightning strikes in Texas kill two', 'Ohtani strikes out 12 in Cuba baseball classic', 'Nurses launch strikes on Christmas', 'New Marvel movie bombs in China'];
if (I.isMilitary) { ok(YES.every(I.isMilitary), 'military action, six wordings'); const bad = NO.filter(I.isMilitary); ok(!bad.length, `not labor strikes, deals, baseball, lightning or box office${bad.length ? ': ' + bad.join(' | ') : ''}`); } else ok(false, 'the military rule exists');
ok(cat(CUBA) === 15, `a military strike has the points of hard news (${cat(CUBA)}, farm bill ${HARD})`);
// slot 1 on Home
const home = xs => { const arts = {}; for (const a of xs) (arts[a.cat] ??= []).push(a); return drain(homeRowsGen(arts, { now: NOW, mkt: {}, kw: { tech: ['nvidia', 'ai chips', 'chips'] } })); };
{ const r = home([...S(MEGA, 11, 60, 5), ...S(CUBA, 14, 200, 15)]); console.log('    Home', r.slice(0, 2).map(x => `${x.item.title} [${x.outlets}] ${x.score}`).join(' / ')); ok(r[0].item.title === CUBA, 'Home: 14 outlets lead, 11 with keywords and later reports do not'); }
{ const lead = (a, b, n, m, age = 60) => { const r = home([...S(a, n, 30, 3), ...S(b, m, age, 10)]); return r[0].item.title; };
  const PLAIN = 'Supreme Court strikes down emergency tariffs in 6-3 ruling';
  for (const soft of ['Zendaya and Tom Holland marry in private London ceremony', 'Chiefs beat Bills 27-24 in overtime thriller', 'New Marvel movie bombs at box office with $40 million opening']) ok(lead(PLAIN, soft, 8, 14) === PLAIN, `14 outlets, not hard news, does not take slot 1: ${soft}`);
  if (I.takesLead) { const row = (title, o, h, x = {}) => ({ title, cat: 'general', source: 'AP News', pubDate: new Date(NOW - h * 36e5).toISOString(), importance: 50, _impParts: { outlets: o }, _members: S(title, o, h * 60, 1), ...x });
    const skipped = rows => (rows[0]._heroSkipped || []).map(s => `${s.title}: ${s.reason}`);
    const L = xs => I.leadFirst(xs.map((x, i) => ({ ...x, importance: 90 - i })), NOW, { home: true }), first = xs => L(xs)[0].title;
    ok(first([row(MEGA, 11, 1), row(CUBA, 14, 2)]) === CUBA, 'the clear lead: three more outlets go first'); ok(skipped(L([row(MEGA, 11, 1), row(CUBA, 14, 2)])).some(s => s.startsWith(MEGA)), `hero.skipped says who and why: ${skipped(L([row(MEGA, 11, 1), row(CUBA, 14, 2)])).join('; ')}`);
    ok(first([row(MEGA, 12, 1), row(CUBA, 14, 2)]) === MEGA, 'two more is not enough'); ok(first([row(MEGA, 5, 1), row(CUBA, 9, 2)]) === MEGA, 'nor nine outlets'); ok(first([row(MEGA, 11, 1), row(CUBA, 14, 13)]) === MEGA, 'nor a newest report of 13 hours');
    ok(first([row(MEGA, 11, 1), row('Why the U.S. strikes on Cuba could backfire', 14, 2)]) === MEGA, 'a soft form does not take it'); ok(I.leadFirst([row(MEGA, 11, 1), row(CUBA, 14, 2)].map((x, i) => ({ ...x, importance: 90 - i })), NOW, {})[0].title === MEGA, 'Home only'); } }
console.log(`\nWIDE-LEAD-R141 — ${fail} failure(s)`); process.exit(fail ? 1 : 0);
