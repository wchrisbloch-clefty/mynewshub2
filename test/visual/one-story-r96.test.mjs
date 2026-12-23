// R96 — one event, one Top Story, and only its own members. Pure; invented names, the shapes CB's report showed.
import { clusterStories } from '../../src/modules/clustering/index.js';
import { softForm, sameEntry, joinEntries, settle } from '../../src/modules/top-stories/entries.js';
import { linkVia } from '../../src/modules/top-stories/event.js';
import { familySet } from '../../src/modules/ranking/family.js';
let fail = 0; const ok = (c, m) => { if (!c) fail++; console.log((c ? 'PASS ' : 'FAIL ') + m); };
const now = Date.now(), O = ['CBS News', 'ABC News', 'NBC News', 'BBC News', 'NPR News', 'CNN', 'The Hill', 'NY Post', 'Politico', 'Axios', 'Fox News', 'AP', 'Reuters', 'Time', 'Newsweek', 'Vulture', 'People'];
const S = (title, i, k) => ({ k, title, source: O[i], cat: 'general', link: `https://e.x/${i}`, pubDate: new Date(now - (20 + i * 9) * 60000).toISOString() });
// (a) five stories on a building sale, two on a leaders' meeting, one headline naming both
const sale = ['Velmont library foundation is buying Blue Heron headquarters', 'Velmont foundation to buy Blue Heron headquarters, mayor says', 'Blue Heron headquarters sold to Velmont library foundation', 'Velmont says purchase of Blue Heron headquarters is a donation', 'Blue Heron headquarters purchase by Velmont draws questions'].map((t, i) => S(t, i, 'sale'));
const meet = ['Tarrow, Oskarin meet at Lakeside Club', 'Tarrow and Oskarin hold talks at Lakeside Club'].map((t, i) => S(t, 5 + i, 'meet'));
const both = S('Tarrow says Velmont to buy Blue Heron headquarters as he meets Oskarin at Lakeside Club', 7, 'both');
const all = [...sale, ...meet, both]; let orders = 0, fused = 0, twice = 0, leak = 0, bridgeLeads = 0;
const check = xs => { orders++; const cs = clusterStories(xs), kinds = cs.map(c => new Set(c._clusterMembers.map(m => m.k)));
  if (kinds.some(k => k.has('sale') && k.has('meet'))) fused++; if (cs.reduce((n, c) => n + c._clusterMembers.filter(m => m.k === 'both').length, 0) !== 1 || cs.reduce((n, c) => n + c._clusterMembers.length, 0) !== all.length) twice++;
  for (const c of cs) if (c._clusterMembers.some(m => m.k === 'sale') && c._clusterMembers.some(m => m.source === 'CNN' || m.source === 'The Hill')) leak++; if (cs.some(c => c.k === 'both' && c._clusterMembers.length > 2)) bridgeLeads++; };
const perm = (xs, n = xs.length) => { if (n === 1) return check(xs); for (let i = 0; i < n; i++) { perm(xs, n - 1); const j = n % 2 ? 0 : i; [xs[j], xs[n - 1]] = [xs[n - 1], xs[j]]; } };
perm(all.slice()); ok(fused === 0 && twice === 0 && leak === 0, `(a) all ${orders} orders: fused ${fused}, bridge not counted once ${twice}, meeting outlet inside the sale ${leak}`); ok(bridgeLeads === 0, `(a) the two-event headline never leads a cluster (${bridgeLeads})`);
globalThis.window = { __dbg: {} }; const cs = clusterStories([both, ...sale, ...meet]); console.log('    ', cs.map(c => `${c._clusterSize}× ${c.title}`).join(' | ')); console.log('     clusterSplits', JSON.stringify(window.__dbg.clusterSplits)); ok(window.__dbg.clusterSplits[0].bridge === both.title && window.__dbg.clusterSplits[0].into.length === 2, '(a) the report names the bridge and both leads');
// (b) an obituary entry and an entry led by a listicle that holds obituaries
const E = (heads, n, off) => { const members = Array.from({ length: n }, (_, i) => S(heads[i % heads.length], (off + i) % O.length)); return { title: heads[0], cat: 'general', members }; };
const obit = E(['Marlow Quist, tough-guy movie star and prize-winning director, dies at 96', 'Marlow Quist, prize-winning director and movie star, dies at 96'], 6, 0);
const filler = Array.from({ length: 13 }, (_, i) => `Marlow Quist westerns to stream: part ${i + 1} ${'abcdefghijklm'[i]}xyz`);
const list = E(["Marlow Quist's top 3 Western TV roles", 'Marlow Quist, movie icon, dies at 96', 'Hollywood icon Marlow Quist dead at 96'], 9, 3);
const late = { ...list, members: [S(list.title, 7), ...filler.map((t, i) => S(t, (i + 2) % O.length)), S('Hollywood icon Marlow Quist dead at 96', 11)] };
for (const [a, b, n] of [[obit, list, 'listicle second'], [list, obit, 'listicle first'], [obit, late, 'the obituary is member 15 of 15']]) {
  const g = joinEntries([a, b]), st = settle([a, b]); ok(g.length === 1 && /^death:marlow-quist/.test(g[0].via[0]), `(b) ${n}: one entry [${g.map(x => x.via)}]`);
  ok(/dies at 96|dead at 96/.test(st.lead.title) && familySet(st.members).size === new Set([...a.members, ...b.members].map(m => m.source)).size, `(b) ${n}: ${familySet(st.members).size} outlets, led by "${st.lead.title}"`);
}
// (c) two people who died the same day; a story that only mentions a dead person
const other = E(['Ilsa Verane, jazz singer and bandleader, dies at 84', 'Ilsa Verane, bandleader and jazz singer, dies at 84'], 6, 4);
ok(sameEntry(obit, other) === null && joinEntries([obit, other]).length === 2, '(c) two people who died the same day stay two');
ok(joinEntries([obit, E(['Marlow Quist estate sues studio over unpaid royalties', 'Studio sued by Marlow Quist estate over royalties'], 5, 8)]).length === 2, '(c) a lawsuit that names the dead person stays apart');
ok(joinEntries([obit, E(['Festival opens with a nod to Marlow Quist', 'Film festival opens in Harlan'], 5, 8)]).length === 2, '(c) a festival that mentions the dead person stays apart');
// (d) "anti" is a prefix, not evidence
const x = { title: 'Columbia suspends anti-Israel student group', cat: 'general' }, y = { title: 'What to Know About the Anti-Government Protests in Israel', cat: 'general' };
ok(linkVia(x, y) === null, `(d) anti + israel: ${JSON.stringify(linkVia(x, y))}`);
ok(clusterStories([S(x.title, 0), S(y.title, 1)]).length === 2, '(d) … nor in one cluster');
// listicle shapes; numbers in hard news stay news
for (const t of ["Marlow Quist's top 3 Western TV roles", 'Marlow Quist’s 10 best movies', "Quist's 5 greatest moments", 'Boston Rovers’ top 10 moments of the year']) ok(softForm(t) === 'listicle', `listicle: ${t}`);
for (const t of ['Top 3 officials resign', "Mayor's top 3 aides resign", "Velmont's top 2 officials charged with fraud", "Oskarin's 10 days of talks end without a deal", "Harlan's 3 bridges closed after flood"]) ok(softForm(t) === null, `news: ${t}`);
console.log(fail ? `\nFAIL (${fail})` : '\nONE STORY R96: ALL PASS'); process.exit(fail ? 1 : 0);
