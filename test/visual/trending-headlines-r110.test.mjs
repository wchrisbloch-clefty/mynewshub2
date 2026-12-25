// R110 — a Trending label is a curated label or one COMPLETE headline, exactly as printed. Invented names. Node only.
import { topicRows, LABEL_MAX } from '../../src/modules/threads/topics.js';
import { THREAD_TOPICS } from '../../src/modules/threads/index.js';
import { clusterStories } from '../../src/modules/clustering/index.js';
import { softForm } from '../../src/modules/top-stories/entries.js';
import { livePool, byFeed } from './livepool.mjs'; import { evening } from './evening-r83.mjs'; import { GENERAL, SPORTS } from './dec12fix.mjs';
let fail = 0; const ok = (c, m) => { if (!c) fail++; console.log((c ? 'PASS ' : 'FAIL ') + m); };
const now = Date.now(), F = ['AP News', 'CBS News', 'NBC News', 'BBC News', 'NPR', 'CNN', 'Politico', 'The Hill']; let n = 0;
const S = (title, i, h) => ({ title, source: F[i % F.length], cat: 'general', pubDate: new Date(now - (h ?? 1 + i * 0.3) * 36e5).toISOString(), link: 'https://x.test/' + ++n });
const run = titles => topicRows(titles.map((t, i) => (Array.isArray(t) ? S(t[0], i, t[1]) : S(t, i))), { now });
const curated = new Set(THREAD_TOPICS.map(t => t.label)), whole = (l, titles) => curated.has(l) || titles.some(t => t.replace(/\s+/g, ' ') === l || (t.startsWith(l) && /^\s+[-–|]\s+[^-–|]{2,40}$/.test(t.slice(l.length))));
// evidence 6: the ten shapes
const TEN = [
  ['Dutch court orders …', ['Dutch court orders Metrona to halt smart glasses sales', 'Dutch court orders Metrona to stop selling smart glasses over privacy', 'Metrona smart glasses sales halted by Dutch court'], /halt|stop/],
  ['… and he agreed', ['Oskarin says he and Trump agreed on Gaza force', 'Oskarin says he and Trump agreed on a Gaza force plan', 'Trump and Oskarin agreed on Gaza force, Oskarin says'], /Gaza force/],
  ['signs deals', ['Humarin signs deals worth $4 billion with chip makers', 'Humarin signs $4 billion chip deals with three makers', 'Saudi firm Humarin signs chip deals worth $4 billion'], /chip/],
  ['Brings …', ['KVG Brings Chevlin Into Caspian Oil Project', 'KVG brings Chevlin into Caspian oil project as partner', 'Chevlin joins KVG in Caspian oil project'], /Caspian/i],
  ['accuse each other', ['Norvania and Kelland accuse each other of breaking truce', 'Kelland, Norvania accuse each other of breaking Christmas truce', 'Norvania accuses Kelland of breaking truce hours after it began'], /truce/],
  ['a cut title of a film', ["Rodric Eggart's 'Wolfmoor,' 'Romeo' top holiday box office", "Rodric Eggart's 'Wolfmoor' tops holiday box office with $40 million", "'Wolfmoor' tops holiday box office in Eggart's best opening"], /Wolfmoor/],
  ['SNAP keeps its capitals', ['House farm bill cuts SNAP benefits by $20 billion', 'Farm bill with SNAP cuts passes House', 'House passes farm bill cutting SNAP benefits'], /SNAP/],
  ['a TV title is no death', ["'Lena in Lyon' review: a season that dies slowly", "'Lena in Lyon' review: season five dies on arrival", "'Lena in Lyon' season five review: jokes die early"], /Lena in Lyon/],
  ['label and lead agree', ['Diesel falls below $5 a gallon as supplies recover', 'Diesel price falls below $5 a gallon', 'Diesel drops under $5 a gallon for first time since May'], /Diesel/],
  ['names the plant', ['Karvos Power secures $300 million for first reactor', 'Karvos Power secures $300 million reactor funding', 'Reactor builder Karvos Power raises $300 million'], /Karvos/]];
for (const [what, titles, re] of TEN) { const r = run(titles)[0]; ok(r && whole(r.term, titles) && re.test(r.term) && r.term.length <= LABEL_MAX, `${what} → ${r && r.term}`); }
// every label of every recorded pool
const live = livePool({ now }); byFeed(live); const dec12 = [...GENERAL.map(a => ({ ...a, cat: 'general' })), ...SPORTS.map(a => ({ ...a, cat: 'sports' }))];
for (const [name, pool, least] of [['live-shaped', live, 20], ['Dec 23 evening', evening({ now }), 6], ['Dec 12', dec12, 0]]) {
  const titles = pool.map(a => a.title), rs = topicRows(clusterStories(pool), { now, max: 80 }), bad = rs.filter(r => !whole(r.term, titles)), short = rs.filter(r => !curated.has(r.term) && r.term.split(' ').length < 3), soft = rs.filter(r => softForm(r.lead) && [...r.titles].some(t => !softForm(t)));
  ok(rs.length >= least && !bad.length && !short.length && !soft.length, `${name}: ${rs.length} labels, all curated or an exact headline, none under 3 words, no soft lead ${bad.concat(short, soft).map(r => r.term).join(' / ')}`);
}
// none is 80 or under → the lead's whole headline; the label is the lead → not printed twice
{ const long = ['Kelland parliament approves sweeping flood control bond after a nine hour debate over who will pay for the river walls', 'Sweeping flood control bond approved by Kelland parliament after a nine hour debate that ended close to midnight on Tuesday', 'After nine hours, Kelland parliament approves sweeping flood control bond that the river towns have wanted for a decade'], r = run(long)[0]; ok(long.includes(r.term) && !/…|\.\.\.$/.test(r.term) && !/lead:/.test(r.why), `no short headline: the lead in full, once (${r.why})`); }
// the label comes from the newest six hours
{ const r = run([['Norvanian missiles slam Kelland before ceasefire', 20], ['Norvanian missiles slam Kelland, killing six before ceasefire', 19], ['Kelland and Norvania ceasefire holds after missiles', 2], ['Ceasefire holds in Kelland after Norvanian missiles, officials say', 1]])[0]; ok(/holds/.test(r.term), `newest six hours name it: ${r.term}`); }
// R114: the lead is under 24 hours old when the topic has one
{ const r = run([['Oskarin immediate plan: hostage envoy, Gaza force and a storm of calls', 29], ['Oskarin names hostage envoy for Gaza', 5], ['Oskarin names Gaza hostage envoy, plans force', 30]])[0]; ok(/names hostage envoy for Gaza/.test(r.lead), `lead under 24 h: ${r.lead}`); }
// one company in common is not one event
{ const rs = run(['Indian nonprofit asks competition regulator to probe Anthrova pricing', "'The most bullish news ever' - Anthrova reveals revenue jump", 'Anthrova hires former judge as policy chief', 'Anthrova opens office in Tolland']); ok(!rs.length, `four stories that share only a company: ${rs.length} topics`); }
{ const rs = run(['Openvale releases Chatvale for schools', 'Openvale sued over Chatvale privacy', 'Openvale Chatvale outage hits thousands']); ok(!rs.length, `company + product, three events: ${rs.map(r => r.term).join()}`); }
console.log(fail ? `\nFAIL (${fail})` : '\nTRENDING HEADLINES R110: ALL PASS'); process.exit(fail ? 1 : 0);
