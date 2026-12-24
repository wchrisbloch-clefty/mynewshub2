// R79 — galleries and listicles do not lead (node; invented stories, plus the shape CB saw on Dec 22).
// R83 changed two expectations: `why` names the breadth first, and a gallery of a death story is now INSIDE that story (merged-into).
import { formatOf, sharesName, pickHero } from './index.js';
import { buildThreads } from '../threads/index.js';
let fail = 0; const ok = (c, m) => { if (!c) fail++; console.log((c ? 'PASS ' : 'FAIL ') + m); };
for (const [t, k] of [["In pictures: Clint Eastwood's life on screen and off", 'gallery'], ['Photos: Storm damage across the coast', 'gallery'], ['Gallery: the parade', 'gallery'], ['A city under snow, in photos', 'gallery'], ['25 photos from the launch', 'gallery'], ['Watch: Rocket lifts off', 'video'], ['Quiz: How well do you know 2026?', 'quiz'], ['Quiz of the week', 'quiz'], ['Best movies of 2026', 'listicle'], ['The 10 best gifts for runners', 'listicle'], ['Every Eastwood western, ranked', 'listicle'], ['Live updates: Iran', 'live'], ['Live updates', 'live']]) ok(formatOf(t) === k, `${k}: ${t}`);
for (const t of ['Clint Eastwood dies at 96', 'Live updates: Senate passes chip bill after all-night vote', 'Storm Watch: Houston braces for flooding', 'Quiz show host Pat Example dies', 'Best Buy to close 40 stores', 'Top general resigns', 'Photo of missing teen released by police', 'Texas ranked first for new jobs', 'Police watch gang members', '3 killed in highway crash']) ok(formatOf(t) === null, `news: ${t}`);
ok(sharesName("In pictures: Clint Eastwood's life on screen and off", 'Clint Eastwood dies at 96') && !sharesName('In pictures: Red Cross at work', 'Clint Eastwood dies at 96'), 'the gallery and the news story share a full name');
const now = Date.now(), at = h => new Date(now - h * 3600e3).toISOString();
const OUT = ['Reuters', 'Associated Press', 'BBC News', 'CNN', 'NBC News', 'CBS News', 'ABC News', 'NPR', 'Fox News', 'The Guardian', 'Washington Post', 'New York Times'];
const S = (title, n, h = 1, more = {}) => ({ title, source: OUT[0], link: `https://ex.com/${title.length}-${n}`, pubDate: at(h), cat: 'general', img: 'https://i.example.com/a.jpg', _clusterMembers: OUT.slice(0, n).map((source, i) => ({ title: more.titles ? more.titles[i % more.titles.length] : title, source, link: `https://ex.com/${title.length}-${n}-${i}`, pubDate: at(h), cat: 'general' })), ...more });
const o = { storyKey: a => a.title.toLowerCase(), usableImage: u => !!u, now };
const gal = "In pictures: Clint Eastwood's life on screen and off";
const pick = items => pickHero(items, { now, cat: 'general' }, o);
let r = pick([S(gal, 12, 0.2), S('Clint Eastwood dies at 96, family says', 11, 5), S('Senate passes budget', 3, 2)]);
ok(/dies at 96/.test(r.hero.title) && r.skipped.length === 1 && /^format:gallery, merged-into:Clint Eastwood dies at 96/.test(r.skipped[0].reason), `gallery 12 outlets, news 11 → "${r.hero.title}" (${r.skipped[0].reason})`);
ok(r.hero._gallery && r.hero._gallery.title === gal, 'the gallery is attached to the lead as a related link');
r = pick([S(gal, 12)]); ok(r.hero.title === gal && !r.skipped.length && /no news story/.test(r.why), `only the gallery exists → it may lead (${r.why})`);
r = pick([S(gal, 12), S('Small town fair opens', 2, 3)]); ok(/fair opens/.test(r.hero.title), 'R109: any news story leads over a gallery, however wide the gallery is');
r = pick([S(gal, 12, 1, { titles: [gal, 'Clint Eastwood dies at 96'] })]); ok(r.hero.title === 'Clint Eastwood dies at 96' && r.hero._gallery.title === gal && r.hero._clusterMembers.length >= 12, 'a gallery inside a news story: the news headline leads, same outlets');
r = pick([S('Senate passes budget', 9, 1), S(gal, 4, 1)]); ok(/Senate/.test(r.hero.title) && !r.skipped.length && /^9 outlets covering · top importance/.test(r.why), `news already first → nothing changes (${r.why})`);
const keyOf = a => a.title.toLowerCase(), th = buildThreads([S('Clint Eastwood dies at 96', 11)], [S(gal, 2)], { keyOf }); ok(th.related.get('clint eastwood dies at 96')[0].title === gal && th.hiddenKeys.has(gal.toLowerCase()), 'the gallery is a related link under the story, not a second row');
console.log(fail ? `\nFAIL (${fail})` : '\nFORMATS R79: ALL PASS'); process.exit(fail ? 1 : 0);
