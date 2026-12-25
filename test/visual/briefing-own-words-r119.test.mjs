// R119 — the Briefing's paragraph is in its own words: at most 8 words in a row from the outlet's description, a copying
// sentence becomes the headline with its outlet, and the R107 fact check is exactly as strict. Node only.
import { readFileSync } from 'node:fs';
import { checkLines, copyRun, COPY_MAX, whyNot, cleanDesc, headlineLine } from '../../src/modules/briefing/check.js';
import { promptFor } from '../../src/modules/briefing/types.js';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const J = f => JSON.parse(readFileSync(new URL(`./fixtures/${f}.json`, import.meta.url)));
const D = 'The object that was shot down over the eastern border region last week was in all likelihood a missile, the ministry said.';
const A = { title: 'Norvania says downed object was likely a Kelland cruise missile', source: 'Harbor Times', link: 'l1', about: D }, B = { title: 'Brimwell council approves new bridge', source: 'Daily Ledger', link: 'l2', about: 'The bridge will carry two lanes of traffic and a path for walkers when it opens in spring.' };
const r = checkLines(`[1] ${D}\n[2] Brimwell approved a bridge with two lanes and a path for walkers.`, [A, B]);
ok(r.sentences[0].copied && r.sentences[0].text === 'Norvania says downed object was likely a Kelland cruise missile (Harbor Times).' && !r.sentences[1].copied && !r.sentences[1].replaced, 'a copied sentence becomes the headline with its outlet; the other one stays');
ok(!r.headlinesOnly, 'copying is no invention: the paragraph stands');
ok(headlineLine({ title: 'Is it over?', source: 'Harbor Times' }).includes('(Harbor Times)'), 'every replacement names its outlet');
ok(copyRun('He said "we will stay for as long as it takes to finish this" on Monday', 'He told them "we will stay for as long as it takes to finish this" on Monday') <= COPY_MAX && copyRun('Prime Minister Ola Brandt of Norvania met President Ivo Marsk of Kelland on 12 May 2026', 'Prime Minister Ola Brandt of Norvania met President Ivo Marsk of Kelland on 12 May 2026') <= COPY_MAX, 'names, titles, numbers and quotes are not counted');
const p = promptFor('morning', [{ ...A, rank: 1 }, { ...B, rank: 2 }]); ok(/more than 6 words in a row/.test(p) && /only from words that stand in that story/.test(p), 'the prompt asks for its own order and the story\'s own words');
// the 720 sentences of R107
let n = 0, rep = 0, cop = 0, inv = 0, planted = 0, long = 0; for (const [title, source, desc, honest, invented] of J('briefing-corpus-r107')) { const about = cleanDesc(desc, title), item = { title, source, about };
  for (const s of honest) { n++; if (whyNot(s, item)) rep++; const [x] = checkLines(`[1] ${s}`, [item]).sentences; if (x.copied) cop++; if (x.text !== headlineLine(item) && copyRun(x.text, about) > COPY_MAX) long++; }
  for (const s of invented) { planted++; if (!whyNot(s, item)) inv++; } }
console.log(`    R107 corpus: ${n} honest, ${rep} replaced by the fact check, ${cop} for copying; ${inv} of ${planted} inventions let through`);
ok(n === 720 && rep === 55, 'the fact check decides exactly as in Round 11 (55 of 720)'); ok(!long, 'no shown sentence repeats more than 8 words in a row');
// 80 stories written for this round by somebody who never saw the check; scored once, never tuned on
let let80 = 0, hon80 = 0; for (const [title, source, desc, honest, invented] of J('briefing-unseen-r119')) { const item = { title, source, about: cleanDesc(desc, title) }; if (!whyNot(invented, item)) let80++; if (whyNot(honest, item)) hon80++; }
console.log(`    unseen: ${let80} of 80 inventions let through; ${hon80} of 80 freely reworded honest sentences replaced`); ok(let80 <= 3, 'at most 3 of 80 unseen inventions let through');
const cutAt = cleanDesc('Marlowe has questioned suggestions that Norvania was behind huge and deadly blasts at an explosives plant in Kelland this month, after reports that U.S. and allied agencies had found evidence tying Norvania to the incident, officials told reporters on Friday.', 'Blast probe widens');
ok(!/U\.S\.$/.test(cutAt) && cutAt.length > 200, `a description is not cut at "U.S.": …${cutAt.slice(-40)}`);
console.log(`\nBRIEFING-OWN-WORDS-R119 — ${fail} failure(s)`); process.exit(fail ? 1 : 0);
