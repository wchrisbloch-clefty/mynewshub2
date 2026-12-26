// R124 — one list, one truth: Home's box, the outlet behind Google News, empty descriptions, and no one-outlet story in
// Home's Top Stories while today's hard news that three carry is outside it. R125's search words too. Node only, invented names.
import { boxItems } from '../../src/modules/briefing/types.js';
import { outletOf, realDesc, cleanTitle } from '../../lib/titles.js';
import { parseFeed } from '../../api/feed.js';
import { outletFamily } from '../../src/modules/ranking/family.js';
import { rankHomeTop } from '../../src/modules/top-stories/select.js';
import { leadFirst } from '../../src/modules/importance/index.js';
import { named } from '../../src/modules/top-stories/entries.js';
import { searchWords, checkedWords } from '../../lib/x-search.js';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const now = Date.now(), ago = h => new Date(now - h * 36e5).toISOString();
// 1. the box
const it = (n, cat, rank) => ({ title: `Story ${n}`, link: `l${n}`, cat, rank }), items = [it(1, 'general', 1), it(2, 'general', 2), it(3, 'general', 4), it(4, 'sports', 0), it(5, 'sports', 3), it(6, 'business', 5), it(7, 'bloom', 6)];
const para = boxItems({ body: 'x', items, lines: ['l1', 'l2', 'l3', 'l5', 'l6'].map(link => ({ link, text: 't' })) }).map(a => a.link).join();
ok(para === 'l1,l2,l3,l5,l6', `with a paragraph: its stories, in its order (${para})`);
const list = boxItems({ body: '', items }); ok(list.map(a => a.link).join() === 'l4,l1,l2,l3,l6' && list.filter(a => a.cat === 'sports').length === 1, 'without one: the list, one sports story at most');
ok(boxItems({ body: 'x', items, lines: [{ link: 'l2' }, { link: 'l5' }] }).map(a => a.link).join() === 'l2,l5,l1,l3,l6', 'a short paragraph is filled up to five, still one sports story');
// 2. Google News is not an outlet
const TOP = { name: 'Google News — Top stories', url: 'https://news.google.com/rss?hl=en-US' }, SITE = { name: 'AP (Google News)', url: 'https://news.google.com/rss/search?q=when:1d%20site:apnews.com' };
const xml = `<rss><channel><item><title>Norvania shuts port after blast - DW.com</title><link>https://news.google.com/rss/articles/abc</link><description>&lt;a href="x"&gt;Norvania shuts port&lt;/a&gt;</description><pubDate>${new Date(now).toUTCString()}</pubDate><source url="https://www.dw.com">DW.com</source></item><item><title>Orvane backdoor found</title><link>https://ex.com/a</link><description>Comments</description><pubDate>${new Date(now).toUTCString()}</pubDate></item></channel></rss>`, got = parseFeed(xml);
ok(got[0].outlet === 'DW.com' && outletOf(got[0], TOP, TOP.name) === 'DW.com' && cleanTitle(got[0].title, 'DW.com') === 'Norvania shuts port after blast', 'the feed entry names the outlet, and its name leaves the headline');
ok(got[1].desc === '' && !('outlet' in got[1]), 'a description that is only "Comments" is empty');
ok(outletOf({ title: 'Norvania shuts port - Brimwell Times' }, TOP, TOP.name) === 'Brimwell Times' && outletOf({ title: 'Norvania shuts port' }, TOP, TOP.name) === 'Google News' && outletOf({ title: 'x', outlet: 'Other' }, SITE, 'AP News') === 'AP News', 'else the title names it, else "Google News"; a one-outlet search keeps its own name');
ok(outletFamily('Google News', 'Norvania shuts port') === null, 'Google News never counts as an outlet');
ok(named({ title: 'a', source: 'Google News' }, [{ title: 'a', source: 'Google News' }, { title: 'b', source: 'Reuters' }]).source === 'Reuters' && named({ title: 'a', source: 'Google News' }, []).source === 'Google News', 'a member with a name leads instead, when there is one');
ok(['https://ex.com/a', 'Article URL: https://ex.com/a Comments URL: https://news.ex.com/item?id=1 Points: 5 # Comments: 3', ' comments '].every(d => realDesc(d) === '') && ['Comments on the deal were scarce', 'Points of view differ', '3 dead in Norvania'].every(d => realDesc(d) === d), 'only links or "Comments" → empty; a sentence stays');
// 4. Home
const S = (key, title, clusterSize, importance, h = 2, cat = 'general') => ({ key, title, clusterSize, importance, pubDate: ago(h), cat, source: `Src ${key}` });
const pool = [S('a', 'Norvania Senate passes Kelland aid bill', 6, 90), S('b', 'Inside Marlowe Hall, a world apart', 1, 80), S('c', 'Orvane sits on its own reservoir', 1, 79), S('d', 'Brimwell police arrest port suspect in Tarvo', 3, 40), S('e', 'Kelland court blocks Marlowe tariff order', 3, 38, 20)];
ok(rankHomeTop(pool, { max: 3, now }).join() === 'a,b,d', `three outlets under twelve hours take a one-outlet story's place (${rankHomeTop(pool, { max: 3, now })}); the 20-hour one was not enough reason`);
ok(rankHomeTop(pool.filter(p => p.key !== 'd' && p.key !== 'e'), { max: 3, now }).join() === 'a,b,c', 'with nothing wider outside, one-outlet stories stay');
const chip = [S('x', 'House passes Kelland chip export bill', 1, 80), S('y', 'Senate clears chip export controls', 2, 60), S('z', 'Brimwell police arrest port suspect in Tarvo', 3, 40)]; ok(rankHomeTop(chip.map(p => ({ ...p })), { max: 2, now }).includes('x'), 'a one-outlet piece of an event others carry too is not a one-outlet story: it stays');
const r = (t, importance, outlets, h) => ({ title: t, importance, _impParts: { outlets }, pubDate: ago(h) }), pair = () => [r('Norvania Senate passes aid bill', 50, 4, 9), r('Kelland bank cuts rates by surprise', 80, 1, 1)];
ok(leadFirst(pair(), now, { home: true })[0].importance === 50 && leadFirst(pair(), now)[0].importance === 80, 'on Home a one-outlet market story does not pass one that many carry; elsewhere it still may');
// R125
const W = [["Storms continue to disrupt travel as the holidays provide no break from winter's grasp", 'winter storm travel'], ['Stampede at Christmas charity event in Norvania leaves at least 19 dead', 'Norvania stampede'], ['Devlin Faces $50MM Court Order in Wastewater Row', 'Devlin wastewater'], ['Norvania says object it shot down was likely to have been a Russian cruise missile', 'Norvania Russian missile']];
for (const [h, w] of W) ok(searchWords(h).join(' ') === w, `"${h}" → ${searchWords(h).join(' ')}`);
ok(checkedWords('Norvania stampede', W[1][0]).length === 2 && !checkedWords('Norvania secret plan', W[1][0]).length && !checkedWords('Norvania', W[1][0]).length && !checkedWords('', W[1][0]).length, "the editor's words are used only when every one is in the headline");
for (const [h, w] of [['Crowd crush kills 19 in Norvania after false report of a food handout', 'Norvania stampede'], ['Crowd Crush Kills 19 in Norvania', 'Norvania stampede']]) ok(searchWords(h).join(' ') === w, `R125, after the live check: ${h} → ${searchWords(h).join(' ')}`);
console.log(`\nONE-LIST-R124 — ${fail} failure(s)`); process.exit(fail ? 1 : 0);
