// AV.2 A3 — pure characterization of the page ASSEMBLY (composeLayout + storyKeysOf) and the For Me
// selector. Precedence hero → secondary → Top Headlines → For Me → Also Moving → Moves → Latest: a story
// placed by an earlier surface (by rep key, cluster member or same-title copy) is dropped later.
import { composeLayout, storyKeysOf } from '../../src/modules/compose/composePage.js';
import { selectForMe } from '../../src/modules/interests/forMe.js';

let fail = 0; const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };
const key = a => a.link;
const now = Date.parse('2026-12-12T20:00:00Z');
const iso = m => new Date(now - m * 60000).toISOString();
const it = (id, title, m = 30, extra = {}) => ({ link: `https://ex.com/${id}`, title, source: 'Src ' + id, pubDate: iso(m), ...extra });

// Dec-12 shaped set: the Jaguars and Sewell stories each exist as several outlets' copies.
const jagESPN = it('jag-espn', 'Jaguars rule out Parker Washington; J.K. Dobbins to play');
const jagCBS = it('jag-cbs', 'Jaguars rule out Parker Washington; J.K. Dobbins to play');
const jagRep = { ...jagESPN, _clusterMembers: [jagESPN, jagCBS] };
const sewellA = it('sew-a', 'Lions place Penei Sewell on injured reserve with knee sprain');
const sewellB = it('sew-b', 'Lions place Penei Sewell on injured reserve with knee sprain');
const sewellRep = { ...sewellA, _dups: [sewellB] };
const hero = it('hero', 'Texans star Nico Collins ruled out with torn ACL');
const other = [1, 2, 3, 4, 5].map(i => it('o' + i, `Other story number ${i}`));

ok(storyKeysOf(jagRep, key).sort().join() === ['https://ex.com/jag-cbs', 'https://ex.com/jag-espn'].join(), 'storyKeysOf: rep + cluster members');
ok(storyKeysOf(sewellRep, key).length === 2, 'storyKeysOf: rep + same-title _dups copy');

const ks = a => storyKeysOf(a, key);
const L = composeLayout([
  { id: 'topStories', rows: [hero], keysOf: ks, keep: true },
  { id: 'topHeadlines', rows: [{ key: jagCBS.link, memberKeys: [jagCBS.link, jagESPN.link] }], keysOf: r => r.memberKeys, keep: true },
  { id: 'forMe', rows: [{ item: sewellRep, because: 'Lions' }, { item: jagRep, because: 'Jaguars' }], keysOf: r => ks(r.item) },
  { id: 'alsoMoving', rows: [{ item: sewellB, why: '2 outlets' }, { item: other[0], why: 'Trending' }], keysOf: r => ks(r.item) },
  { id: 'moves', rows: [sewellA, jagESPN, other[1]], keysOf: ks },
  { id: 'latest', rows: [hero, jagRep, sewellRep, ...other], keysOf: ks },
]);
const ids = rows => rows.map(r => (r.item || r).link || r.key);
ok(L.slots.topStories.length === 1, 'Top Stories keeps the hero');
ok(ids(L.slots.forMe).join() === sewellA.link, 'For Me keeps Sewell, drops the Jaguars story Top Headlines placed (other outlet copy)');
ok(ids(L.slots.alsoMoving).join() === other[0].link, 'Also Moving drops the Sewell copy For Me placed');
ok(ids(L.slots.moves).join() === other[1].link, 'Moves drops Sewell + Jaguars (placed above)');
ok(ids(L.slots.latest).join() === other.slice(2).map(o => o.link).join(), 'Latest is the remainder only (no hero / Jaguars / Sewell / placed others)');
// No key placed twice across every slot.
const all = Object.values(L.slots).flat().flatMap(r => r.memberKeys || ks(r.item || r));
ok(all.length === new Set(all).size, `0 duplicate keys across main + rail (${all.length} keys)`);
ok(L.dropped.length === 9, `dropped list records every trimmed row (${L.dropped.length})`);

// For Me: followed topics, <=5, fresh <=72h, "because", muted never surfaces, extraMatch (teams).
const pool = [
  it('f1', 'Fed signals pause as inflation cools'), it('f2', 'Texas grid braces for winter storm'),
  it('f3', 'Old Fed story from last week', 60 * 24 * 5), it('f4', 'Celebrity gossip roundup'),
  it('f5', 'Fed minutes show split'), it('f6', 'Fed chair testifies'), it('f7', 'Fed balance sheet'), it('f8', 'Fed nominee hearing'),
  it('f9', 'Astros sign closer to two-year deal'),
];
const fm = selectForMe(pool, { interests: [{ label: 'Fed', term: 'fed', kind: 'topic' }, { label: 'gossip', term: 'gossip', kind: 'topic', muted: true }], storyKey: key, now, extraMatch: a => /Astros/.test(a.title) ? 'Astros' : null });
ok(fm.length <= 5, `For Me ≤5 rows (${fm.length})`);
ok(!fm.some(r => r.item.link.endsWith('f3')), 'For Me drops a story older than 72 h');
ok(!fm.some(r => /gossip/i.test(r.item.title)), 'For Me never surfaces a muted interest');
ok(fm.every(r => r.because), 'every For Me row carries its "because you follow X"');
const fmTeams = selectForMe([pool[8]], { interests: [], storyKey: key, now, extraMatch: a => /Astros/.test(a.title) ? 'Astros' : null });
ok(fmTeams.length === 1 && fmTeams[0].because === 'Astros', 'For Me includes followed-team stories (Sports)');
ok(selectForMe(pool, { interests: [], storyKey: key, now }).length === 0, 'no follows → For Me empty (module hides)');

console.log(fail ? `\nCOMPOSE-LAYOUT-A3: ${fail} FAIL` : '\nCOMPOSE-LAYOUT-A3: ALL PASS');
process.exit(fail ? 1 : 0);
