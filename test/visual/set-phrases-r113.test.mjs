// R113 — a holiday or a set phrase never joins two stories. Node only.
import { sameStory, clusterStories } from '../../src/modules/clustering/index.js';
import { linkVia } from '../../src/modules/top-stories/event.js';
import { sameEntry } from '../../src/modules/top-stories/entries.js';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const now = Date.now(), it = (title, i = 0, cat = 'general') => ({ title, link: `https://x/${title.length}/${i}`, source: ['CNN', 'BBC', 'Reuters', 'NPR'][i % 4], cat, pubDate: new Date(now - i * 6e5).toISOString() });
const via = (a, b) => linkVia(it(a), it(b, 1));
const APART = [
  ['Christmas Eve storm brings flood threat to East Coast, blizzard conditions in Midwest', 'Urgent Christmas Eve spacewalk begins space station repair'],
  ['Christmas comes early for Trump as federal judge tosses lawsuit', "DOJ cites 'How the Grinch Stole Christmas' in filing to federal judge"],
  ['Wall Street Expects AMD Stock to Jump 30%', "Wall Street Keeps Cutting Nvidia's Price Target After Selloff"],
  ['How Much Upper-Middle-Class Retirees Have Saved', 'The Income Retirees Need to Be Middle Class'],
  ['White House defends tariff plan', 'White House tree lighting draws crowd'], ['Supreme Court hears water case', 'Supreme Court rejects appeal from governor'], ["New Year's Eve ball drop adds security", "New Year's Eve fire destroys Tolland hotel"], ['Thanksgiving Day parade ends early', 'Thanksgiving Day crash kills two in Tolland']];
for (const [a, b] of APART) ok(!sameStory(it(a), it(b, 1)) && !via(a, b) && clusterStories([it(a), it(b, 1)]).length === 2, `apart: ${a.slice(0, 44)} / ${b.slice(0, 44)} ${JSON.stringify(via(a, b))}`);
const TRUCE = ['Russia and Ukraine begin Christmas truce', 'Christmas truce between Russia and Ukraine takes effect', 'Ukraine, Russia Christmas truce holds in first hours'];
ok(sameStory(it(TRUCE[0]), it(TRUCE[1], 1)) || via(TRUCE[0], TRUCE[1]), 'the Christmas truce still joins on its other words'); ok(sameStory(it(TRUCE[1]), it(TRUCE[2], 1)) || via(TRUCE[1], TRUCE[2]), 'the third wording too');
ok(sameStory(it('White House fires budget chief Dana Petrov'), it('Budget chief Dana Petrov fired by White House', 1)), 'one White House event still joins on its own words');
// R109: an issue title that covers two events joins neither
const S = it('Evening Wire: Clint Eastwood Passes Away & Xmas Snowstorm Rages | 12.23.26'), E = it('Clint Eastwood dies at 96', 1), W = it('Xmas snowstorm rages across Midwest', 2);
ok(!sameStory(S, E) && !sameStory(S, W) && !via(S.title, E.title) && !via(S.title, W.title) && !sameEntry({ title: S.title, members: [S] }, { title: E.title, members: [E] }), 'a show title about two events links to neither');
console.log(`\nSET-PHRASES-R113 — ${fail} failure(s)`); process.exit(fail ? 1 : 0);
