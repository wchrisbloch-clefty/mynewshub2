# Batch BU: Health, AI & Tech and Pop Culture carry real news (Round 27, R174 to R180)

All times are Central (CT), read from the clock. Start: **Friday, January 1, 2027, 9:14 am**, from `e7bd8b0`; main had not moved. The live feeds cannot be reached from here (checked at 9:36 am), so the headlines the booth read at 8:57 to 9:11 am were used. Merge and production times stand in the pull request and in the closing message.

## Units
"Before" is the same browser test on `e7bd8b0`. Each unit also has checks without a browser.

| unit | label | proof |
|---|---|---|
| R174 Real news feeds | DONE | Nine feeds, added once and only added. Tested: a saved list, one with two feeds removed and one off, a synced account, a new device. Podcasts take no news place. `newspages-r174`: 35 failures before, 0 now. `feeds-r174`: 11 before, 0 now |
| R175 A search result earns its place | DONE | None of section 4's junk stands in a news place. Four search words of the app's own per page. 50 failures before, 0 now |
| R176 News leads | DONE | The squid, the trailer and Dracula are in Latest only. Health's button appears. 110 failures before, 0 now |
| R177 The chips too | DONE | Same rules under every chip, and none is empty because of it. 45 failures before, 0 now |
| R178 One story is one story | DONE | The three wrong pairs are apart, the ceasefire pair is one. No real story of three or more outlets falls apart. 10 failures before, 0 now. `onestory-r178`: 6 before, 0 now |
| R179 It keeps working | DONE | "terminated" costs one feed, no longer the batch. Half of the feeds silent: six Top Stories stay. Clock 30 and 60 days on: the same. 15 failures before, 0 now. `cutoff-r179`: 4 before, 0 now |
| R180 Read as a whole | DONE | Every one of the first six on each page is news, at 1106 and 393 px. With the booth's headlines, **not with live stories** |

Switches, all on, are listed in `STATUS.md`. No name from the brief is in the code.

## What "terminated" was
An outside site broke the connection while its page was still being read. That error threw away the whole batch, up to 12 feeds, not the one feed. Now only that feed is lost, and it is reported as cut off.

## The five sizes
On the real page, by touch up to 1106 px and by click at 1440 px, light and dark, clock fixed at 9:10 am CT on January 1, 2027. **Chromium at iPhone and iPad size, not a real iPhone or iPad**: WebKit is not installed here.

| unit | 393 x 852 | 430 x 932 | 820 x 1180 | 1106 x 829 | 1440 x 900 |
|---|---|---|---|---|---|
| R174 feeds | pass | pass | pass | pass | pass |
| R175 search results | pass | pass | pass | pass | pass |
| R176 news leads | pass | pass | pass | pass | pass |
| R177 chips | pass | pass | pass | pass | pass |
| R178 one story | pass | pass | pass | pass | pass |
| R179 half silent, 30 and 60 days on | pass | pass | pass | pass | pass |
| R180 read as a whole | pass | not read | not read | pass | not read |

The brief asks for R180 at 1106 and 393 px.

@@PAGES@@

## Pairs over the recorded pools
**Newly joined (1):** "Russia violated new year ceasefire killing six people, says Ukraine" and "Russian attacks kill six in Ukraine during new year ceasefire, Kyiv says".

**Newly separated, real headlines:**
| A | B |
|---|---|
| Lana Del Rey Announces New Albums ... | Lainey Wilson Announces New Album ... |
| Raye Closes Out the Year With Plenty of 'Joy' ... | Taylor Swift Surprises New Year's Rockin' Eve ... |
| Andy Cohen Details Proposal ... | Anderson Cooper Loses It When Andy Cohen ... |
| Market Volatility Is Accelerating as the Year Nears a Close ... | AMERICAN ENERGY SNAPSHOT: What the Market Told Us Last Week ... |
| Market Volatility Is Accelerating as the Year Nears a Close ... | Guess What Minneapolis Set Aside $400,000 For ... |
| JISOO Announces Debut Solo Album Title and Release Date ... | Netflix Drops Christmas Day Look at 'Bridgerton' Season 5 ... |
| Jake Paul vs. Cedric Doumbe: Where to Stream ... | World Junior Hockey Championship Livestream ... |
| Not Eli Lilly. Not Novo Nordisk. ... | Prediction: Nvidia Stock Will Make This Move ... |
| Prediction: The 1 Energy Stock That SpaceX's AI Spending ... | Andy Cohen Slams AI During CNN's 'New Year's Eve Live' ... |

**Newly separated, invented headlines (3):** "Russia violated ..." (real) and "Ukraine and Russia trade prisoners in New Year exchange" (invented); two German car tariff headlines, each from "Nvidia stock drops on chip export vote ahead of vote" (all invented).

No wrong join. Stories of three or more outlets are the same in every recorded pool, except that the ceasefire story lost the prisoner exchange, which was wrongly in it.

@@MOVE@@

## Found by the gates before the merge, and fixed
- A chip tapped **before** the page's stories were in could leave AI & Tech with no story at all. The consistency sweep found it in one cell of 410; repeated, 5 loads of 144, and never on the live build. Top Headlines now falls back to the page's own stories. The new test holds the feeds back until the chip is tapped: it fails at all five sizes without the fix.
- Three silent new feeds held all of Health. The new feeds now have their own batch; the page waits for them at most 1.5 seconds.
- AI & Tech drew search results first and then its own stories, so it moved. It now waits for its own.
- Under a chip, off-subject search results were filled in to reach 15 stories. They no longer are.
- Invented headlines of the same form ("... Announces New Album for March") were still joined. They are not now.

## Decisions I made
1. Health stories up to 48 hours old may also stand in Top Stories and Top now, behind newer ones and before advice. The brief says so only for Today and the button; without it those places were advice.
2. A quote that somebody "should" or "needs to" do something waits behind news. This moves the Ackman story from Top Stories to Also moving.
3. Fillers do not stand in Top Headlines either. On Health that block can therefore be empty.
4. CNBC Tech was already under Business. If it was removed there, it counts as removed and is not added to AI & Tech.
5. Code moved to files that load later, to make room. Nothing looks different because of it.
6. Two older tests were reworded, because they read the feed list in its old form. They check the same things.
7. Four invented AI & Tech headlines were added to the test pool: with half its feeds silent the pool had too few stories to fill six places.

## Found, not fixed
- On a settled page with only three stories, a chip with nothing of its own shows none: all three are already that page's Top Stories. Live does the same.
- "Updated" runs under Listen on Health at 393 px. Live does the same.
- Top now and Latest put a source's rank before age, so on AI & Tech a 15 to 19 hour old story can stand above a newer one.
- NYT and BBC section feeds rank as "specialist", not as the outlet itself.
- "From the Web" under the Pop Culture and Energy chips does not follow the new rules.
- Once signed in, the account profile may be fetched more often than needed.
- Markets jumps between two values while loading, on both builds.

@@GATES@@
