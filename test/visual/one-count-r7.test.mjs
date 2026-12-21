// R7 — one count, one source of truth. Booth: the Home hero showed "5 sources", "4 OUTLETS COVERING"
// and "2 outlets · Full coverage" on ONE card. Member titles RECONSTRUCTED (report carries rep + sources).
import { storyBreadth, whyItMatters } from '../../src/modules/importance/index.js';
import { otherOutlets } from '../../src/modules/coverage-stack/select.js';
import { mergeSameEvent } from '../../src/modules/top-stories/event.js';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const t = new Date(Date.now() - 40 * 60e3).toISOString();
const T = 'Lake Ontario shoreline communities brace for record flooding as levels rise';
const M = (source, cat, title = T) => ({ source, cat, title, pubDate: t, link: `https://${source.replace(/\W/g, '')}.example/x` });
const hero = { ...M('Reuters', 'general'),
  // the ORIGINAL cluster (what CoverageStack used to read): two distinct strings
  _clusterMembers: [M('Reuters', 'general'), M('CNN', 'general')],
  // the merged Top Stories members (what "N sources" used to read): 5 families incl. a cross-lane one
  _members: [M('Reuters', 'general'), M('CNN', 'general'), M('AP News', 'general', 'Lake Ontario flooding: residents brace as water levels rise to record'),
    M('CBS News', 'general', 'Record Lake Ontario water levels threaten shoreline homes'), M('ESPN', 'sports', 'Bills practice moved indoors as Lake Ontario flooding nears stadium')] };
const b = storyBreadth(hero);
const parts = { breadth: 30, category: 10, hub: 0, market: 0, velocity: 0, outlets: 5 }; // the stale second count
const L1 = `${b.n} sources`;
const L2 = whyItMatters({ ...parts, outlets: b.n });
const L3 = `${otherOutlets(hero, { breadth: b }).distinct} outlets · Full coverage`;
const nums = [L1, L2, L3].map(s => Number((s.match(/\d+/) || [])[0]));
console.log('  labels:', L1, '|', L2, '|', L3, '| families:', b.families.join(', '));
ok(nums.every(n => n === b.n), `three labels, identical numbers (${nums.join('/')})`);
ok(!b.families.includes('ESPN'), 'cross-lane member (ESPN on a hard-news story) is not breadth');
ok(b.n === 4, `breadth = same-lane outlet families (${b.n})`);
const others = otherOutlets(hero, { breadth: b }).others.map(o => o.source);
ok(others.length === b.n - 1 && !others.includes('ESPN'), `coverage stack lists only counted families (${others.join(', ')})`);
ok(storyBreadth({ title: 'Lone post', source: 'Houston Chronicle', cat: 'general' }).n === 1, 'a lone story is 1 outlet');
// mergedEvents audit trail
const g = mergeSameEvent([
  { key: 'a', title: 'Senate Banking grills Lutnick over Nvidia chip export bills', pubDate: t, members: [] },
  { key: 'b', title: 'Kennedy presses Lutnick on chip export loopholes', pubDate: t, members: [] },
]).find(x => x.keys.length === 2);
ok(g && g.links.length === 1 && g.links[0].entity === 'lutnick' && /^(words:\w+\+\w+|entity:\w+\+event:[\w-]+|entity:\w+\+word:\w+|url:same\+member)$/.test(g.links[0].via) /* R14: every via is a pair */, `merge records entity + via (${g && JSON.stringify(g.links[0])})`);
console.log(fail ? `\nFAIL (${fail})` : '\nR7 ONE COUNT: ALL PASS'); process.exit(fail ? 1 : 0);
