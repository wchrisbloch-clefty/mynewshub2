// R164 — one tariff, one story; a look-back list of the year and a general investing lesson take no place in Top Stories or a briefing. Node only.
// The six tariff headlines, the WSJ list and the Motley Fool lesson are REAL (Dec 31, 2026, 8:24 pm CT). ROOT = the checkout to test. Fixed clock.
import { TARIFF, NOT_IT, YEAR_LIST, LESSON, TONIGHT, tonight } from './dec31.mjs';
const R = (process.env.ROOT || new URL('../..', import.meta.url).pathname.replace(/\/$/, '')) + '/src/modules/'; Date.now = () => TONIGHT;
const C = await import(R + 'clustering/index.js'), S = await import(R + 'subject/index.js'), E = await import(R + 'top-stories/event.js'), H = await import(R + 'top-stories/home.js'), { drain } = await import(R + 'perf/sliced.js');
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const a = (title, source = 'Desk', cat = 'business') => ({ title, source, cat, desc: '', link: 'https://t.example/' + encodeURIComponent(title), pubDate: new Date(TONIGHT - 36e5).toISOString() }), six = TARIFF.map(([c, s, t]) => a(t, s, c));
const joined = (x, y) => C.sameStory(x, y) || !!E.linkVia(x, y) || C.clusterStories([x, y]).length < 2;
let bad = []; for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) if (!C.sameStory(six[i], six[j]) || !S.sameSubject(six[i].title, six[j].title)) bad.push(`${i + 1}/${j + 1}`); ok(!bad.length, `the six tariff headlines are one story, all 15 pairs ${bad.join(' ')}`);
const one = C.clusterStories([...six, ...NOT_IT.map(t => a(t, 'Other ' + t.length))]).find(x => (x._clusterMembers || [x]).some(m => m.title === six[0].title)), names = new Set(one._clusterMembers.map(m => m.source));
ok(names.size === 6 && one._clusterMembers.every(m => six.some(s => s.title === m.title)), `one story with its ${names.size} outlets, and nothing else in it`);
for (const t of ['Trump hits refined copper imports with 15% tariff', 'Trump raises tariffs on Mexican cars to 35%', 'Canada raises tariffs on American cars to 35% in answer to Trump', 'Canada hits back with 35% tariff on U.S. cars']) { const w = six.filter(x => joined(x, a(t))); ok(!w.length, `another story: "${t}" ${w.map(x => x.title).join(' | ')}`); }
ok(C.sameStory(a('Trump raises tariffs on Brazilian beef to 50%'), a('Trump hikes Brazil beef tariffs to 50%')) && !C.sameStory(a('Trump raises tariffs on Brazilian beef to 50%'), a('Trump hikes Japan beef tariffs to 50%')), 'the rule names no country: Brazilian beef, Japanese beef');
// Home and the page
const list = tonight(), arts = {}; for (const x of list) (arts[x.cat] ||= []).push(x); const top = drain(H.rankHomeGen({ arts, catLead: C.clusterStories(arts.general)[0], kw: {}, teams: [], mkt: {}, leadVerdict: H.leadVerdictFor({ lane: 'general', teams: [], now: TONIGHT }), now: TONIGHT })).top.map(x => x.title);
ok(top.filter(t => /tariff/i.test(t)).length === 1, `Home's Top Stories hold one tariff story (${top.filter(t => /tariff/i.test(t)).length})`); ok(!top.includes(YEAR_LIST) && !top.includes(LESSON), 'and neither the list of the year nor the lesson');
const B = await import(R + 'briefing/fiveThings.js'), rows = B.rankBriefing(arts, { now: TONIGHT }).map(r => (r.item || r.story || r).title || '').filter(Boolean);
ok(rows.length > 4 && !rows.includes(YEAR_LIST) && !rows.includes(LESSON), `the Briefing's ranking (${rows.length} rows) has neither`);
ok(rows.filter(t => TARIFF.some(x => x[2] === t)).length === 1, 'and one tariff story');
const lb = (await import(R + 'importance/roundup.js')).lookBack || (() => false);
for (const t of [YEAR_LIST, LESSON, 'The most popular stories of 2026', 'The most popular podcasts of 2026']) ok(lb(t), `waits in Latest: "${t}"`);
for (const t of ['Retail sales post biggest gain of 2026', 'Hurricane Otis is the deadliest storm of 2026', 'This year is the hottest on record, scientists say', 'Trump says this is the biggest lesson from the shutdown', 'Court blocks the biggest merger of the year']) ok(!lb(t), `news: "${t}"`);
console.log(`\nTARIFF-R164 — ${fail} failure(s)`); process.exit(fail ? 1 : 0);
