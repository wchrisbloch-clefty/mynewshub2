// ADD-7.1: entity+event clustering must collapse the real Dec-2 duplicate stories into one cluster.
import { strongEntityMatch, breakingKey, eventClass, entityTokens } from '../../src/modules/clustering/entity.js';

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const NOW = Date.UTC(2026, 11, 2, 3, 0, 0);
const t = (title, agoH = 1) => ({ title, pubDate: new Date(NOW - agoH * 3600e3).toISOString() });

// Group a list by strongEntityMatch (greedy union) → number of clusters.
function clusters(list) {
  const reps = [];
  for (const a of list) { const hit = reps.find(r => strongEntityMatch(r, a)); if (!hit) reps.push(a); }
  return reps.length;
}

// Warren Buffett — 5 titles → ONE cluster
const buffett = [
  t('Warren Buffett dies at 96'),
  t('Billionaire Investor, Berkshire Hathaway CEO Warren Buffett Dead at 96', 2),
  t('Warren Buffett, legendary investor and philanthropist, dies at 96'),
  t("Warren Buffett, Berkshire Hathaway's 'Oracle of Omaha', dies at 96"),
  t('Warren Buffett Wanted To Be Remembered As A Teacher', 3),
];
ok(clusters(buffett) === 1, `Buffett 5 titles → 1 cluster (got ${clusters(buffett)})`);

// John Wayne airport — 3 titles → ONE
const wayne = [
  t('California officials vote to strip John Wayne\'s name from airport'),
  t('John Wayne\'s name stripped from California airport over actor\'s racial comments'),
  t('John Wayne\'s name stripped from California airport over racist remarks'),
];
ok(clusters(wayne) === 1, `John Wayne 3 titles → 1 cluster (got ${clusters(wayne)})`);

// Energy permitting bill — 3 titles → ONE (entities differ; shared event "passes" + topic tokens)
const energy = [
  t('Trump scores major bipartisan win as Congress passes sweeping energy and jobs bill'),
  t('House passes BAJA permitting bill sought by energy, tech sectors'),
  t('US House passes landmark energy permitting bill'),
];
ok(clusters(energy) === 1, `Energy permitting bill 3 titles → 1 cluster (got ${clusters(energy)})`);

// Jensen Huang testimony — the core testimony items → ONE (CA AG probe may be separate)
const huang = [
  t('Jensen Huang testifies to Congress about chip exports'),
  t('Nvidia CEO Jensen Huang: "willful blindness" claim in testimony'),
  t('Jensen Huang Doesn\'t Think He Revealed Secrets in testimony'),
];
ok(clusters(huang) === 1, `Huang testimony 3 titles → 1 cluster (got ${clusters(huang)})`);

// NEGATIVE: two different same-verb stories must NOT merge
ok(!strongEntityMatch(t('Senate passes defense budget'), t('House passes farm subsidy bill')), 'different bills do NOT merge');
ok(!strongEntityMatch(t('Michael Caine dies at 91'), t('Warren Buffett dies at 96')), 'different people (both die) do NOT merge');

// 12h window: same entity but > 12h apart → not one event
ok(!strongEntityMatch(t('Warren Buffett dies at 96', 1), t('Warren Buffett dies at 96', 20)), 'same story > 12h apart not merged');

// breakingKey + eventClass sanity
ok(breakingKey({ title: 'Warren Buffett dies at 96' }) === breakingKey({ title: 'Warren Buffett, Oracle of Omaha, dead at 96' }), 'breakingKey matches Buffett death across wording');
ok(eventClass('House passes energy bill') === 'pass' && eventClass('John Wayne name stripped') === 'strip', 'eventClass tags');
ok(entityTokens('Warren Buffett Wanted To Be Remembered As A Teacher').has('buffett') && !entityTokens('Warren Buffett Wanted To Be Remembered As A Teacher').has('wanted'), 'entityTokens filters title-case common words');

console.log(`\nCLUSTER-V2 — ${fail} failures, ${pass} passed`);
console.log(fail === 0 ? 'ALL PASS' : 'FAILURES ABOVE');
process.exit(fail ? 1 : 0);
