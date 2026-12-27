# Batch BK: Home holds still, and three trust fixes (Round 17, R132 to R135)

## Units
| unit | label | proof |
|---|---|---|
| R132 Home draws once | DONE, one limit missed at 3x slowdown (below) | recorded stories, 160 loads: 0 moved, largest score 0 |
| R133 Techmeme's real outlets | DONE | the three titles give Wall Street Journal, Reuters and BleepingComputer; the hackers story is one entry |
| R134 Briefing leads with news | DONE | the booth's five start with Kyiv, the game is last; invented-fact numbers unchanged |
| R135 Easier on Google News | DONE | an old saved list: 40 requests on a first load → 29. Google refusing everything: no source turns empty |

## R132: why Home moved
1. **"Top now" at the top.** The wide scan (`/api/discover`) feeds Home's list directly. When it answered before the News feeds, Home drew "Top now", "Your topics" and Latest with nothing above them. Top Stories, Houston and Top Headlines then came in on top.
2. **The two loads that began grey.** When News landed, the ranking at hand was still the one made without News. It held one story, so Home drew a strip 175 px high. A moment later the real six rows took 644 px, and the grey block under it had been too short from the start.

**Now**
- Nothing under the header is drawn before News is in and ranked. The grey block has the height of what replaces it.
- A return visit draws the last saved Top Stories at once, in their order, with their real ages, if they are under 6 hours old. New stories wait behind the "new stories" button.
- After 6 seconds Home shows what it has. News that arrives later waits behind the same button. News that answers empty gets the same 6 seconds.
- "content jumps" in the debug box follows three places on the screen and counts each time one of them moves 8 px or more.

**Recorded stories of Dec 27, 20 loads per cell, the feeds arriving in five different orders**

| | first visit: moved, max | return visit: moved, max |
|---|---|---|
| 393 px, normal speed | 0 of 20, 0 | 0 of 20, 0 |
| 500 px, normal speed | 0 of 20, 0 | 0 of 20, 0 |
| 393 px, 3x slowdown | 0 of 20, 0 | 0 of 20, 0 |
| 500 px, 3x slowdown | 0 of 20, 0 | 0 of 20, 0 |
| before (`ed457f8`), 500 px, normal speed | 2 of 5, 0.98 | 2 of 5, 0.98 |

**Speed against `ed457f8`**, alternating loads, medians in ms (limits: first paint +50, first headline +300)

| | loads per build | first paint | first headline |
|---|---|---|---|
| return, 393 px | 16 | 156 → 180 | 1810 → 155 |
| return, 820 px | 16 | 156 → 176 | 1860 → 150 |
| return, 1440 px | 16 | 140 → 176 | 1746 → 150 |
| first, 393 px | 20 | 188 → 192 | 1856 → 2101 (+245) |
| first, 500 px | 14 | 204 → 208 | 1982 → 2101 (+119) |
| first, 1440 px | 12 | 160 → 172 | 1832 → 2019 (+187) |
| first, 393 px, 3x slowdown | 8 | 524 → 572 | 3691 → 3852 (+161) |
| **return, 393 px, 3x slowdown** | 24 | **420 → 488 (+68, limit 50)** | 3683 → 463 |

- **The miss.** On a return visit at a third of the speed, first paint is 68 ms later, 18 over the limit (a first run of 16 loads gave the same 68). The first paint is now six real stories; before it was a grey block, and the first headline came 3.2 seconds later. Hiding the stories for one frame would meet the number and add a flash, so I did not.
- One shorter run (12 loads) at 393 px gave +418 ms for the first headline on a first visit. The run of 20 above replaced it.

New test: `home-once-r132`, 11 failures on `ed457f8`.

## R133: Techmeme
- The outlet comes from the bracket at the end of the title, and the bracket goes. "(Update)", "(2026)" and "(DUK)" are left alone. Techmeme never counts as an outlet.
- The row opens the outlet's own article, and when that outlet's own entry is on the page too, there is one entry.
- On AI & Tech, a story from two or more outlets leads before a one-outlet story when both are under 12 hours old.

**Every change in the top six, eight pages compared on the recorded stories:** Home, Business, Finance, Energy, Sports, Pop Culture and Health: none. AI & Tech: "Caixin: hackers used AI tools to attack settlement accounts ..." comes in at 5 under Bloomberg's name; "Study finds AI chatbots abandon safe medical advice" goes from 5 to 6; "You Can't Force People to Fix Things" (Simon Willison) goes from 6 to off the strip.

## R134: the Briefing
- Sports goes last in Morning and Full day whenever a news story with three or more outlets is on the list. Home's box follows.
- When three or more sentences only say the headline again, the paragraph is not shown. The list stands, and each story has one line from its own feed when it has one.
- An outlet's name in brackets never appears in a sentence. The outlet stands beside each story in the list.
- **The fact check is untouched.** 720 honest sentences: 55 replaced (7.6%), before and after. 240 inventions: 0 let through, before and after. The test on unseen stories passes. No new AI call.
- The instruction to the AI now asks for one fact from the story's description that the headline does not have. Before, that was one of three options, and leaving it out was allowed.
- **Left:** when the paragraph is dropped while you watch, its reserved place closes and the list moves up once (0.16). That already happened when the fact check dropped a paragraph. Keeping the place would leave a large hole at the top of the page.

## R135: Google News
**Addresses asked for in one full load**, wide scan included, same saved list

| | `9546941` (before R127) | `ed457f8` | now |
|---|---|---|---|
| old saved list, first load | 40 | 40 | **29** |
| old saved list, reload | 29 | 19 | **15** |
| new device, first load | 31 | 31 | **27** |
| new device, reload | 20 | 19 | **15** |

**R127 did not raise the number.** Those sources reached Google News before too, as the second address after a dead one. The extra came from asking the same address up to several times in one load.

- The browser asks for an address once per load, also when two sections use it.
- The server keeps an answer for 5 minutes, so a reload sends Google nothing for those addresses. All instances share it through Vercel's runtime cache, which on this plan is free and stops at its limit without a charge. Without it, each instance uses its own memory.
- At most 4 requests run at the same time in one server instance. Before, a batch sent up to 12 at once.
- After a refusal or a timeout the server leaves Google alone for a minute wherever it has an older answer.
- Refused: the last good answer, up to 6 hours old, with the time it was really fetched.
- The wide scan follows the same rules.

New test: `google-news-r135`, the real server code against a pretend Google. Refusing every call an hour later: 10 of 10 sources keep their stories, and 4 of the 10 addresses are asked.

## Gates
| gate | result |
|---|---|
| Non-browser suites | 199 of 199 |
| Full browser suite, final build | 98 of 103, with the sweep and the race. `alt-governance`, `images-ap3`, `metric-images-t5`, `top-stories-images-s1`: allowed. `lead-picture-r101`: see below |
| 410-cell sweep | 410 of 410 |
| Startup race, 14 loads each | pass. Phone: slow taps 85 → 86 ms. iPad: 101 → 99 ms, longest gap 167 → 175 ms |
| First paint | +4 to +36 ms at normal speed (limit 50); +68 on a return visit at 3x slowdown, see R132 |
| Serverless functions | 12 |
| First load | 178,123 B by my script, which reads about 42 B high (limit 178,300) |

- **`lead-picture-r101` (rule 2).** Failed once in the full run (movement 0.0139 at 1366 px, limit 0.005), passed in the full run before it and alone after it. Same page, my own count: normal speed, before 2 of 10 loads over the limit (0.097), now 0 of 58; 3x slowdown, 0 of 12 on both. I could not make the new build repeat it. The likeliest source is the right-hand column, which moves on desktop on both builds.
- **Desktop still moves a little.** At 1366 px on the recorded stories: up to 0.31 before, up to 0.09 now. What moves is the right-hand column (Trending, connections) and the buttons above the feed, not the stories. The phone widths read 0.

## Decisions I made
- **Techmeme rows open the outlet's own article,** not Techmeme's page.
- **A Techmeme entry is dropped on AI & Tech when the same outlet's own entry for the article is there.**
- **News that answers empty also waits 6 seconds,** so Top Headlines is not drawn above a strip that comes later.
- **Fetching missing pictures moved off the first load** to make room. Nothing in it changed.
- **One new package on the server,** `@vercel/functions` 4.0.8, for the shared cache. It is not in what the phone loads.
- **Full day keeps up to three sports stories** in its Sports section, as before; the section is last.
- **Older tests adjusted, none switched off:** three expected "(Reuters)" inside a sentence, which R134 forbids. `briefing-waits-r115` used a pretend AI that only repeated headlines, so its paragraph is now hidden; its sentences got a fact. `lead-r101` reads the source text and now allows the step R133 added.
- **Sports scores and weather are stand-ins in my runs here,** because this environment cannot reach those two services.

## Live results after the merge (CB's booth)
Dec 27, 2026, 12:51 to 12:53 pm Central, build `0936b84`, a cloud Chrome at 500 x 900. Not a real iPhone.

- **Home holds still.** Four loads with `?debug=1`, one first visit and three return visits: movement 0.0000 and content jumps 0 in all four. Return visits drew six real stories at once. The return visit with no headline for 12 seconds did not happen.
- **Briefing.** Full day leads with the Taiwan chip bill warning, then Somalia, Cuba, Iran and Ukraine. Sports is last. The paragraph was dropped and the list had a line from the feed under most stories.
- **Techmeme.** Rows name the real outlet: Google DeepMind, Bloomberg, The New York Times, BleepingComputer.
- **Google News.** No refusals in Vercel's error log for the last 24 hours.
- **Still wrong: AI & Tech Top Stories.** Two loads in a row, all six rows read "Single source", among them "It's Official. I'm a Widget Guy Now", "The 21 top consumer, edtech, and social impact startups ..." and "Target's Agent Autonomy Ladder". On the same page Trending had "Florida's Orlando Health says an attack using AI hacking tool ARTEX ..." with 3 outlets, 17 minutes old, and in the first load "Chip export controls" with 3 outlets. Fixed in Round 18, R136: `docs/batch-BL-report.md`.
