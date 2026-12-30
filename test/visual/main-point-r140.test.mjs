// R140 — a Briefing sentence tells its headline's news (half of the headline's main words) or the headline is printed; one
// writer's blog is none of the Morning five and not in Home's Top Stories unless three real outlets carry the story. Pure.
import { readFileSync } from 'node:fs';
const root = process.env.ROOT ? `file://${process.env.ROOT}/src/modules/` : new URL('../../src/modules/', import.meta.url).href, get = p => import(root + p);
const C = await get('briefing/check.js'), { morningFive, homeRowsGen } = await get('briefing/home-news.js'), { drain } = await get('perf/sliced.js'), H = await get('top-stories/home.js'), { promptFor } = await get('briefing/types.js');
let fail = 0; const ok = (c, m) => { if (!c) fail++; console.log((c ? 'PASS ' : 'FAIL ') + m); }, J = f => JSON.parse(readFileSync(new URL(`./fixtures/${f}.json`, import.meta.url)));
// the last sentence of Dec 28's Morning Briefing. The brief quotes the headline in part, so its wording is ours.
const V = { title: "Opus 5.6 and Astra 6.3: users report the model invents rules and alters data, 'a serious alignment issue'", source: "Don't Worry About the Vase", link: 'https://thezvi.substack.com/p/x', about: 'A fan says Opus 5.6 and Astra 6.3 are excellent models. Others report invented rules.' };
const B = { title: 'Brimwell council approves new bridge', source: 'Daily Ledger', link: 'l2', about: 'The bridge will carry two lanes and a path for walkers.' };
const FAN = 'A fan says Opus 5.6 and Astra 6.3 are excellent models.';
{ const r = C.checkLines(`[1] ${FAN}\n[2] Brimwell council approved a new bridge with two lanes.`, [V, B]), [a, b] = r.sentences;
  ok(a.replaced && /misses the main point/.test(a.why || '') && a.text.startsWith(V.title.slice(0, 40)), `the "fan" sentence is refused, its headline stands: ${a.why}`); ok(!b.replaced && b.used && !a.used, 'the next sentence stands, the refused one is in no paragraph (R153)');
  ok(!C.whyNot(FAN, V), 'the fact check alone lets it through, as on Dec 28 (it is not changed)'); }
{ const r = C.checkLines('[1] Users report that Opus 5.6 and Astra 6.3 invent rules and alter data, a serious issue.', [V]); ok(!r.sentences[0].replaced, 'a sentence with the headline\'s news stands'); }
let n = 0, before = 0, after = 0, missed = 0, inv = 0, let1 = 0; for (const [title, source, desc, honest, invented] of J('briefing-corpus-r107')) { const item = { title, source, about: C.cleanDesc(desc, title) };
  for (const s of honest) { n++; const [x] = C.checkLines(`[1] ${s}`, [item]).sentences; if (x.replaced) after++; if (x.missed) missed++; else if (x.replaced) before++; }
  for (const s of invented) { inv++; if (!C.checkLines(`[1] ${s}`, [item]).sentences[0].replaced) let1++; } }
let u = 0, uMissed = 0, uInv = 0; const un = J('briefing-unseen-r119'); for (const [title, source, desc, honest, invented] of un) { const item = { title, source, about: C.cleanDesc(desc, title) }, [x] = C.checkLines(`[1] ${honest}`, [item]).sentences; if (x.replaced) u++; if (x.missed) uMissed++; if (!C.checkLines(`[1] ${invented}`, [item]).sentences[0].replaced) uInv++; }
console.log(`    R107: ${n} honest, replaced ${before} before, ${after} now (${missed} for the main point, ${(missed / n * 100).toFixed(1)}%); ${let1} of ${inv} inventions let through. Unseen: ${u} of ${un.length} replaced, ${uMissed} for the main point; ${uInv} inventions let through`);
ok(missed > 0 && missed / n <= 0.15, `the new check takes at most 15% of honest sentences (share ${C.MAIN_SHARE})`); ok(uMissed <= 12, 'nor of the unseen ones');
{ let a = 0, b = 0, c = 0; for (const [title, source, desc, , invented] of J('briefing-corpus-r107')) for (const s of invented) if (!C.whyNot(s, { title, source, about: C.cleanDesc(desc, title) })) a++; for (const [title, source, desc, , s] of un) if (!C.whyNot(s, { title, source, about: C.cleanDesc(desc, title) })) b++; ok(let1 <= a && uInv <= b && b <= 3, `invented facts let through: R107 ${a} → ${let1}, R119 ${b} → ${uInv}`); }
ok(/headline's own news/.test(promptFor('morning', [{ ...V, rank: 1 }, { ...B, rank: 2 }])), 'the same one request asks for it');
// one writer's blog
const NOW = Date.parse('2026-12-28T14:02:00Z'); Date.now = () => NOW;
const S = (title, source, min, link, cat = 'tech') => ({ title, source, cat, link: link || 'https://x.test/' + encodeURIComponent(title), pubDate: new Date(NOW - min * 6e4).toISOString() });
const ZVI = S('Astra 6.3 invents rules and alters data, users report', "Don't Worry About the Vase", 60, 'https://thezvi.substack.com/p/astra'), W = [S('Astra 6.3 invents rules, users report', 'The Verge', 90), S('Users report Astra 6.3 alters data and invents rules', 'Wired', 95), S('Astra 6.3 alters data, users report', 'Ars Technica', 99)];
const row = (item, members, cat = 'tech') => ({ item, cat, members, outlets: members.length, score: 90, home: 0 });
const five = r => morningFive([r]).five.map(x => x.item.source);
ok(!five(row(ZVI, [ZVI, S('Astra 6.3 invents rules', 'Simon Willison', 70, 'https://simonwillison.net/x')])).length, 'two blogs: no place in the Morning five');
ok(five(row(ZVI, [ZVI, W[0], W[1]])).join() === 'The Verge' || five(row(ZVI, [ZVI, W[0], W[1]])).join() === 'Wired', 'a blog and two outlets: an outlet\'s headline takes the row');
ok(five(row(ZVI, [ZVI, ...W])).length === 1, 'three real outlets: the story has its place');
const g = a => ({ ...a, cat: 'general' }), top = xs => drain(homeRowsGen({ general: xs.map(g) }, { now: NOW, mkt: {} })).map(r => r.item.source);
ok(!top([ZVI, S('Senate passes farm bill after long night of votes', 'AP News', 60)]).includes(ZVI.source), 'alone it is not in Home\'s Top Stories');
{ const mk = lane => H.leadVerdictFor({ lane, teams: [], celebNames: new Set(), now: NOW }), blog = mk('general')(ZVI, [ZVI]), three = mk('general')(ZVI, [ZVI, ...W]);
  ok(!blog.ok, `it may not lead Home (${blog.reason})`); ok(mk('tech')(ZVI, [ZVI]).ok, 'it may still lead AI & Tech'); ok(three.reason !== blog.reason, 'with three real outlets the bar is gone'); }
console.log(`\nMAIN-POINT-R140 — ${fail} failure(s)`); process.exit(fail ? 1 : 0);
