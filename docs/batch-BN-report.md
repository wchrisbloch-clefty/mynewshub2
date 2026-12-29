# Batch BN: the biggest story leads, one event does not fill the page (Round 20, R141 to R143)

## Units
| unit | label | proof |
|---|---|---|
| R143 Room on the first load | DONE | 178,284 B before the round, 176,524 B after the first moves (1,760 B freed; the target was 1,200), 178,211 B after all three units: 89 B under the limit. The 300 B asked for "if possible" was not reached |
| R141 The most covered story leads | DONE | 2A shape: Cuba (14 outlets) 66 → 77, Megaspeed (11) 70 → 73. Round 19 rebuild: Cuba 6th → 2nd by score; in the short list 2nd → 1st. `test/visual/wide-lead-r141.test.mjs`: 5 failures on `34af65b`, 0 now |
| R142 A limited number of places | DONE | 2B rebuilt: Top Stories 3 → 2 Cuba rows, "US strikes Cuba ..." first; Morning five 3 → 2, storm and Taiwan in; Trending 3 → 2. `test/visual/subject-r142.test.mjs` and, on the real page, `test/visual/subject-page-r142.test.mjs` |

Each unit has its own switch: `WIDE_GROWS`, `MILITARY_NEWS`, `CLEAR_LEAD` in `src/modules/importance/index.js`, `SUBJECT_LIMITS` in `src/modules/subject/index.js`.

## R141
**Score table, the shape of 2A** (made-up members, real headlines; the times are mine, chosen to give the booth's 70 and 66 on `34af65b`)

| story | outlets | coverage | subject | keywords | speed | newness | score |
|---|---|---|---|---|---|---|---|
| Megaspeed, before | 11 | 35 | 15 | 13 | 0 | 7 | 70 |
| Cuba, before | 14 | 35 | 9 | 0 | 8 | 14 | 66 |
| Megaspeed, now | 11 | 38 | 15 | 13 | 0 | 7 | 73 |
| Cuba, now | 14 | 40 | 15 | 0 | 8 | 14 | **77** |

- **Coverage** for 1 to 8 outlets is what it was: 11, 18, 22, 26, 29, 31, 33, 35. After that 36, 37, 38 ... 43 at 18, and never more than 45.
- **Military action** uses the place-and-action check of `strikeOf` plus "invades", "bombs", "troops enter". Labor strikes, "strikes a deal", baseball, lightning and box-office "bombs" stay out (13 traps).
- **Clear lead** on Home: hard news, 10 or more outlets, 3 more than the story above, newest report under 12 hours. A wedding, a game and a film opening with 14 outlets do not take the place from an 8-outlet ruling.
- `hero.skipped` reads for example "Megaspeed charged ...: score 90, 11 outlets, the lead has 14".

## R142
**Same subject** = a shared real name or place and the same kind of event, from the existing names module and event words. No list of countries. It never merges stories and never adds an outlet: the page's own joining rule still links 0 of 36 pairs.

**2B rebuilt.** The headlines are the live page's; outlet counts and times are mine, because the evidence does not give them.

| Top Stories | live, before | now |
|---|---|---|
| 1 | Democrats prepare to flex ... Trump's Cuba strikes | **US strikes Cuba in a major escalation ...** |
| 2 | US strikes Cuba in a major escalation ... | Democrats prepare to flex ... Trump's Cuba strikes |
| 3 | Tactical Necessity or Strategic Ploy, Cuba Strike ... | Putin and the Finland missile |
| 4 | Putin and the Finland missile | Taiwan drills |
| 5 | Taiwan drills | East Coast storm |
| 6 | East Coast storm | Sikh temple shooting (3 outlets) |

| Morning five | live, before | now |
|---|---|---|
| 1 | Trump faces backlash for Cuba strikes | **US strikes Cuba in a major escalation ...** |
| 2 | US strikes Cuba in a major escalation ... | Trump faces backlash for Cuba strikes |
| 3 | (not in the evidence) | Putin and the Finland missile |
| 4 | Oil Futures Fall ... U.S. Strike on Cuba | Taiwan drills |
| 5 | (not in the evidence) | East Coast storm |

| Trending | live, before | now |
|---|---|---|
| 1 | How U.S. allies are responding ... | the same |
| 2 | Eye Opener: Lawmakers question Cuba strikes | the same |
| 3 | U.N. Security Council ... meeting on Cuba | East Coast storm |
| 4, 5 | (not in the evidence) | Taiwan drills, Sikh temple shooting |

Every Cuba row that left is behind "+N more on: US strikes Cuba ...", and the button counts what it opens. On the real page at 500 and 1440 px, with 7 of the headlines: never more than two in any drawing, none in Top Headlines, one in Top now, one in Also moving, at most two in a row in Latest.

**When a follow-up leads.** By the brief's rule 3 it leads if it is newer and has three more outlets than the plain story. If "Trump faces backlash" had 17 outlets against 8, it would stand first.

## Every ranking difference in the recorded pools, against `34af65b`
- `live`: nine stories with more than 8 outlets score 1 to 10 points higher (75→78, 74→81, 72→74, 68→78, 60→62, 69→74, 63→69, 55→59, 55→56). In the ranking by score the first place goes from "Trump threatens new tariffs" (15 outlets) to "Iran fires missiles near the Strait of Hormuz" (20), and "Trump vows higher tariffs against German car exports" (9) leaves the six for "Trump meets Eisenkot" (16). Top Headlines: "Hegseth to testify in January on boat strikes" (12) comes in, "Clint Eastwood dies aged 96" (11) goes out.
- `evening`: Top Headlines had two rows about the Midwest storm. "High winds ... after Midwest storm" (2) gives its place to "DHS sets Feb. 15 deadline" (4).
- `dec12`, `fixtures`, `techpool` and the 1,700-story pool: none. Home's six, the Morning five and Full day are the same in all five pools.
- No story with 3 or more outlets that was on the page is out of reach.

`ranking-r9.json` was recorded again for three parts of `live` (scores, top, headlines): the change this round asks for.

## R143: what moved and when it loads
| what | now loads |
|---|---|
| team badge, team chips and their links | with Sports, "+ Add", Edit my hub, the chat |
| trending pills | with a topic page or the State of Play page |
| podcast feed list | with Podcasts, or when the shows are fetched |
| look up, import and test a voice | on that tap |
| the list of voices to review | with Voices and Edit my hub |
| "Today's Briefing" in the desktop side column | as the app opens, only when a briefing was made today |
| Top Stories of the old sectioned phone Home (off) | with that page |
| reading-history suggestions | with Edit my hub |
| lane-mix report, saved editor labels | with `?debug` or the editor |
| the AI editor's label code | nowhere while `EDITOR_ON` is false: the build leaves it out |

## Gates
| gate | result |
|---|---|
| Non-browser suites | 203 of 203 |
| Full browser suite, after the last change to code or tests | 102 of 107. Four are the allowed four: `alt-governance`, `images-ap3`, `metric-images-t5`, `top-stories-images-s1`. The fifth is `topics-page-r105`, an old failure under rule 2, below |
| 410-cell sweep | pass |
| Startup race | pass, 14 loads each, at 4x slowdown in place of 6x, see below |
| Movement on Home and AI & Tech, 393 and 500 px | 0 (`home-once-r132`, `tech-wide-r136`, and 20 more loads of Home) |
| First paint against `34af65b` | 393 px: first visit 192 → 184 ms, return 160 → 144; 500 px: 184 → 192 and 140 → 160; 1440 px: 172 → 188; 393 px at a third of the speed: 520 → 544. Limit 50 ms |
| Serverless functions | 12 |
| First load | 178,211 B (limit 178,300) |

**Startup race.** The machine ran at about half its usual speed for hours: the race's own probe read 320 to 560 ms with nothing else running (165 to 205 is normal, 300 is the limit), so at 6x it threw out 51 of 57 loads. I set the slowdown to 4x, which brought the probe to 171 to 211. The 300 ms limit, the 14 loads and the pass rule did not change.

| | iPad old | iPad new | phone old | phone new |
|---|---|---|---|---|
| slow taps (p95), ms | 110 | 123 | 94 | 95 |
| median tap, ms | 38 | 40 | 49 | 52 |
| longest slice, ms | 30.5 | 32 | 30.5 | 31 |
| longest frame gap, ms | 183 | 175 | 567 | 525 |

**A false gain, caught.** An earlier run showed the phone's longest gap falling from 566 to 117 ms. It was not real: I had moved the gap meter into a file that loads later, so it started after the gap. The test's own meter showed 566 and 575. The meter is back where it was and everything was run again.

**`topics-page-r105` (rule 2).** 12 alternating loads per build and speed, three widths. Normal speed: 0 of 36 fail on both. At 3x: 5 of 36 on `34af65b`, 9 of 36 now, with the same worst values (0.0941, 0.0618, 0.0096). Stories that arrive late push the page while the test scrolls. The new build failed more often, not worse.

**`startup-taps-r68`** failed in an earlier run ("the feed has no rows", phone) and passed in the final one. Alternating loads: `34af65b` 4 of 10 at normal speed and 2 of 10 at 3x, new build 6 and 3, always the same value. With the page's state recorded, 21 further phone loads on the two builds all had the feed. I did not find what sets it off.

## Found, not fixed
- The page's joining rule can glue two different Cuba follow-ups into one story when many outlets carry both ("Democrats prepare ..." and "Tactical Necessity ..."). It did so in one of my rebuilds.
- A Trending row's name can differ from the headline under it (it could before).

## Decisions I made
- **A row that gives up its place stays in Latest too,** besides the button. Nothing is only behind a tap.
- **The swap "plain news above its follow-up" is for Home and the Morning five.** Category pages get the limit, not the swap.
- **Russia, Ukraine, Israel and China need a second shared name or the same struck place.** They head too many unrelated stories to count alone.
- **"Nothing worth showing"** means fewer than 3 rows in Top Headlines or Trending, 5 in the Morning five, 6 in Full day. Then the subject gets its place back.
- **Top Headlines keeps the storm row that says what happened,** not the one that ranked first.
- **`lead-r101` read the source text of one line I moved.** It checks the same thing on the new line: Home and category pages use one rule.
