// R90 — one event, one label. Node; invented names, the shapes CB's phone showed on Dec 23.
import { topicRows, clipHeadline, dangles, labelOf, saysTheyMet } from '../../src/modules/threads/topics.js';
import { TRENDING_MAX } from '../../src/modules/trending-v2/index.js';
let fail = 0; const ok = (c, m) => { if (!c) fail++; console.log((c ? 'PASS ' : 'FAIL ') + m); };
const now = Date.now(), OUT = ['AP', 'Reuters', 'CNN', 'CBS News', 'NBC News', 'ABC News', 'BBC News', 'NPR News', 'Fox News', 'The Hill', 'Axios', 'Politico']; let n = 0;
const S = (title, i, k = '') => ({ k, title, source: OUT[i % OUT.length], cat: 'general', link: `https://x/${++n}`, pubDate: new Date(now - (1 + (i % 12) * 0.2) * 3600e3).toISOString() });
const fused = xs => [{ ...xs[0], _clusterMembers: xs }]; // one cluster holding everything, as live had it
const run = xs => { const rejected = []; const rows = topicRows(xs, { now, max: 13, rejected }); rows.rejected = rejected; return rows; };
const show = (t, rows) => console.log(`    ${t}: ${rows.map(r => `"${r.term}" (${r.stories})`).join(' · ') || '(none)'}`);
const both = l => /Harrow Guild|Harrow/.test(l) && /Oskarin/.test(l);
const meet = ['Trump, Oskarin meet at Lakeside Club', 'Trump hosts Oskarin for talks at Lakeside Club', 'Trump-Oskarin meeting ends without joint statement'].map((t, i) => S(t, i, 'meet'));
const sale = ['Trump library foundation buying Harrow Guild headquarters', 'Harrow Guild headquarters sold to library foundation', 'Trump says purchase of Harrow Guild headquarters is a donation', 'Harrow Guild confirms headquarters sale to foundation'].map((t, i) => S(t, 3 + i, 'sale'));
const bridges = ['Trump talks up Harrow Guild headquarters purchase as he hosts Oskarin', 'Trump announces Harrow Guild headquarters sale, meets Oskarin at Lakeside Club', 'Harrow Guild headquarters sale, Oskarin meeting top Trump weekend'].map((t, i) => S(t, 7 + i, 'both'));
// (a) + 3 bridges, in several starting orders, as one fused cluster and as loose stories
const good = (rows, k, tag) => { const m = rows.find(r => /Oskarin/.test(r.term)), s = rows.find(r => /Harrow/.test(r.term)); show(tag, rows);
  ok(rows.length === 2 && m && s && m.term === 'Trump-Oskarin meeting' && s.term === 'Harrow Guild HQ sale' && !rows.some(r => both(r.term) || both(r.lead)), `(a) ${tag}: two rows, each with its own label, no two-event lead`);
  ok([...m.titles].every(t => !s.titles.has(t)) && m.stories + s.stories === 7 + k, `(a) ${tag}: no shared story, every story counted once (${m.stories} + ${s.stories})`); };
for (const k of [1, 3]) { const b = bridges.slice(0, k); good(run(fused([...b, ...sale, ...meet])), k, `${k} bridge, fused, bridge first`); good(run(fused([...meet, ...sale, ...b])), k, `${k} bridge, fused, meeting first`); good(run([...sale, ...b, ...meet]), k, `${k} bridge, loose`); }
const r0 = run(fused([bridges[0], ...sale, ...meet])); ok(r0.rejected.filter(x => /^split-from:/.test(x.reason)).length === 2, `(a) the split is logged: ${JSON.stringify(r0.rejected.filter(x => /^split-from:/.test(x.reason)))}`);
// (b) a sale that never says HQ + one meeting story
const plain = ['Trump foundation buying Harrow Guild building', 'Harrow Guild building bought by foundation', 'Trump: Harrow Guild building purchase is a donation', 'Harrow Guild talks over building end in deal'].map((t, i) => S(t, i));
for (const xs of [[...plain, S('Trump, Oskarin talks at Lakeside Club run long', 5)], [S('Trump, Oskarin meet at Lakeside Club', 5), ...plain], [S('Trump talks Harrow Guild building, meets Oskarin', 6), ...plain, S('Trump, Oskarin meet at Lakeside Club', 5)]]) { const r = run(fused(xs)); show('(b)', r); ok(r.length >= 1 && !r.some(x => both(x.term) || both(x.compact)), '(b) never a label with both names'); }
// (c) leave one out
for (const k of [1, 3]) { const all = [...meet, ...sale, ...bridges.slice(0, k)]; let bad = 0; const seen = new Set(); for (let i = 0; i < all.length; i++) for (const xs of [fused(all.filter((_, j) => j !== i)), all.filter((_, j) => j !== i)]) for (const r of run(xs)) { seen.add(r.term); if (both(r.term)) bad++; } ok(!bad, `(c) leave-one-out, ${k} bridge(s): ${bad} labels name both events (${[...seen].join(' · ')})`); }
// (d) two leaders who met
{ const r = run(['Velmar, Oskarin meet in Geneva', 'Velmar and Oskarin hold talks in Geneva', 'Velmar meets with Oskarin in Geneva over border'].map((t, i) => S(t, i))); show('(d)', r); ok(/^(Velmar-Oskarin|Oskarin-Velmar) meeting$/.test(r[0].term), `(d) "${r[0].term}"`); }
ok(saysTheyMet('Trump meets with Oskarin', 'trump', 'Oskarin') && saysTheyMet('A meeting between Trump and Oskarin', 'trump', 'Oskarin') && !saysTheyMet('Trump hosts Oskarin for talks at Lakeside Club', 'Oskarin', 'Lakeside Club') && !saysTheyMet('Trump talks up Harrow Guild sale as he meets Oskarin', 'Harrow Guild', 'Oskarin') && !saysTheyMet('Harrow Guild sale, Oskarin meeting top weekend', 'Harrow Guild', 'Oskarin'), '(d) "met" is both names and the verb in one clause');
// (e) no cut that loses the point; no bare generic label
const c1 = clipHeadline('16 killed in Ukraine hours before Christmas ceasefire'), c2 = clipHeadline('V.R.D. Royal Cuts Ties With Velmont Bank After Fraud Report'), c3 = clipHeadline('Storm knocks out power days after Velmont flood'), c4 = clipHeadline('Oskarin seeks new trade deal with Velmont after summit');
console.log('    ', [c1, c2, c3, c4].join(' | ')); ok(/before Christmas ceasefire$/.test(c1), `(e) "${c1}"`); ok(/Ties With Velmont Bank$/.test(c2), `(e) "${c2}"`); ok(/days after Velmont flood$/.test(c3) && /deal with Velmont$/.test(c4), '(e) days after …, deal with …');
ok(dangles('16 killed in Ukraine hours') && !dangles('Rail strike enters third day in 10 days') && !dangles('Talks to last 3 days'), '(e) a bare "hours" dangles, a counted one does not');
{ const w = run(['Severe storm knocks out power', 'Severe storm leaves thousands without power', 'Severe storm cleanup begins'].map((t, i) => S(t, i))); show('(e) storm', w); ok(!w.some(r => /^(severe storm|winter storms?)$/i.test(r.term)), '(e) "Severe storm" alone never renders'); }
{ const w = run(['Winter storms', 'Winter storms', 'Winter storms'].map((t, i) => S(t, i))); show('(e) no place', w); ok(!w.length && w.rejected.some(r => r.reason === 'generic'), '(e) no place in its own headlines: no row, logged as generic'); }
// (f) labelled by the death
const dead = ["Hollywood remembers 'extraordinary' Marlow Quist", 'Ilsa Verane remembers Marlow Quist', "Marlow Quist's top 3 Western TV roles", 'Marlow Quist, movie icon and director, dies at 96', 'Tributes pour in for Marlow Quist'].map((t, i) => S(t, i));
{ const r = run(fused(dead)); show('(f)', r); ok(r.length === 1 && r[0].term === 'Marlow Quist dies at 96' && /dies at 96/.test(r[0].lead), `(f) "${r[0] && r[0].term}"`); }
{ const r = run(['How to watch the Velmont Cup final', 'What to know about the Velmont Cup final', 'Velmont Cup final moved to Harlan after flood', 'Velmont Cup final moved to Harlan'].map((t, i) => S(t, i))); show('(f) service', r); ok(r.length && !/^(how|what)\b/i.test(r[0].term) && !/^(how|what)\b/i.test(r[0].lead), '(f) a service piece never labels while news exists'); }
// (g) CB's phone rows, rebuilt
const phone = [...fused([bridges[0], ...sale, ...meet]), ...fused(dead), ...['Russian missiles slam Ukraine hours before Christmas ceasefire', 'Missiles slam Ukraine hours before Christmas ceasefire, 16 killed', 'Russian missiles hit Ukraine hours before Christmas ceasefire'].map((t, i) => S(t, i)), ...['Severe storm hits Houston, downs trees', 'Houston severe storm leaves thousands in the dark', 'Severe storm in Houston: what we know'].map((t, i) => S(t, 4 + i))];
{ const r = run(phone); show('(g)', r); const has = re => r.some(x => re.test(x.term)); ok(has(/Harrow/) && has(/Oskarin/) && !r.some(x => both(x.term)), '(g) the sale and the meeting are two rows'); ok(has(/Quist dies/), '(g) the death'); ok(!r.some(x => /hours$/.test(x.term)) && has(/before Christmas ceasefire/), '(g) "… hours before Christmas ceasefire" keeps its point'); ok(!has(/^severe storm$/i) && !r.some(x => /storm/i.test(x.lead) && !/Houston/.test(x.term)), '(g) the storm names Houston or does not render'); }
// rules 6 and 7
ok(TRENDING_MAX === 8, 'one cap everywhere: 8');
{ const a = run(phone).rejected.input, b = run(phone.slice().reverse()).rejected.input, c = run(phone.slice(1)).rejected.input; ok(a.hash === b.hash && a.stories === b.stories && a.hash !== c.hash && a.outlets > 1, `input ${JSON.stringify(a)}: same stories in another order = same hash, other stories = another`); }
console.log(fail ? `\nFAIL (${fail})` : '\nTRENDING ONE EVENT R90: ALL PASS'); process.exit(fail ? 1 : 0);
