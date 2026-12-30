// Round 15 follow-up: what the live check of 25 December found. Talk threads are forum posts; a title that says nothing
// happened does not lead; fantasy, betting, outfits and all-time rankings are never briefing stories; Full day's paragraph
// takes the best-ranked stories with one Sports line at most. Invented names, node only.
import { softForm } from '../../src/modules/top-stories/entries.js';
import * as imp from '../../src/modules/importance/index.js';
import { notAStory } from '../../src/modules/briefing/fiveThings.js';
import { aiItems } from '../../src/modules/briefing/types.js';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
for (const t of ['NFL Week 16 Christmas Day Games discussion', 'Christmas Day Live Game Thread and Discussion', 'Post-game thread', 'Harbor Hawks at Mill City Giants thread', 'Game Thread: Hawks vs Giants', 'NFL Christmas tripleheader live discussion, game chat']) ok(softForm(t) === 'forum', `forum: ${t}`);
for (const t of ['House panel opens discussion on Medicaid cuts', 'Senators hold open discussion on housing', 'Police find new thread in cold case', 'Orvane shares climb as talks stay under discussion']) ok(!softForm(t), `news: ${t}`);
const now = Date.now(), row = (title, importance, outlets = 1, h = 1) => ({ title, importance, source: 'S', pubDate: new Date(now - h * 36e5).toISOString(), _impParts: { outlets }, _members: [{ title, source: 'S', pubDate: new Date(now - h * 36e5).toISOString() }] });
const lead = rows => imp.leadFirst(imp.newsFirst(rows, now), now);
const LADDER = "Brimwell's Agent Autonomy Ladder", TALKS = 'Orvane in talks with Marlowe over data centers', r = lead([row(LADDER, 60), row(TALKS, 40)]);
ok(r[0].title === TALKS && r.some(x => x.title === LADDER), 'a label does not lead over a story, and is not hidden');
ok(lead([row(LADDER, 60, 3), row(TALKS, 40)])[0].title === LADDER, 'three outlets carry it: it may lead'); ok(lead([row(LADDER, 60), row('The Brimwell Papers', 40)])[0].title === LADDER, 'no story on the page: the best label leads');
for (const t of ["Orvane's Third Crash", "Orvane's IPO Filing", 'Marlowe Taps Agen as New Chief', 'Storm Lashes Northeast', 'Kelland Has Its Moment']) ok(lead([row(t, 60), row(TALKS, 40)])[0].title === t, `may lead: ${t}`);
const NOT = ['NFL Week 16 Fantasy Football Cash Game Plays Featuring Two Quarterbacks', 'NBA Christmas Day: Two stars headline top arrivals', 'Former star reveals who is 3rd greatest player ever on his all-time list', 'Ranking the best Christmas games of all time', 'Hawks vs. Giants odds, picks, prediction', 'Week 16 best bets: Hawks will deliver touchdowns', 'Week 16 NFL highlights: Best plays, moments, touchdowns'];
for (const t of NOT) ok(notAStory(t, 5), `never a briefing story: ${t}`);
for (const t of ['Senate passes sports betting bill', 'Tourist arrivals in Kelland hit record', 'Oil climbs to all-time high', 'State files lawsuit over daily fantasy sports contests', 'Prediction market odds of minister leaving fall after hearing', 'Marlowe passes legend on all-time scoring list', 'NFL report highlights injury risk on turf']) ok(!notAStory(t, 5), `stays: ${t}`);
const S = (title, cat, rank) => ({ title, cat, rank, link: title, source: 'Harbor Times', desc: 'The mayor of Kelland spoke about it on Tuesday morning at the harbor.' /* R153: only stories with a description are asked about */ }), items = [S('Marlowe signs chip bill', 'general', 0), S('Storm cuts power to thousands', 'general', 1), S('Aurelio calls for peace', 'general', 3), S('Kelland reopens border', 'general', 5), S('Norvania says object was a missile', 'general', 6), S('Hawks beat Giants in overtime', 'sports', 2), S('Giants sign new coach', 'sports', 4), S('Orvane buys rival', 'business', 7), S('Bank cuts rates', 'business', 8)];
const got = aiItems('full', { items }).map(a => a.title); ok(got.length === 6 && got.includes('Norvania says object was a missile') && !got.includes('Giants sign new coach') && !got.includes('Bank cuts rates') && got.includes('Hawks beat Giants in overtime'), `Full day: six best-ranked, one Sports: ${got.length}`);
ok(aiItems('industry', { items: items.filter(a => a.cat === 'sports') }).length === 2, 'Industry with Sports picked keeps its Sports');
console.log(`\nLIVE-FAULTS-R15B — ${fail} failure(s)`); process.exit(fail ? 1 : 0);
