# Batch BQ: the lead never vanishes, the Briefing gets its paragraph back, on every screen (Round 23, R151 to R157)

All times are Central (CT), read from the clock. Start: **Tuesday, December 29, 2026, 10:09 pm**, from `a81a9d7`. Merge and production times stand in the pull request and in the closing message.

## Units
| unit | label | proof |
|---|---|---|
| R151 A lead without a picture stays | DONE | Rebuilt page: Cuba strikes missing from Home before, 1st now, with the same six in the same order as when it has a picture. `home-lead-r151`: 22 failures on `a81a9d7`, 0 now |
| R152 Hard news before sports | DONE | The fighter jets are 5th in the Morning five, not the bowl list. In Full day the game reads "Oklahoma State beats Clemson 44-21 in Pop-Tarts Bowl". `five-news-r152`: 14 failures before, 0 now |
| R153 The paragraph is back | DONE | Recorded sets: 160 briefings, a paragraph in **23 before, 44 now**. 320 planted inventions: none that a check stopped is shown. `paragraph-r153`: 8 failures before, 0 now |
| R154 Apostrophes and hyphens in search | DONE | nor'easter, nor’easter and noreaster give the same list. `search-r154`: 10 failures before, 0 now |
| R155 "may" in a quotation | DONE | "US strikes Cuba and Trump suggests 'we may go all the way'" counts as an event; "US may strike Cuba, officials say" still does not. `perhaps-r155`: 5 failures before, 0 now |
| R156 Listen on Markets | DONE | Reads the indexes, the three biggest movers and the first three stories. `markets-listen-r156`: 5 failures before, 0 now |
| R157 Room on the first load | DONE | 1,515 B freed. First load at the end of the round: **177,141 B**, limit 178,300. `room-r157`: 4 failures before, 0 now |

Switches: `LEAD_TEXT` and `LEAD_JOINS`, `NEWS_WAITS` and `PLAIN_RESULT`, `OWN_ONLY`, `FOLD`, `MAYBE_OWN`, `MARKETS_LISTEN`. R157 only moves code and has none. Files: `STATUS.md`.

## The four sizes
`test/visual/night-page-r151.test.mjs`, on the real page, by touch up to 820 px and by click at 1440 px. **Chromium at iPhone and iPad size, not a real iPhone or iPad**: WebKit is not installed here.

| unit | 393 x 852 | 430 x 932 | 820 x 1180 | 1440 x 900 |
|---|---|---|---|---|
| R151 lead | pass | pass | pass | pass |
| R152 Morning five, Full day | pass | pass | pass | pass |
| R153 paragraph | pass | pass | pass | pass |
| R154 search | pass | pass | pass | pass |
| R155 "may" | pass | pass | pass | pass |
| R156 Listen on Markets | pass | pass | pass | pass |
| R157 chips on Energy | pass | pass | pass | pass |

R151 at each size: with a picture, without one, with an address that fails, and with a picture that arrives late; light and dark for the ones without.

## The page of 10:02 pm, rebuilt on a fixed clock
Live, from the brief: the headlines of the Cuba, jets, bowl, storm and court stories, Cuba's 6 outlets, the court ruling's 3, the jets' 5 hours and 4 outlets, the bowl list's 17 minutes. **Mine:** the Senate headline, every other time and outlet count, all descriptions, the wording of the plain result, and the 9 outlets on Cuba in the page test.

| place | Home's six, `a81a9d7` (Cuba has no picture) | now, with or without a picture |
|---|---|---|
| 1 | Senate passes spending bill (5) | **US strikes Cuba (6)** |
| 2 | Nor'easter leaves several dead (5) | Senate passes spending bill (5) |
| 3 | Taiwan pushes back against Trump claim (5) | Nor'easter leaves several dead (5) |
| 4 | Supreme Court rules states may tax digital ads (3) | Taiwan pushes back against Trump claim (5) |
| 5 | Two fighter jets collide (4) | Supreme Court rules states may tax digital ads (3) |
| 6 | none | Two fighter jets collide (4) |

| place | Morning five, `a81a9d7` | now |
|---|---|---|
| 1 to 4 | Cuba, Senate, Nor'easter, Taiwan | the same |
| 5 | 5 wacky Pop-Tarts Bowl highlights (4) | **Two fighter jets collide (4)** |

## Real feeds of the same hour
Read at **10:18 pm** through the site's own feed route, 2,538 items, with the site's default follows, not CB's; both builds on the same pull. 13 feeds gave nothing in that pull (ESPN's five, 247Sports and seven more).

- When the lead has a picture: the six, the Morning five and Full day are the same on both builds.
- When it has none: before, "Haley criticizes President Trump for military strikes against Cuba" (14 outlets) was missing from the six. Now it is there, and the six are the same as with a picture.
- One storm entry on California shows 2 outlets where it showed 1, on both builds: comparing `a81a9d7` with itself gives the same line, so it comes from the comparison and not from this round.

## Three finished paragraphs
From the stories and descriptions of 10:18 pm, through the real checks. I wrote the sentences: the AI cannot be called from here. The faulty ones I put in (copied, invented, headline only) were left out.

- **Morning:** Haley, a former United Nations ambassador, criticizes President Trump for military strikes against Cuba in a social media post. Trump's paid early access to Truth Social posts likely violates First Amendment rights, a federal judge ruled Tuesday.
- **Full day:** Trump's paid early access to Truth Social posts likely violates First Amendment rights, a federal judge ruled Tuesday. Russian air strikes hit Kyiv early on Wednesday, ahead of a planned New Year ceasefire and prisoner swap. Secretary of State Marco Rubio and the Cuban government are having "extremely good talks", Trump says.
- **Energy:** Oil fell below $90 as Middle East crude flows hold despite vessel attacks. J.P. Morgan launches coverage of the USA natural gas sector. US crude inventories jumped by 8.5 million barrels in the week ending December 25, API estimated.

The Full day answer gave no paragraph on `a81a9d7`.

## Every ranking difference in the recorded pools, against `a81a9d7`
`tech`, `big`, `evening` and `live`: Home's ranked list, clusters, Trending and the top lists are the same. The only difference is in Home's six **when the lead has no picture**, which is the fault itself. With a picture all six are the same as before.

| pool | back in the six | gives up its place |
|---|---|---|
| tech | Orlando Health hit by cyberattack (2) | Democrats rode a wave of frustration (1) |
| big | the order changes | Equinor reportedly cuts lawsuit near Austin (0) |
| evening | Clint Eastwood dies at 96 (14) | Trump warns China chip curbs could return (4) |
| live | Houston backs Gaza ceasefire talks (0) | Iran delays Spokane landfill orchard (0) |
| Dec 29, 3:50 pm | Allies and foes unite at UN against Cuba strikes (16) | U.S. eases some restrictions on flights over Cuba (1) |
| Dec 29, 10:02 pm | US strikes Cuba (6) | none |
| feeds of 10:18 pm | Haley criticizes President Trump (14) | Meta exec on AI tech (5) |

The two stories with three or more outlets that give up a place, chip curbs (4) and the Meta story (5), stay in Home's ranked list just below the six (chip curbs 7th; Meta 13th when nothing is followed). They stand there on `a81a9d7` too whenever the lead has a picture.

## What left the first load
| what | when it loads now |
|---|---|
| The words and search phrases behind the chips of Energy, AI & Tech and Pop Culture | when the browser is idle, or with the tap |
| The league words for team scans | with the Sports page |
| The trace under `?debug=1` | only with `?debug=1` |
| Moving and accepting Voices | with the tap |
| Two copies of the "From the Web" chip block | now one |

Nothing the first drawing uses was moved.

## Decisions I made
- A lead first drawn as text stays text while it is on screen. A picture that arrives later shows on the next visit, so nothing moves.
- When a picture fails on iPad and desktop, its box keeps its size and the text is drawn 36 px higher. Before, 101 px stood empty above it on iPad; now 65 px or less.
- With its lead back, a page test (`hero-once-r53`) showed one vote in Congress twice in Top Stories. That repeat is on `a81a9d7` too whenever the lead has a picture; without one the lost lead hid it. The lead was never compared with the rows below it. Now a row with the same event key goes into the lead (`LEAD_JOINS`). It changes nothing in the recorded pools.
- On phone and iPad, a search on Home dropped its own best match, because Home took it for the lead and drew no lead. The brief's search word gave "No results" there with the apostrophe fixed, so this is part of R154.
- "Hard news with four outlets" for R152 also takes the kind of event (war, crash, fire, storm, shooting, court), because "fighter jets collide" has none of the hard-news words.
- A game's result headline must come from one of the outlets that carry it. The bowl score in the test is mine.
- The AI is asked only about stories that have a description. A sentence on the others could only repeat the headline. With fewer than two such stories it is not asked at all.
- Older tests changed because R153 changed their rule: `briefing-honest-r107`, `briefing-own-words-r119`, `briefing-waits-r115`, `main-point-r140`, `briefing-page-r103`. Two others, `briefing-types-r103` and `live-faults-r15b`, only got descriptions in their test stories.

## Found, not fixed
- A phrase in curly double quotes, as an iPhone types them, is not read as a phrase in search.
- "brien" alone no longer finds O'Brien: the name is one word now.
- Other read-outs say a number with both a comma and a decimal wrongly ("6,912.4"). Markets avoids it.
- "J.P. Morgan launches coverage ..." says little more than its headline and still counts as adding something, because J.P. and JPM read as different words.
- On desktop the videos strip moves down when Top Stories fills in, as on `a81a9d7`.
- Still open: "Cyber-attackers steal code" is not in the hard-news words; "This Year's Biggest News Stories" can reach the six when few feeds answer.

## Gates (11:05 to 11:51 pm, all after the last change)
| gate | result |
|---|---|
| Non-browser suites | 217 of 217 |
| Browser suites | 104 of 108; the other four are the allowed ones: `alt-governance`, `images-ap3`, `metric-images-t5`, `top-stories-images-s1` |
| Consistency sweep | 410 of 410 |
| Startup race, against `a81a9d7` | pass on iPad and phone, no tie-break. Taps at the 95th percentile: 49 → 50 ms and 43 → 43 ms |
| First paint, against `a81a9d7` | 393 px: 100 → 100 ms, return 88 → 92; 500 px: 108 → 110 and 92 → 94; 1440 px: 98 → 100; 393 px at a third of the speed: 296 → 328. Limit 50 ms |
| Movement at 393 and 500 px | Home and AI & Tech 0.0000 in every load. One return load of six at 500 px was above zero, but under 0.00005 |
| Movement at 1440 px | 0.065 → 0.081, the known desktop weak spot (up to 0.09) |
| First load | 177,141 B, limit 178,300 |
| Files in `api/` | 12 |
