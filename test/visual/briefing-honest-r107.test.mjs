// R107 — the Briefing never invents: every sentence is checked against its own story. Node only, invented names.
import { whyNot, checkLines, cleanDesc, hasVerb, sendable, checkAnswer, checkConflicts } from '../../src/modules/briefing/check.js';
import { aiItems, promptFor, INPUT_CAP } from '../../src/modules/briefing/types.js';
import { runBriefing } from '../../src/modules/briefing/run.js';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const it = (title, about = '', source = 'Reuters') => ({ title, about, source, rank: 0 });
const A = it('Norvania to bring criminal charges against Zephyrchip', 'Prosecutors allege the company diverted AI chips to Kelland through shell firms.');
const B = it('US propane gas storage'), C = it("The Assembly's new Photogram celebrities"), D = it('Kelland and Norvania agree to extend trade truce by 90 days', 'Tariffs stay at 10% while talks go on.');
// the three live inventions, rebuilt
const bad = [[A, 'Norvania moved to criminally charge Zephyrchip for its reckless speed-hacking tech.'], [B, 'US propane-gas storage hit record levels.'], [C, "The Assembly's Photogram-savvy members sparked a fresh social-media feud."]];
for (const [a, s] of bad) ok(whyNot(s, a), `invented → caught (${whyNot(s, a)})`);
const r = checkLines(`[1] ${bad[0][1]}\n[2] Kelland and Norvania agreed to extend their trade truce by 90 days, with tariffs at 10%.\n[3] The storm closed three airports.`, [A, D, it('Storm closes three airports in Tolland')]);
ok(r.sentences[0].replaced && r.sentences[0].text === 'Norvania to bring criminal charges against Zephyrchip.' && !r.sentences[1].replaced && /trade truce by 90 days, with tariffs/.test(r.sentences[1].text) && r.body === '', 'the failed sentence is replaced, the honest one stands; R153: one sentence is no paragraph');
const r2 = checkLines(`[1] ${bad[0][1]}\n[2] Kelland and Norvania agreed to extend their trade truce by 90 days, with tariffs at 10%.\n[3] The storm in Tolland closes airports, with runways under two feet of snow.`, [A, D, it('Storm closes three airports in Tolland', 'Runways were under two feet of snow.')]);
ok(/^Kelland and Norvania agreed .* tariffs at 10%\. The storm/.test(r2.body) && !/Zephyrchip/.test(r2.body), 'R153: the paragraph is the honest sentences that say more than their headline, in story order; the failed one is not in it');
ok(!whyNot('Prosecutors allege Zephyrchip diverted AI chips to Kelland through shell firms.', A), 'an honest sentence that uses the description passes');
ok(!whyNot('Norvania plans to charge Zephyrchip, alleging it diverted AI chips to Kelland.', A), 'word endings are allowed');
ok(whyNot('Norvania will charge Zephyrchip as Kelland extends its trade truce by 90 days.', A), 'a sentence that mixes two stories fails');
ok(whyNot('Zephyrchip was charged by Norvania.', it('Norvania may charge Zephyrchip')), 'a dropped "may" fails');
ok(whyNot('Norvania brought criminal charges against Zephyrchip.', A), 'a plan told as done fails');
ok(whyNot('Court bans Lensco glasses.', it('Court does not ban Lensco glasses')), 'a dropped "not" fails');
ok(whyNot('Zephyrchip sues Norvania.', it('Norvania sues Zephyrchip')) && !whyNot('Zephyrchip is sued by Norvania.', it('Norvania sues Zephyrchip')), 'who did what to whom: turned around fails, passive passes');
ok(whyNot('Norvania signs a $4 million deal.', it('Norvania signs a $4B deal')) && !whyNot('Norvania signed a $4 billion deal.', it('Norvania signs a $4B deal')), 'the size of a number counts');
for (const w of ['record', 'reckless', 'sparked', 'first', 'worst', 'because', 'fears']) ok(whyNot(`Norvania ${w} extend trade truce.`, D), `"${w}" is never the one word outside`);
const all = checkLines('[1] It hit record levels.\n[2] A feud erupted.\n[3] Storm closes three airports.', [B, C, it('Storm closes three airports in Tolland')]);
ok(all.headlinesOnly && all.body === '' && all.sentences.length === 3, 'more than half fail → no paragraph, headlines only');
ok(checkLines('', [A]).headlinesOnly && checkLines('Something else entirely.', [A]).headlinesOnly, 'an answer that matches nothing → headlines only, never an error');
ok(/^Kelland and Norvania agree/.test(checkLines('Kelland and Norvania agree to extend trade truce.', [A, D]).sentences[0].text), 'an answer without numbers is matched to its story');
// what is sent
ok(cleanDesc('<p>Prosecutors &amp; police <b>raid</b> three offices in Tolland.</p> Continue reading...', 'Raid') === 'Prosecutors & police raid three offices in Tolland.' && cleanDesc('<a href="x">Storm closes airports</a>&nbsp;&nbsp;<font>Reuters</font>', 'Storm closes airports') === '', 'descriptions lose their HTML; one that repeats the headline is no description');
for (const t of ['US propane gas storage', "The Assembly's new Photogram celebrities", 'Weekly petroleum status report', 'Power plant services', 'Norvania and Kelland trade talks']) ok(!hasVerb(t) && !sendable(it(t)), `nothing happens in it → never sent: ${t}`);
for (const t of ['Kelland and Norvania agree to trade truce', 'Dutch court orders Lensco to stop selling glasses', 'Storm closes three airports', 'Norvania to bring charges', 'Oil slips as talks resume', 'Zephyrchip shares fall 4%', 'Two killed in Tolland crash', 'Senator resigns']) ok(sendable(it(t)), `a real headline is sent: ${t}`);
const mk = (n, d = 300) => Array.from({ length: n }, (_, i) => ({ title: `Norvania approves budget number ${i + 1} ${'for the harbor '.repeat(12)}`, source: 'Reuters', link: `https://a/${i}`, desc: `Lawmakers in Tolland voted on item ${i} ${'with a long description of the harbor '.repeat(12)}`.slice(0, d), cat: 'general', rank: i }));
const items = aiItems('morning', { items: [...mk(5), { title: 'US propane gas storage', source: 'EIA', link: 'https://a/9', desc: '', rank: 0 }] }), p = promptFor('morning', items);
ok(items.length === 5 && items.every(a => a.about.length > 100) && p.length <= INPUT_CAP && /\[5\] Norvania/.test(p) && !/propane/.test(p), `five numbered stories with descriptions, ${p.length} characters`);
const long = mk(6).map((a, i) => ({ ...a, about: 'x '.repeat(500), title: a.title, rank: i })), lp = promptFor('full', long);
ok(lp.length <= INPUT_CAP && long[0].about && !long[5].about && [...long].every((a, i) => !i || !a.about || long[i - 1].about), `over the cap: the lowest-ranked descriptions go first (${long.filter(a => a.about).length} of 6 kept, ${lp.length} characters)`);
ok(aiItems('morning', { items: [{ title: 'Storm closes three airports in Tolland', link: 'a', source: 'X', desc: '' }, ...mk(1)] }, [{ title: 'Storm closes three airports in Tolland', link: 'b', source: 'AP', desc: 'Runways in Tolland were under two feet of snow on Friday.' }])[0].about.includes('two feet'), 'a story without a description borrows its anchor source\'s');
let calls = 0; const run = s => runBriefing({ type: 'morning', trigger: 'auto', prompt: p, items: [A, D], dateStr: 'x', startedAt: Date.now(), fetchAISummary: async () => { calls++; return s; } });
const one = await run({ summary: `[1] ${bad[0][1]}\n[2] It ends a reckless war.` }); ok(one.headlinesOnly && !one.error && calls === 1, 'a run where everything fails: no error, one AI call');
ok((await run({ summary: '', error: 'x' })).error === 'AI summary unavailable', 'no AI answer still says so');
// the other two places that write from headlines
const pile = [A, D, it('Storm closes three airports in Tolland')], q = checkAnswer('The biggest story here is that Kelland and Norvania agree to extend their trade truce. Norvania charged Zephyrchip for reckless hacking. Gold rose 3%.', pile, "What's the biggest story here?");
ok(/biggest story here is that Kelland/.test(q.text) && /Norvania to bring criminal charges against Zephyrchip \(Reuters\)\./.test(q.text) && !/reckless|Gold/.test(q.text) && q.log.length === 2, 'the assistant: an invented line becomes its headline, one with no story goes');
const cf = checkConflicts({ consensus: 'A reckless storm hit.', conflicts: [{ issue: 'toll', positions: [{ claim: 'Two killed in Tolland storm' }, { claim: 'Five killed in Tolland storm' }] }, { issue: 'x', positions: [{ claim: 'Two killed in Tolland storm' }, { claim: 'Nobody died' }] }] }, [{ title: 'Two killed in Tolland storm', source: 'AP' }, { title: 'Five killed in Tolland storm', source: 'BBC' }]);
ok(cf.consensus === '' && cf.conflicts.length === 1, '"Sources disagree": an invented side is no side');
console.log(`\nBRIEFING-HONEST-R107 — ${fail} failure(s)`); process.exit(fail ? 1 : 0);
