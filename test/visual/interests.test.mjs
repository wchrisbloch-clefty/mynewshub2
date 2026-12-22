// AJ3: Interests model — adapter round-trip over existing stores, weight cycling, mute logic, boost
// cap, suggestion threshold, and backwards-compat with an OLD saved profile (no data lost).
import { getInterests, setMeta, cycleMeta, interestBoost, suggestFromHistory, interestId } from '../../src/modules/interests/model.js';

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };

// ── adapter: union existing stores, no loss ──
{
  const list = getInterests({
    myTopics: ['Energy', 'LNG'],
    teams: [{ team: 'Houston Texans', league: 'NFL' }],
    sources: [{ name: 'Reuters' }],
    voices: [{ name: 'Daniel Yergin' }],
    places: ['Bellaire'],
    meta: {},
  });
  ok(list.length === 6, `unions all stores (got ${list.length})`);
  ok(list.find((i) => i.type === 'team' && i.label === 'Houston Texans'), 'team adapted');
  ok(list.every((i) => i.weight === 'follow' && !i.muted), 'defaults: follow, not muted');
}

// ── backwards-compat: an OLD profile (plain string topics) still reads, meta for unknown ids ignored ──
{
  const list = getInterests({ myTopics: ['Oil', 'Gas'], meta: { 'topic:oil': { weight: 'love' }, 'topic:ghost': { muted: true } } });
  ok(list.length === 2 && list.find((i) => i.label === 'Oil').weight === 'love', 'old string topics + meta applied');
  ok(!list.find((i) => i.label === 'ghost'), 'meta for a non-existent interest is ignored (no phantom)');
  const m = getInterests({ myTopics: ['Oil'], meta: { 'topic:tariffs': { muted: true, adhoc: true } } });
  ok(m.length === 2 && m[1].muted && m[1].type === 'topic', 'R49 H4: a topic muted from a row counts even if it was never followed');
}

// ── weight cycle: Follow → Love → Mute → Follow ──
{
  let meta = {};
  const id = interestId('topic', 'Energy');
  meta = cycleMeta(meta, id); ok(meta[id].weight === 'love', 'Follow → Love');
  meta = cycleMeta(meta, id); ok(meta[id].muted === true && (meta[id].weight === undefined || meta[id].weight === 'follow'), 'Love → Mute (weight back to default follow)');
  meta = cycleMeta(meta, id); ok(!meta[id] || (!meta[id].muted && meta[id].weight !== 'love'), 'Mute → Follow (meta pruned to default)');
}
// ── setMeta prunes defaults (small map) ──
ok(Object.keys(setMeta({}, 'topic:x', { weight: 'follow' })).length === 0, 'setMeta prunes a default-weight entry');
ok(setMeta({}, 'topic:x', { alert: true })['topic:x'].alert === true, 'setMeta keeps a non-default (alert)');

// ── boost cap + Love 1.5x + mute ──
{
  const it = (label, weight, muted) => ({ id: interestId('topic', label), type: 'topic', label, weight: weight || 'follow', muted: !!muted });
  const interests = [it('energy', 'love'), it('texas'), it('grid'), it('lng')];
  const story = { title: 'Texas grid strained as LNG and energy demand surge', desc: '' };
  const r = interestBoost(story, interests);
  ok(r.boost === 2, `boost capped at +2 (got ${r.boost}; love energy 1.5 + 3 follows would be 4.5 uncapped)`);
  ok(r.matched.length >= 3, 'reports matched labels');
  // muted interest sinks the story unless hard news
  const muteInterests = [it('crypto', 'follow', true)];
  const cryptoStory = { title: 'Crypto token rallies on exchange listing', desc: '' };
  ok(interestBoost(cryptoStory, muteInterests).boost === -100, 'muted match → hard downrank');
  ok(interestBoost(cryptoStory, muteInterests, { hardNews: true }).muted === false, 'Breaking-class (hardNews) is never muted');
}

// ── suggestions: entity hit >= threshold, minus already-followed ──
{
  const history = [
    { entity: 'OpenAI' }, { entity: 'OpenAI' }, { entity: 'OpenAI' },  // 3 → suggest
    { entity: 'Nvidia' }, { entity: 'Nvidia' },                        // 2 → below threshold
    { entity: 'Energy' }, { entity: 'Energy' }, { entity: 'Energy' },  // 3 but already followed
  ];
  const interests = [{ id: interestId('topic', 'Energy'), type: 'topic', label: 'Energy', weight: 'follow' }];
  const sug = suggestFromHistory(history, interests, { threshold: 3 });
  ok(sug.length === 1 && sug[0].label === 'OpenAI' && sug[0].count === 3, 'suggests OpenAI (3 hits), not Nvidia (2) or Energy (followed)');
}

console.log(`\nINTERESTS — ${fail} failures, ${pass} passed`);
console.log(fail === 0 ? 'ALL PASS' : 'FAILURES ABOVE');
process.exit(fail ? 1 : 0);
