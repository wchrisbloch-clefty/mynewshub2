# Batch BO: the storm shows up, betting stays out (Round 21, R144 to R147)

## Units
| unit | label | proof |
|---|---|---|
| R147 Room on the first load | DONE | 178,228 B before the round, 177,091 B after the first cleanup (1,137 B freed; the target was 800), 177,942 B with all four units in: 358 B under the limit (300 asked for "if possible"). `test/visual/room-r147.test.mjs`: 11 failures on `5a227ae`, 0 now |
| R144 One storm, one story | DONE | The three live headlines are one entry with 5 outlets in all 6 arrival orders, one subject, one Trending row; from 4th to 2nd in the rebuild below. `test/visual/storm-r144.test.mjs`: 19 failures on `5a227ae`, 0 now |
| R145 Betting and previews are not News | DONE | The Clemson preview is in none of Top Stories, Top Headlines, Top now, Morning, Full day; it stays in Latest and is on the Sports page. `test/visual/previews-r145.test.mjs`: 21 failures on `5a227ae`, 0 now |
| R146 Background below the news | DONE | The AP strike stands above the NYT background piece in 144 of 144 mixes of outlets, times and arrival order (4 the other way on `5a227ae`). `test/visual/background-r146.test.mjs`: 3 failures on `5a227ae`, 0 now |

On the real page at 500 and 1440 px: `test/visual/dec29-page-r145.test.mjs`, 10 failures on `5a227ae`, 0 now.

Each unit has its own switch, and each was turned off alone: only its own test fails. `STORM_WORDS` in `src/modules/weather/words.js`, `PREVIEWS` in `src/modules/lanes/index.js`, `BACKGROUND` in `src/modules/importance/roundup.js`. R147 has none, because it takes things out.

## The page of December 29, rebuilt
Headlines and lead outlets are the live page's. Cuba's 13 outlets are the live count. **Every other outlet count and every time is mine**: the storm has 5 outlets over its three headlines. "Clemson" is a followed word, as on the live site.

| Home's six | `5a227ae` | now |
|---|---|---|
| 1 | US strikes Cuba ... (13) | US strikes Cuba ... (13) |
| 2 | Clemson Tigers favored in Pop-Tarts Bowl ... (2) | **5 dead, more than 570,000 without power in Northeast (5)** |
| 3 | Musk, Altman among AI bosses ... (4) | Musk, Altman among AI bosses ... (4) |
| 4 | 5 dead, more than 570,000 ... (2) | Google says hacker stole code ... (4) |
| 5 | Google says hacker stole code ... (4) | Trump says Iran talks will go on (2) |
| 6 | Trump says Iran talks will go on (2) | Fed official signals patience on rate cuts (2) |

| Morning five | `5a227ae` | now |
|---|---|---|
| 1 | US strikes Cuba ... | US strikes Cuba ... |
| 2 | Musk, Altman among AI bosses ... | **5 dead, more than 570,000 without power in Northeast** |
| 3 | Google says hacker stole code ... | Musk, Altman among AI bosses ... |
| 4 | Clemson Tigers favored ... | Google says hacker stole code ... |
| 5 | 5 dead, more than 570,000 ... | Trump says Iran talks will go on |

Full day is the same as Home's six, on both builds.

## R144
- **Words.** Nor'easter (any apostrophe or none) is a storm and says where it is. Flooding and lost power are weather beside a storm word, or alone when deaths or 10,000 homes in the dark are named with an American region and nothing else caused it (fire, substation, grid, prices, crash, quake and so on).
- **Places.** East Coast holds the Northeast, New England and their states. Florida and Georgia are left out.
- **Hard news.** A storm that killed someone, or left 100,000 without power: 15 subject points where it had 9. A forecast ("could leave 300,000 without power") keeps 9.
- **Headline.** The one that names the storm and its toll; of two that say the same, the newest count.
- **Stay apart:** the Houston substation fire, a flood in Asia, a storm in Texas the same day, "a flood of applications", "political storm", grid and power-price stories, the same storm 40 hours before.
- On the page, the storm's other write-ups are behind "+2 more on ...", as for any storm since Round 11.

## R145
- **Betting** is read from the address (`/outkick-betting/`, `/betting/`, `/sports-betting/`, `/odds/`; the part after "?" does not count) and from a summary that calls itself a betting preview.
- **Sports by its content:** named bowl games, "<team> vs. <team>" with preview words, "where to watch", "favored in" with a game. It reads "Sports", not "News".
- **A followed team or word** gives a preview no points in the News ranking (it gave 13). News about Clemson still gets them.
- **Stay News:** the Super Bowl security plan, the Dust Bowl, a sports-betting law, a point-shaving indictment, "Senate candidate favored in Ohio race", New Year's Eve fireworks, a trial preview.

## R146
"Comes after a year of", "what led to", "years in the making", "how we got here", "the road to", "a timeline of" say how it came to this. Such a piece leads neither its story nor its subject, however new or widely carried. "US strikes Cuba after months of threats" still says what happened.

## Every ranking difference in the recorded pools, against `5a227ae`
- `live`, `evening`, `dec12`, `techpool` and the 1,700-story pool: **none**, in Home's ranking, Home's six, Morning five, Full day, Top Headlines and Trending.
- Of 4,616 headlines in the test files, 10 are read differently: seven deadly storms are hard news now (for example "Winter storm slams East Coast, killing at least 7 ..."), "Senate passes sports betting bill" is News again, and a Duke's Mayo Bowl piece and a "Where to Watch" livestream listing are sports.
- No story with 3 or more outlets that was on the page is out of reach. Cuba stays first and keeps its Round 20 limits.

## R147: what moved and when it loads
| what | now loads |
|---|---|
| "recommended" stories, related stories: worked out on every page, shown nowhere | removed |
| reading numbers | with the Saved page, the only one that shows them |
| the words for the Prediction Markets box | with that box |
| "From the web" results under a search, a filter or a sub-topic | with the search |
| the side column's list under a filter, and its Sources box | when they show |
| values kept in `App.jsx` that nothing read | removed |

## Gates
| gate | result |
|---|---|
| Non-browser suites | 207 of 207 |
| Full browser suite, after the last change to code or tests | 102 of 108. Four are the allowed four: `alt-governance`, `images-ap3`, `metric-images-t5`, `top-stories-images-s1`. The other two are old failures under rule 2: `topics-page-r105` and `trending-sleek-w2`, below |
| 410-cell sweep | pass |
| Startup race | pass, 14 loads each, at 4x slowdown in place of 6x: the machine ran at about half its usual speed again (probe 335 to 551 ms, limit 300). Limits and pass rule unchanged |
| Movement on Home and AI & Tech, 393 and 500 px | 0 |
| First paint against `5a227ae` | 393 px: first visit 142 → 128 ms, return 108 → 108; 500 px: 140 → 134 and 108 → 110; 1440 px: 118 → 120; 393 px at a third of the speed: 398 → 386. Limit 50 ms |
| Serverless functions | 12 |
| First load | 177,942 B (limit 178,300) |

| startup race | iPad old | iPad new | phone old | phone new |
|---|---|---|---|---|
| slow taps (p95), ms | 117 | 114 | 102 | 105 |
| median tap, ms | 43 | 42 | 55 | 54 |
| longest slice, ms | 32 | 33 | 29 | 32 |
| longest frame gap, ms | 200 | 208.5 | 650 | 600 |

**`topics-page-r105` (rule 2).** Old and new side by side, three widths. Normal speed, 12 loads each: 0 of 36 fail on both. At a third of the speed: **31 of 36 on `5a227ae`, 28 of 36 now**, with worst values no larger (393 px 0.0887 and 0.0887, 820 px 0.0618 and 0.0618, 1366 px 0.0297 and 0.0291). That is the second slowed run. In the first my 60-second limit cut off a third of the loads: 17 of 24 and 16 of 23, with one 0.0618 at 820 px on the new build only. So I set 16 loads per build before starting again; 13, 13 and 10 per width finished on each build.

**`trending-sleek-w2` (rule 2).** On a busy machine the Trending header stands before its rows arrive. Four at a time, 12 loads per build and speed: 5 of 12 fail on both builds at normal speed, 12 of 12 on both at a third. On a quiet machine 0 of 10 on both. This round did not touch that header.

## Found, not fixed
- **Home drops its lead when none of the lead's outlets has a picture.** The most covered story then stands only in Top Headlines. `5a227ae` does the same. The live Cuba story had a picture.
- The side column's "Sources · N unavailable" box can hardly ever show: a source that fails falls back to its last good copy and counts as slow, not down.
- About 35 names in `App.jsx` are imported or written and never used. The build leaves nearly all of them out.
- General sports news through a News feed ("NFL coach fired") still reads "News". The round asked for previews and bowl games.

## Decisions I made
- **The headline that names the storm wins over the one with only the toll** when both have the same support. In the rebuild above "5 dead, more than 570,000 without power in Northeast" leads; where they tie, "Several dead as powerful storm hits East Coast" does.
- **Florida and Georgia are not "East Coast"** to the storm rule. Their storms are more often their own.
- **Previews are kept out of "Also moving" on News pages too.** The brief did not name that block, but the betting preview moved into it once the others were closed.
- **"Where to watch" for something that is not a game** (fireworks, a debate, an awards show) stays News.
- **The Dec 29 page test runs on its own set of stories.** The older evening set has its own storm.
