// R153 — the Briefing paragraph comes back: the sentences that passed every check and say more than their headline, two or more. Pure.
import { readFileSync } from 'node:fs';
import { FIVE, paste, load } from './dec29night.mjs';
const { get, ok, end } = await load(), C = await get('briefing/check.js'), { aiItems, promptFor } = await get('briefing/types.js'), { relist } = await get('briefing/wait.js'), { runBriefing } = await get('briefing/run.js'), J = f => JSON.parse(readFileSync(new URL(`./fixtures/${f}.json`, import.meta.url)));
const it = FIVE.map((a, i) => ({ ...a, about: C.cleanDesc(a.desc, a.title), rank: i })), r = C.checkLines(paste(FIVE), it);
ok(r.sentences.filter(x => !x.replaced).length === 4 && r.sentences[4].replaced, 'tonight: four of the five sentences pass every check, the fifth is false');
ok(r.body === `${FIVE[0].say} ${FIVE[1].say}`, `two of them say more than their headline: that is the paragraph\n    ${r.body}`);
ok(!/record|historic|collided|pushes back/.test(r.body), 'no false sentence and no headline in it');
{ const one = C.checkLines(`[1] ${FIVE[0].say}\n[2] ${FIVE[2].say}`, [it[0], it[2]]); ok(one.body === '' && one.headlinesOnly, 'one such sentence is no paragraph'); }
{ const bad = C.checkLines(`[1] ${FIVE[0].say}\n[2] ${FIVE[1].say}\n[3] A reckless record.\n[4] A feud erupted.\n[5] It sparked fears.`, it); ok(bad.body === '', 'more than half invented: still none'); }
const ask = aiItems('morning', { items: FIVE.map((a, i) => ({ ...a, rank: i })) }); ok(ask.length === 2 && ask.every(a => a.about), `only the stories with a description are asked about (${ask.length})`); ok(!/Taiwan|fighter jets/.test(promptFor('morning', ask)), 'the others are not in the question'); ok(aiItems('morning', { items: FIVE.slice(1) }).length === 0, 'one description: no question at all');
let calls = 0; const out = await runBriefing({ type: 'morning', trigger: 'auto', prompt: 'x', items: ask, dateStr: 'x', startedAt: Date.now(), fetchAISummary: async () => { calls++; return { summary: paste(FIVE.slice(0, 2)), attempts: [] }; } }); ok(calls === 1 && out.lines.length === 2 && out.body.startsWith(FIVE[0].say), 'one AI call, two lines saved');
{ const L = { items: FIVE.slice(0, 4), groups: [], watch: [], notes: [] }, saved = { ...out, items: FIVE }; ok(relist(saved, L, 'morning').body === out.body, 'a list chosen again keeps the sentences of the stories still in it'); const less = relist(saved, { ...L, items: FIVE.slice(1, 4) }, 'morning'); ok(less.body === '' && !/^US strikes/.test(less.body), 'fewer than two left: no paragraph, no headline in its place'); }
// the recorded sets, five stories to a briefing, the honest sentences in turn
const was = (s, items) => { const bad = s.filter(x => x.replaced && !x.copied && !x.missed).length; return !(!s.length || bad > s.length / 2 || s.every(x => x.replaced) || C.allHeadlines(s.map(x => [x.text, items[x.n - 1]]))); };
let sets = 0, before = 0, after = 0, shown = 0, wrong = 0, planted = 0, leaked = 0; const pasteOf = [];
for (const [f, turns] of [['briefing-corpus-r107', 3], ['briefing-unseen-r119', 1]]) { const D = J(f);
  for (let i = 0; i + 5 <= D.length; i += 5) { const g = D.slice(i, i + 5), items = g.map(([title, source, desc]) => ({ title, source, about: C.cleanDesc(desc, title) }));
    for (let t = 0; t < turns; t++) { const x = C.checkLines(g.map((a, j) => `[${j + 1}] ${Array.isArray(a[3]) ? a[3][t] : a[3]}`).join('\n'), items); sets++; if (was(x.sentences, items)) before++; if (x.body) { after++; pasteOf.push(x.body); } for (const s of x.sentences) { if (s.used && x.body) shown++; if (s.used && C.whyNot(s.sentence, items[s.n - 1])) wrong++; } }
    // one invention among four honest ones: stopped by a check, it is never in the paragraph
    const y = g.map(a => (Array.isArray(a[4]) ? a[4][0] : a[4])); for (let j = 0; j < 5; j++) { const z = C.checkLines(g.map((a, q) => `[${q + 1}] ${q === j ? y[j] : Array.isArray(a[3]) ? a[3][0] : a[3]}`).join('\n'), items), s = z.sentences[j]; planted++; if (s && s.replaced && (s.used || z.body.includes(s.sentence))) leaked++; } } }
console.log(`    recorded sets: ${sets} briefings, a paragraph in ${before} before and ${after} now; ${shown} sentences shown; ${planted} planted inventions, ${leaked} stopped and shown anyway`);
ok(after >= before * 0.9 && after > 0, 'the recorded briefings still get theirs'); ok(!wrong && !leaked, 'no sentence a check stopped is shown');
ok(!/Headlines only/.test(readFileSync(new URL('../../src/modules/briefing/TypedBriefing.jsx', process.env.ROOT ? `file://${process.env.ROOT}/test/visual/x` : import.meta.url), 'utf8')), 'the words "Headlines only" are gone from the page');
end('PARAGRAPH-R153');
