# Batch BP: count every outlet that carries the storm (Round 22, R148 to R150)

All times are Central (CT), read from the clock. Start: **Tuesday, December 29, 2026, 3:54 pm**, from `81e8399`. Merge and production times stand in the pull request and in the closing message.

## Units
| unit | label | proof |
|---|---|---|
| R148 A joined storm counts all its outlets | DONE | The six headlines of section 2, one outlet each: 2 outlets and score 44 before, **5 outlets and score 53** now, the same in all 720 arrival orders. `test/visual/count-r148.test.mjs`: 17 failures on `81e8399`, 0 now |
| R149 Widely carried hard news stands above one- and two-outlet stories | DONE | The storm is 2nd in Home's six, the Morning five and Full day. `test/visual/wide-r149.test.mjs`: 9 failures on `81e8399`, 0 now |
| R150 One hearing, one place | DONE | Musk/Altman testify and Sanders invites AI CEOs hold one of the six; the other is behind "+1 more on". `test/visual/hearing-r150.test.mjs`: 8 failures on `81e8399`, 0 now |

Switches: `JOINED_COUNT` in `src/modules/weather/words.js`, `WIDE_FIRST` in `src/modules/top-stories/entries.js`, `HEARINGS` in `src/modules/subject/index.js`. Turned off alone, `WIDE_FIRST` and `HEARINGS` fail only their own test. `JOINED_COUNT` fails its own and six checks of R149, because without the count the storm has two outlets and R149 has nothing to place.

## The page of 3:50 pm, rebuilt on a fixed clock
Live, from the brief: the headlines and lead outlets, Cuba's 16 outlets, two outlets on Iran, and the times of the two hearing stories, Google, Anthropic, the flights story and the BBC storm report. **Mine:** the outlet counts of the testify (2), Google (3) and Anthropic (2) stories, the times of five of the six storm headlines, of the Iran story and of Cuba's other 15 reports, their wording, and "Iran" as the followed word that gives 13 points.

| place | Home's six, `81e8399` | now |
|---|---|---|
| 1 | Allies and foes unite at UN against Cuba strikes (16) | the same (16) |
| 2 | Trump blames Democratic attacks ... Iran deal (2) | **Three dead after storms in US northeast ... (5)** |
| 3 | Musk, Altman ... to Testify (2) | Trump blames Democratic attacks ... (2) |
| 4 | Three dead after storms ... (2) | Musk, Altman ... to Testify (2) |
| 5 | Google says hacker stole code ... (3) | Google says hacker stole code ... (3) |
| 6 | Anthropic says Claude Desktop's ... (2) | Anthropic says Claude Desktop's ... (2) |

| place | Morning five, `81e8399` | now |
|---|---|---|
| 1 | Cuba (16) | Cuba (16) |
| 2 | Google (3) | **the storm (5)** |
| 3 | Iran deal (2) | Google (3) |
| 4 | Testify (2) | Iran deal (2) |
| 5 | Anthropic (2) | Testify (2) |

Full day is the same as Home's six, on both builds.

The rebuilt pool is small, so on the old build the storm was 4th there and not missing, as it was on the live page. The next section shows why it was missing.

## Real feeds of the same hour
Read through the site's own feed route, with the site's default follows, not CB's. Compared build against build on the same pull.

- **3:58 pm**, 2,478 items. The storm: **3 outlets, score 45, place 38** before; **6 outlets, score 55, place 12** now. Not in Home's six on either build: all six now have four or more outlets and more points. In Full day: not there before, 6th now. A two-outlet Cuba follow-up left Home's six for the Sikh temple shooting (5 outlets).
- **4:05 pm**, 2,579 items. The same storm numbers. This pull found a gap in my first version: Round 20's subject limit had put a two-outlet follow-up in Full day's first place, and the storm fell off the end. Fixed, and the case is in the test. Full day's first place went from "Trump, officials give variety of reasons ..." (2) to "Cuba's army boasts ..." (13).
- Only two entries of 379 changed their count: the storm, and the temple shooting (4 to 5).
- Both hearing stories stand in Home's six there, because each has four outlets. That is the exception in the brief.
- "(live updates)" changed for two headlines of 2,478: Boston 25's storm page and one on Cuba.

## Aging, on the fixed clock
| the newest real report is | what happens |
|---|---|
| 11.9 hours old | R149 still places the storm |
| 12.1 hours old | R149 no longer places it; it ranks on its points |
| 24.1 hours old | gone from Top Stories, Morning and Full day |

A fresh "A year of storms ..." or "... what we know" does not make it new again.

## Rules, in one line each
- **R148** An outlet in a joined storm counts when its headline is the same weather system by the join's own rule. Category, lane, opinion, aggregator and one-per-family checks are unchanged. Not counted: "Political storm grows in New York", a tornado in Oklahoma, "Boston mayor names new police chief", an opinion piece, a sports page.
- **R149** Four outlets, hard news, newest real report under 12 hours. It moves above stories with one or two outlets. A story with three or more that already stood above it stays above it. Celebrity, sports, box office, how-to, look-backs gain nothing.
- **R150** Heads of the AI companies, or two shared names, and a hearing. Another hearing the same day, a product story and a data center story stay apart.

## Every ranking difference in the recorded pools, against `81e8399`
- `tech`, `big`, `evening`, `live` and `dec29`: **none**, in Home's ranking, Trending and the top lists. No story with three or more outlets is out of reach.
- Of 4,657 headlines in the test files, 27 now read as a hearing (which only matters beside a second one with the same people) and three "live updates" pages on hard news are News again.

## Room on the first load
The three units cost about 900 B and the page was 358 B under its limit, so this went out of the first load:
- Code that only runs under `?debug=1` (labels, swipe log, frame gaps, the staged-story helper, the route stamp) moved to `src/modules/debug/app-log.js`, which loads only then.
- The Markets read-out inside the category page. Markets has its own page, so this code could no longer run.

First load: **178,239 B**, limit 178,300.

## Decisions I made
- Reports older than 24 hours are still dropped before stories are joined, as before. An old report counts as an outlet while the story is on the page.
- "Newest real report" also decides the points for being new, not only the 12 hours.
- The limit of one hearing is for Home's six. The Briefing keeps Round 20's limits.
- "Face Congress" counts as being called to testify. The AI company heads are a short list of surnames.
- When the subject limit puts another story in first place, that place no longer has slot 1's protection.
- A film or album title is soft for R149 even with a word like "epic war" in it.

## Found, not fixed
- Listen on the Markets page has no read-out registered. The code that did it sat on a page Markets no longer uses.
- "US strikes Cuba and Trump suggests 'we may go all the way'" (19 outlets) reads as a follow-up because of the word "may", so it gives its place to other Cuba stories.
- "Cyber-attackers steal code ..." is not in the hard-news words.
- "This Year's Biggest News Stories" can reach Home's six when few general feeds answer.
- Still open from before: Home drops its lead when none of its outlets has a picture.

## Gates (4:07 to 4:59 pm)
| gate | result |
|---|---|
| Non-browser suites | 210 of 210 |
| Browser suites | 104 of 108; the other four are the allowed ones: `alt-governance`, `images-ap3`, `metric-images-t5`, `top-stories-images-s1` |
| Consistency sweep | 410 of 410 |
| Startup race, against `81e8399` | pass on iPad and phone, no tie-break. Taps at the 95th percentile: 95 → 97 ms and 86 → 102 ms (+19%, limit +25%) |
| First paint, against `81e8399` | 393 px: 150 → 162 ms, return 150 → 148; 500 px: 226 → 218 and 154 → 162; 1440 px: 154 → 160; 393 px at a third of the speed: 492 → 498 over 32 loads (632 → 700 in the first 8, so I measured again). Limit 50 ms |
| Movement at 393 and 500 px | Home 0; AI & Tech covered by the browser suites |
| First load | 178,239 B, limit 178,300 |
| Files in `api/` | 12 |
