// R178 — one story is one story, and only then. Pure. Fails on e7bd8b0.
import * as F from './jan1.mjs';
const { get, ok, end } = await F.load(), { sameStoryStrong, clusterStories } = await get('src/modules/clustering/index.js'), { linkVia } = await get('src/modules/top-stories/event.js');
let k = 0; const a = (title, source, min = 60, cat = 'popculture') => ({ title, source, cat, desc: '', link: `p${++k}`, pubDate: new Date(F.MORNING - min * 6e4).toISOString() });
const one = (x, y, cat) => { const A = a(x, 'Variety', 60, cat), B = a(y, 'Billboard', 35, cat); return { both: sameStoryStrong(A, B) && sameStoryStrong(B, A), any: sameStoryStrong(A, B) || sameStoryStrong(B, A) || !!linkVia(A, B) || !!linkVia(B, A), cl: clusterStories([A, B]).length === 1 }; };
const NOT = [[F.LANA, F.LAINEY], [F.RAYE, F.TAYLOR], [F.ANDY, F.COOPER],
  ['Drake Announces New Album for March', 'Adele Announces New Album for March'], ['Billie Eilish Performs on Christmas Special', 'Bruno Mars Performs on Christmas Special']]; // the last two: invented
for (const [x, y] of NOT) { const r = one(x, y); ok(!r.any && !r.cl, `not one: ${x.slice(0, 50)} | ${y.slice(0, 50)}`); }
{ const r = one(F.RUSSIA, F.KYIV, 'general'); ok(r.both && r.cl, 'one: the six killed in the new year ceasefire'); }
{ const r = one(F.RUSSIA, 'Russian attacks kill nine in Ukraine during new year ceasefire, Kyiv says', 'general'); ok(!r.cl || r.any, 'another number is not pulled in by this rule'); const q = one(F.RUSSIA, 'Israeli strikes kill six in Gaza during new year ceasefire', 'general'); ok(!q.any, 'the same number somewhere else is another story'); }
for (const [x, y] of [[F.KEYS, 'Alicia Keys returning to host 2027 Grammy Awards'], [F.LOUIE, 'Louie Pérez of Los Lobos dead at 73'], ['Lana Del Rey Announces Two New Albums for 2027', F.LANA]]) ok(one(x, y).both, `still one: ${x.slice(0, 60)}`); // second headlines: invented
end('ONESTORY-R178');
